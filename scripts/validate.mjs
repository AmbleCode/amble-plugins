#!/usr/bin/env node
// Checks the community records. Adapted from getpaseo/plugins (MIT), see THIRD_PARTY_NOTICES.md.
//
//   node scripts/validate.mjs            shape of every record, no network
//   node scripts/validate.mjs --online   also confirm that each pin still exists
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCommunity, recordProblems } from "./lib/records.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const categories = JSON.parse(readFileSync(join(root, "categories.json"), "utf8"));
const records = readCommunity(root);
const problems = records.flatMap((entry) => recordProblems(entry, categories));

const pending = existsSync(join(root, "submissions"))
  ? readdirSync(join(root, "submissions")).filter((name) => name.endsWith(".json"))
  : [];
for (const name of pending)
  problems.push(
    `submissions/${name} is awaiting review: the reviewer pins it with scripts/add.mjs and removes this file before merging. The submitter has nothing more to do for this step.`,
  );

async function checkPin({ id, record }) {
  const { artifact } = record;
  if (artifact.kind === "npm") {
    const response = await fetch(`https://registry.npmjs.org/${artifact.package.replace("/", "%2F")}/${artifact.version}`);
    if (!response.ok) return `${id}: npm returned ${response.status} for the pinned version`;
    const { dist } = await response.json();
    return dist?.integrity === artifact.integrity ? null : `${id}: npm integrity differs from the pin`;
  }
  const repository = /^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/u.exec(artifact.remote)?.[1];
  if (!repository) return null; // Not on GitHub; the reviewer confirms the commit.
  const token = process.env.GITHUB_TOKEN;
  const response = await fetch(`https://api.github.com/repos/${repository}/commits/${artifact.commit}`, {
    headers: { Accept: "application/vnd.github.sha", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  return response.ok ? null : `${id}: GitHub returned ${response.status} for the pinned commit`;
}

if (process.argv.includes("--online") && problems.length === 0)
  problems.push(...(await Promise.all(records.map(checkPin))).filter(Boolean));

for (const problem of problems) console.error(problem);
if (problems.length) process.exit(1);
console.log(`${records.length} community records valid`);
