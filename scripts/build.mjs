#!/usr/bin/env node
// Regenerates index.json and plugins/<owner>/<id>.json from addons.json, overviews/ and community/.
// The output follows the plugin registry protocol v1 directory and detail documents, with the
// `release` artifact kind Amble uses for its own checksummed packages. It mirrors the listing the
// Amble host builds from the same file, so the app and this list agree.
//
//   node scripts/build.mjs           write the files
//   node scripts/build.mjs --check   fail if the files are out of date
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCommunity, recordProblems, isAmbleRepository } from "./lib/records.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const OWNER = "amble";
const DATE = "2026-11-17T00:00:00.000Z";
const PERMISSIVE = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"]);
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const GITHUB_REPOSITORY =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/u;
const ASSET_PATH = /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/u;

const addons = JSON.parse(readFileSync(join(root, "addons.json"), "utf8"));
const sources = JSON.parse(readFileSync(join(root, "sources.json"), "utf8"));
const categories = JSON.parse(readFileSync(join(root, "categories.json"), "utf8"));
const downloads = readDownloads();
// Earlier releases of Amble's own plugins, newest first. release-pins.mjs adds to it.
const history = JSON.parse(readFileSync(join(root, "history.json"), "utf8"));

function readDownloads() {
  const path = join(root, "downloads.json");
  if (!existsSync(path)) return {};
  const value = JSON.parse(readFileSync(path, "utf8"));
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("downloads.json must map plugin IDs to download counts");
  }
  for (const [id, count] of Object.entries(value)) {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error(`downloads.json has an invalid count for ${id}`);
    }
  }
  return value;
}

function rawFileUrl(repository, commit, path) {
  const repo = GITHUB_REPOSITORY.exec(repository);
  if (!repo || !ASSET_PATH.test(path) || path.split("/").includes("..")) {
    throw new Error(`Cannot resolve ${path} in ${repository}`);
  }
  return `https://raw.githubusercontent.com/${repo[1]}/${repo[2]}/${commit}/${path}`;
}

function assetUrl(repository, commit, asset) {
  if (/^https:\/\/[^/\s]/u.test(asset)) return asset;
  return rawFileUrl(repository, commit, asset);
}

function withDownloads(plugin) {
  const count = downloads[plugin.id];
  return count === undefined ? plugin : { ...plugin, installs: count };
}

/** A reviewed overview in overviews/<owner>/<slug>.md, or null when none was written. */
function readOverview(id) {
  const [owner, slug] = id.split("/");
  const path = join(root, "overviews", owner, `${slug}.md`);
  return existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/gu, "\n").trim() : null;
}

function hasRelease(entry) {
  const source = sources[entry.id];
  if (source?.git) return hasCommitPin(entry, source);
  const release = source?.release;
  return Boolean(
    ID.test(entry.id) &&
      entry.status !== "held" &&
      PERMISSIVE.has(entry.license) &&
      release &&
      release.version === entry.version &&
      release.asset === `${entry.id}-${entry.version}.zip` &&
      release.checksums === `SHA256SUMS-${entry.id}.txt` &&
      typeof source.repository === "string" &&
      /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u.test(source.repository),
  );
}
// A plugin with no release ZIP is pinned to one commit of its repository. Shipped Amble hosts install
// release ZIPs only from a fixed set of repositories, but install a Git pin from any.
function hasCommitPin(entry, source) {
  return Boolean(
    ID.test(entry.id) &&
      entry.status !== "held" &&
      PERMISSIVE.has(entry.license) &&
      /^[0-9a-f]{40}$/u.test(source.git.commit ?? "") &&
      GITHUB_REPOSITORY.test(source.repository ?? ""),
  );
}
const listable = addons.filter(hasRelease);

// sources.json is the list of Amble's own plugins; nothing else belongs in it.
const foreign = Object.entries(sources).filter(([, source]) => !isAmbleRepository(source.repository));
if (foreign.length > 0) {
  for (const [id] of foreign)
    console.error(`sources.json: ${id} is not in an AmbleCode repository; list it under community/`);
  process.exit(1);
}

function listing(entry) {
  const source = sources[entry.id];
  const release = source.release ?? source.git;
  const date = release.publishedAt ?? DATE;
  const icon = source.icon ? assetUrl(source.repository, release.commit, source.icon) : undefined;
  const media = (source.media ?? []).map((asset) =>
    assetUrl(source.repository, release.commit, asset),
  );
  return {
    id: `${OWNER}/${entry.id}`,
    name: entry.name,
    description: entry.summary,
    license: entry.license,
    categories: ["amble"],
    publisher: "amble",
    author: { github: "AmbleCode", name: "Amble" },
    repository: { url: source.repository, commit: release.commit },
    artifact: source.git
      ? { kind: "git", remote: source.repository, commit: release.commit }
      : {
          kind: "release",
          repository: source.repository,
          version: release.version,
          tag: release.tag,
          asset: release.asset,
          checksums: release.checksums,
          sha256: release.sha256,
        },
    ...(icon ? { icon } : {}),
    links: [{ label: "Source", url: source.repository }],
    media,
    submittedAt: date,
    reviewedAt: date,
    updatedAt: date,
    publishedAt: date,
  };
}

