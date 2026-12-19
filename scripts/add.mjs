#!/usr/bin/env node
// Reviewer tool: resolve a source to an exact pin and write its record. It reads metadata only and
// never installs or runs plugin code. Adapted from getpaseo/plugins (MIT), see THIRD_PARTY_NOTICES.md.
//
//   node scripts/add.mjs <source> --categories git,utils [--plugin-path dir] [--commit sha]
//                        [--owner name] [--submitted-by login] [--update]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { ID, recordProblems } from "./lib/records.mjs";
import { parseSource } from "./lib/source.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFESTS = ["amble-plugin.json", "paseo-plugin.json"];
const slugify = (value) => value.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");

async function get(url, accept = "application/json") {
  const token = url.startsWith("https://api.github.com/") ? process.env.GITHUB_TOKEN : undefined;
  const response = await fetch(url, {
    headers: { Accept: accept, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

async function resolveGit(source, options) {
  const repository = new URL(source.source).pathname.slice(1);
  const ref = options.commit ?? source.ref ?? "HEAD";
  const commit = (await get(`https://api.github.com/repos/${repository}/commits/${encodeURIComponent(ref)}`, "application/vnd.github.sha"))?.trim();
  if (!commit) throw new Error(`${repository} has no commit ${ref}`);
  const pluginPath = options.pluginPath ?? source.pluginPath;
  const raw = `https://raw.githubusercontent.com/${repository}/${commit}/${pluginPath ? `${pluginPath}/` : ""}`;
  let manifest = null;
  for (const name of MANIFESTS) {
    const text = await get(`${raw}${name}`);
    if (text) {
      manifest = JSON.parse(text);
      break;
    }
  }
  if (!manifest) throw new Error(`No amble-plugin.json at ${raw}`);
  const info = JSON.parse((await get(`https://api.github.com/repos/${repository}`)) ?? "{}");
  return {
    manifest,
    owner: repository.split("/")[0],
    license: info.license?.spdx_id === "NOASSERTION" ? undefined : info.license?.spdx_id,
    description: manifest.description ?? info.description,
    artifact: {
      kind: "git",
      remote: `${source.source}.git`,
      commit,
      ...(pluginPath ? { pluginPath } : {}),
    },
    repository: { url: source.source, commit },
  };
}

/** Downloads the tarball, checks its integrity and reads only the manifest. Nothing is run. */
async function npmManifest({ tarball, integrity }) {
  const response = await fetch(tarball);
  if (!response.ok) throw new Error(`${tarball} returned ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
  if (actual !== integrity) throw new Error(`${tarball} does not match its published integrity`);
  const directory = mkdtempSync(join(tmpdir(), "amble-pack-"));
  try {
    writeFileSync(join(directory, "package.tgz"), bytes);
    const tar = (...args) => execFileSync("tar", args, { cwd: directory, encoding: "utf8" });
    const files = tar("-tzf", "package.tgz").split(/\r?\n/u);
    const name = MANIFESTS.find((file) => files.includes(`package/${file}`));
    if (!name) throw new Error(`${tarball} has no amble-plugin.json`);
    return JSON.parse(tar("-xOzf", "package.tgz", `package/${name}`));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

async function resolveNpm(source) {
  const document = await get(`https://registry.npmjs.org/${source.package.replace("/", "%2F")}`);
  if (!document) throw new Error(`npm has no package ${source.package}`);
  const packument = JSON.parse(document);
  const wanted = source.version ?? "latest";
  const version = packument["dist-tags"]?.[wanted] ?? wanted;
  const published = packument.versions?.[version];
  if (!published) throw new Error(`${source.package} has no version ${wanted}`);
  const link = typeof published.repository === "string" ? published.repository : published.repository?.url;
  const github = /github\.com[/:]([^/]+)\/([^/#]+?)(?:\.git)?(?:#.*)?$/u.exec(link ?? "");
  return {
    manifest: await npmManifest(published.dist),
    owner: github?.[1] ?? /^@([^/]+)\//u.exec(source.package)?.[1],
    license: published.license,
    description: published.description,
    artifact: {
      kind: "npm",
      package: source.package,
      version,
      resolved: published.dist.tarball,
      integrity: published.dist.integrity,
    },
    repository: {
      url: github ? `https://github.com/${github[1]}/${github[2]}` : `https://www.npmjs.com/package/${source.package}`,
    },
  };
}

export async function addPlugin(input, options = {}) {
  const source = parseSource(input);
  const found = source.kind === "git" ? await resolveGit(source, options) : await resolveNpm(source);
  const owner = slugify(options.owner ?? found.owner ?? "");
  const id = `${owner}/${slugify(String(found.manifest.id ?? ""))}`;
  if (!ID.test(id)) throw new Error(`Cannot form a plugin ID from "${id}"; pass --owner`);
  const file = join(root, "community", `${id}.json`);
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  if (previous && !options.update) throw new Error(`${id} is already listed; pass --update to repin it`);
  const now = new Date().toISOString().replace(/\.\d+Z$/u, "Z");
  const record = {
    id,
    artifact: found.artifact,
    repository: found.repository,
    ...(found.license ? { license: found.license } : {}),
    categories: options.categories?.length ? options.categories : (previous?.categories ?? []),
    listing: previous?.listing ?? {
      name: found.manifest.name ?? options.name ?? id.split("/")[1],
      description: found.description ?? "",
    },
    submittedAt: previous?.submittedAt ?? now,
    submittedBy: previous?.submittedBy ?? options.submittedBy ?? owner,
    publishedAt: previous?.publishedAt ?? now,
    reviewedAt: now,
  };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  const categories = JSON.parse(readFileSync(join(root, "categories.json"), "utf8"));
  return { file, record, problems: recordProblems({ id, record }, categories) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      categories: { type: "string" },
      "plugin-path": { type: "string" },
      commit: { type: "string" },
      owner: { type: "string" },
      "submitted-by": { type: "string" },
      update: { type: "boolean" },
    },
  });
  if (positionals.length !== 1) {
    console.error("Usage: node scripts/add.mjs <source> --categories a,b");
    process.exit(2);
  }
  const { file, problems } = await addPlugin(positionals[0], {
    categories: values.categories?.split(",").map((slug) => slug.trim()),
    pluginPath: values["plugin-path"],
    commit: values.commit,
    owner: values.owner,
    submittedBy: values["submitted-by"],
    update: values.update,
  });
  console.log(`Wrote ${file}. Review it, then run: node scripts/build.mjs`);
  for (const problem of problems) console.error(`Still to complete: ${problem}`);
}
