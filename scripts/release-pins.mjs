#!/usr/bin/env node
// Keeps the pins of Amble's own plugins (sources.json and addons.json) up to their repositories'
// releases. bump.mjs only covers community npm records, so without this every release of an Amble
// plugin had to be pinned by hand.
//
//   node scripts/release-pins.mjs              list the pins that are behind (changes nothing)
//   node scripts/release-pins.mjs --write <id> move one pin to its newest release
//
// Nothing here merges or releases: bump.mjs opens a pull request that a reviewer checks.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/u;

/** Semantic version order: a preview comes before the release it previews. */
export function compareVersions(a, b) {
  const [x, y] = [VERSION.exec(a), VERSION.exec(b)];
  if (!x || !y) throw new Error(`not a version: ${x ? b : a}`);
  for (let i = 1; i <= 3; i += 1) if (Number(x[i]) !== Number(y[i])) return Number(x[i]) - Number(y[i]);
  if (!x[4] || !y[4]) return (x[4] ? -1 : 0) + (y[4] ? 1 : 0);
  return x[4].localeCompare(y[4], "en", { numeric: true });
}

/** The newest published `v<version>` release, or null. Drafts are not published. */
export function newestRelease(releases) {
  return (
    releases
      .filter((r) => !r.draft && r.tag_name.startsWith("v") && VERSION.test(r.tag_name.slice(1)))
      .sort((a, b) => compareVersions(b.tag_name.slice(1), a.tag_name.slice(1)))[0] ?? null
  );
}

/** Entries whose repository has a newer release than the one pinned. */
export function behind(sources, releasesById) {
  return Object.entries(sources).flatMap(([id, source]) => {
    if (!source.release) return [];
    const newest = newestRelease(releasesById[id] ?? []);
    const version = newest?.tag_name.slice(1);
    return newest && compareVersions(version, source.release.version) > 0
      ? [{ id, from: source.release.version, to: version, release: newest }]
      : [];
  });
}

/** The pin for a downloaded release. Refuses anything the registry could not install. */
export function pinFor({ id, release, zip, sums, commit, license, expectedLicense }) {
  const version = release.tag_name.slice(1);
  const asset = `${id}-${version}.zip`;
  const sha256 = createHash("sha256").update(zip).digest("hex");
  const listed = sums.split(/\r?\n/u).map((line) => line.trim().split(/\s+\*?/u));
  if (!listed.some(([hash, name]) => name === asset && hash === sha256)) {
    throw new Error(`${asset} does not match the release's checksum file`);
  }
  if (license !== expectedLicense) {
    throw new Error(
      `${id} ${version} is licensed ${license ?? "without a stated licence"}, the listing says ${expectedLicense}: the owner decides`,
    );
  }
  return {
    version,
    tag: release.tag_name,
    asset,
    checksums: `SHA256SUMS-${id}.txt`,
    sha256,
    bytes: zip.length,
    commit,
    publishedAt: release.published_at,
  };
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

export function writePin(root, id, pin) {
  const read = (name) => JSON.parse(readFileSync(join(root, name), "utf8"));
  const sources = read("sources.json");
  const addons = read("addons.json");
  const entry = addons.find((a) => a.id === id);
  if (!sources[id]?.release || !entry) throw new Error(`${id} has no pinned release`);
  // The release being replaced stays in the plugin's version history.
  const old = sources[id].release;
  if (old.version !== pin.version) {
    const history = read("history.json");
    history[id] = [
      {
        version: old.version,
        tag: old.tag,
        publishedAt: old.publishedAt,
        url: `${sources[id].repository}/releases/tag/${old.tag}`,
      },
      ...(history[id] ?? []).filter((past) => past.version !== old.version),
    ];
    writeFileSync(join(root, "history.json"), json(history));
  }
  sources[id].release = pin;
  entry.version = pin.version;
  entry.releaseTag = pin.tag;
  writeFileSync(join(root, "sources.json"), json(sources));
  writeFileSync(join(root, "addons.json"), json(addons));
}

const gh = (args, options) =>
  execFileSync("gh", args, { encoding: "utf8", maxBuffer: 1 << 28, ...options });
const api = (path) => JSON.parse(gh(["api", path]));
const slugOf = (url) => url.replace(/^https:\/\/github\.com\//u, "").replace(/(\.git)?\/?$/u, "");

export function findBehind(root) {
  const sources = JSON.parse(readFileSync(join(root, "sources.json"), "utf8"));
  const releases = {};
  for (const [id, source] of Object.entries(sources)) {
    if (source.release) releases[id] = api(`repos/${slugOf(source.repository)}/releases?per_page=100`);
  }
  return behind(sources, releases);
}

/** Downloads the release, checks it and moves the pin. */
export function update(root, { id, release }) {
  const source = JSON.parse(readFileSync(join(root, "sources.json"), "utf8"))[id];
  const entry = JSON.parse(readFileSync(join(root, "addons.json"), "utf8")).find((a) => a.id === id);
  const slug = slugOf(source.repository);
  const dir = mkdtempSync(join(tmpdir(), "pin-"));
  try {
    const asset = `${id}-${release.tag_name.slice(1)}.zip`;
    const sums = `SHA256SUMS-${id}.txt`;
    gh(["release", "download", release.tag_name, "-R", slug, "-p", asset, "-p", sums, "-D", dir]);
    const commit = api(`repos/${slug}/commits/${release.tag_name}`).sha;
    const manifest = JSON.parse(
      Buffer.from(api(`repos/${slug}/contents/package.json?ref=${commit}`).content, "base64"),
    );
    const pin = pinFor({
      id,
      release,
      zip: readFileSync(join(dir, asset)),
      sums: readFileSync(join(dir, sums), "utf8"),
      commit,
      license: manifest.license,
      expectedLicense: entry.license,
    });
    writePin(root, id, pin);
    return pin;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const [flag, id] = process.argv.slice(2);
  const found = findBehind(root);
  if (flag === "--write") {
    const item = found.find((entry) => entry.id === id);
    if (!item) throw new Error(`${id ?? "no plugin named"}: no newer release`);
    console.log(update(root, item));
  } else {
    for (const item of found) console.log(`${item.id} ${item.from} -> ${item.to}`);
    console.log(`${found.length} pin(s) behind their release.`);
  }
}
