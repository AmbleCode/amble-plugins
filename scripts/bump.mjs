#!/usr/bin/env node
// Proposes new npm versions of community plugins, one pull request each. Git pins are updated by a
// new submission. Adapted from getpaseo/plugins (MIT), see THIRD_PARTY_NOTICES.md.
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addPlugin } from "./add.mjs";
import { readCommunity } from "./lib/records.mjs";
import { findBehind, update } from "./release-pins.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (command, args) => execFileSync(command, args, { cwd: root, encoding: "utf8" }).trim();

for (const { id, record } of readCommunity(root)) {
  if (record.artifact.kind !== "npm") continue;
  const { package: name, version } = record.artifact;
  try {
    const response = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2F")}/latest`);
    if (!response.ok) throw new Error(`npm returned ${response.status}`);
    const latest = (await response.json()).version;
    const branch = `bump/${id}-${latest}`;
    if (latest === version) continue;
    if (JSON.parse(run("gh", ["pr", "list", "--head", branch, "--state", "all", "--json", "number"])).length) continue;
    run("git", ["checkout", "-B", branch, "origin/main"]);
    await addPlugin(`npm:${name}@${latest}`, { owner: id.split("/")[0], update: true });
    run("node", ["scripts/build.mjs"]);
    run("node", ["scripts/validate.mjs"]);
    run("git", ["add", "community", "plugins", "index.json"]);
    run("git", ["commit", "-m", `Update ${id} to ${latest}`]);
    run("git", ["push", "--force-with-lease", "--set-upstream", "origin", branch]);
    run("gh", ["pr", "create", "--head", branch, "--base", "main", "--label", "bump", "--title", `Update ${id} ${version} -> ${latest}`, "--body",
      `Proposes \`${name}@${latest}\`. Review the changes between the two packages under REVIEW.md before merging.`]);
  } catch (error) {
    console.error(`${id}: ${error.message}`);
    process.exitCode = 1;
    run("git", ["reset", "--hard"]);
  }
}

// Amble's own plugins: one pull request for each release that is newer than its pin.
for (const item of findBehind(root)) {
  const { id, from, to } = item;
  const branch = `bump/amble-${id}-${to}`;
  try {
    if (JSON.parse(run("gh", ["pr", "list", "--head", branch, "--state", "all", "--json", "number"])).length) continue;
    run("git", ["checkout", "-B", branch, "origin/main"]);
    update(root, item);
    run("node", ["scripts/build.mjs"]);
    run("node", ["scripts/validate.mjs"]);
    run("git", ["add", "addons.json", "sources.json", "plugins", "index.json"]);
    run("git", ["commit", "-m", `feat(registry): pin amble/${id} ${to}`]);
    run("git", ["push", "--force-with-lease", "--set-upstream", "origin", branch]);
    run("gh", ["pr", "create", "--head", branch, "--base", "main", "--label", "bump", "--title", `Update amble/${id} ${from} -> ${to}`, "--body",
      `Pins release \`v${to}\`, checked against its checksum file and listed licence. Before merging, review the package under REVIEW.md, and update the listing's reason, demo and README version, which still describe ${from}.`]);
  } catch (error) {
    console.error(`amble/${id}: ${error.message}`);
    process.exitCode = 1;
    run("git", ["reset", "--hard"]);
  }
}