/** What the Updates tab lists: the pinned release first, then every earlier one. */
function revisions(entry) {
  const source = sources[entry.id];
  const release = source.release;
  if (!release) return undefined;
  const current = {
    version: release.version,
    tag: release.tag,
    publishedAt: release.publishedAt ?? DATE,
    url: `${source.repository}/releases/tag/${release.tag}`,
  };
  return [current, ...(history[entry.id] ?? [])].map((past) => ({
    label: past.version,
    kind: "release",
    ...past,
  }));
}

/** Fallback overview when a plugin has no file in overviews/. */
function readme(entry) {
  const parts = [entry.summary, ...(entry.overview ?? [])];
  const settings = [...(entry.requirements ?? []), ...(entry.setup ?? [])];
  if (settings.length > 0) {
    parts.push("## Setup and settings", ...settings.map((line) => `- ${line}`));
  }
  if ((entry.dataAccess ?? []).length > 0) {
    parts.push("## Data access and limits", ...entry.dataAccess);
  }
  return parts.join("\n\n");
}

// Community entries are pinned npm or Git artifacts that a reviewer approved. See REVIEW.md.
const community = readCommunity(root);
const problems = community.flatMap((entry) => recordProblems(entry, categories));
if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}

function communityListing({ id, record }) {
  const { tag: _tag, ...artifact } = record.artifact;
  const owner = id.split("/")[0];
  return {
    id,
    name: record.listing.name,
    description: record.listing.description,
    ...(record.listing.translations ? { translations: record.listing.translations } : {}),
    ...(record.license ? { license: record.license } : {}),
    categories: record.categories,
    publisher: "community",
    author: record.author ?? { github: owner },
    repository: record.repository,
    artifact,
    ...(record.listing.icon ? { icon: record.listing.icon } : {}),
    media: record.listing.media ?? [],
    links: [{ label: "Source", url: record.repository.url }],
    submittedAt: record.submittedAt,
    reviewedAt: record.reviewedAt,
    updatedAt: record.reviewedAt,
    publishedAt: record.publishedAt,
  };
}

const outputs = new Map();
outputs.set(
  "index.json",
  {
    schemaVersion: 1,
    registry: {
      name: "Amble plugins",
      url: "https://raw.githubusercontent.com/AmbleCode/amble-plugins/main",
      reviewPolicyUrl: "https://github.com/AmbleCode/amble-plugins/blob/main/REVIEW.md",
    },
    categories,
    featured: listable.filter((entry) => sources[entry.id]?.featured).map((entry) => `${OWNER}/${entry.id}`),
    plugins: [
      ...listable.map((entry) => withDownloads(listing(entry))),
      ...community.map((entry) => withDownloads(communityListing(entry))),
    ],
    generatedAt: DATE,
  },
);
for (const entry of listable) {
  const id = `${OWNER}/${entry.id}`;
  const overview = readOverview(id) ?? readme(entry);
  const past = revisions(entry);
  outputs.set(`plugins/${id}.json`, {
    ...withDownloads(listing(entry)),
    readme: overview,
    ...(past ? { history: past } : {}),
  });
}

for (const entry of community) {
  const published = withDownloads(communityListing(entry));
  outputs.set(`plugins/${entry.id}.json`, {
    ...published,
    ...(entry.record.review ? { review: entry.record.review } : {}),
    readme: entry.overview ?? readOverview(entry.id) ?? `# ${published.name}\n\n${published.description}`,
  });
}

let stale = 0;
const pluginsDir = join(root, "plugins");
for (const owner of existsSync(pluginsDir) ? readdirSync(pluginsDir) : []) {
  for (const file of readdirSync(join(pluginsDir, owner))) {
    const rel = `plugins/${owner}/${file}`;
    if (outputs.has(rel)) continue;
    stale += 1;
    if (check) console.error(`unexpected ${rel}`);
    else rmSync(join(root, rel));
  }
}
for (const [rel, value] of outputs) {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  const path = join(root, rel);
  const current = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (current === text) continue;
  stale += 1;
  if (check) console.error(`out of date: ${rel}`);
  else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
if (check && stale > 0) process.exit(1);
console.log(`${community.length} community, ${listable.length} listed of ${addons.length} add-ons${check ? ", up to date" : ""}`);
