#!/usr/bin/env node
// Refreshes downloads.json with the total GitHub release downloads of each Amble plugin package.
// build.mjs publishes these totals as the listing's `installs` count.
//
//   node scripts/downloads.mjs
//
// Set GITHUB_TOKEN or GH_TOKEN to use the authenticated GitHub API rate limit.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OWNER = "amble";
const API = "https://api.github.com/repos";

/** Sums downloads of package ZIP assets in a repository's releases. */
export function downloadTotal(releases) {
  if (!Array.isArray(releases)) return 0;
  let total = 0;
  for (const release of releases) {
    if (!release || typeof release !== "object" || release.draft === true) continue;
    if (!Array.isArray(release.assets)) continue;
    for (const asset of release.assets) {
      if (!asset || typeof asset.name !== "string" || !/\.zip$/u.test(asset.name)) continue;
      if (Number.isSafeInteger(asset.download_count) && asset.download_count >= 0) {
        total += asset.download_count;
      }
    }
  }
  return total;
}

/** Download totals keyed by registry plugin ID, sorted by ID. */
export function buildDownloads(sources, releasesById) {
  const counts = {};
  for (const [id, source] of Object.entries(sources)) {
    if (!source?.repository || !source.release) continue;
    counts[`${OWNER}/${id}`] = downloadTotal(releasesById[id] ?? []);
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

async function fetchReleases(repository, token, fetcher = fetch) {
  const repo = repository.replace(/^https:\/\/github\.com\//u, "");
  const releases = [];
  for (let page = 1; page <= 100; page += 1) {
    const response = await fetcher(`${API}/${repo}/releases?per_page=100&page=${page}`, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status} for ${repo} releases`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error(`GitHub returned an unexpected release list for ${repo}`);
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  return releases;
}

async function main() {
  const sources = JSON.parse(readFileSync(join(root, "sources.json"), "utf8"));
  const path = join(root, "downloads.json");
  const previous = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const releasesById = {};
  const failed = [];
  for (const [id, source] of Object.entries(sources)) {
    if (!source?.repository || !source.release) continue;
    try {
      releasesById[id] = await fetchReleases(source.repository, token);
    } catch (error) {
      failed.push(`${id}: ${error instanceof Error ? error.message : String(error)}`);
      releasesById[id] = [];
    }
  }
  const counts = buildDownloads(sources, releasesById);
  for (const failure of failed) {
    const id = failure.slice(0, failure.indexOf(":"));
    const key = `${OWNER}/${id}`;
    if (Number.isSafeInteger(previous[key]) && previous[key] >= 0) counts[key] = previous[key];
  }
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  writeFileSync(path, `${JSON.stringify(sorted, null, 2)}\n`);
  for (const [id, count] of Object.entries(sorted)) console.log(`${id} ${count}`);
  if (failed.length > 0) {
    for (const failure of failed) console.error(`Downloads unavailable for ${failure}`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
