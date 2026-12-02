#!/usr/bin/env node
// Regenerates index.json and plugins/amble/<id>.json from addons.json.
// The output follows the plugin registry protocol v1 directory and detail documents, with the
// `release` artifact kind Amble uses for its own checksummed packages. It mirrors the listing the
// Amble host builds from the same file, so the app and this list agree.
//
//   node scripts/build.mjs           write the files
//   node scripts/build.mjs --check   fail if the files are out of date
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const OWNER = "amble";
const DATE = "2026-11-17T00:00:00.000Z";
const PERMISSIVE = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"]);
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/u;

const addons = JSON.parse(readFileSync(join(root, "addons.json"), "utf8"));
const sources = JSON.parse(readFileSync(join(root, "sources.json"), "utf8"));
const categories = JSON.parse(readFileSync(join(root, "categories.json"), "utf8"));

const listable = addons.filter(
  (entry) =>
    ID.test(entry.id) &&
    entry.status !== "held" &&
    typeof entry.releaseTag === "string" &&
    entry.releaseTag.length > 0 &&
    PERMISSIVE.has(entry.license),
);

function listing(entry) {
  const source = sources[entry.id];
  return {
    id: `${OWNER}/${entry.id}`,
    name: entry.name,
    description: entry.summary,
    license: entry.license,
    categories: ["amble"],
    author: { github: "AmbleCode", name: "Amble" },
    repository: { url: source?.repository ?? "https://github.com/AmbleCode/amble-releases" },
    artifact: { kind: "release", version: entry.version, tag: entry.releaseTag },
    ...(source ? { links: [{ label: "Source", url: source.repository }] } : {}),
    media: [],
    submittedAt: DATE,
    reviewedAt: DATE,
    updatedAt: DATE,
    publishedAt: DATE,
  };
}

function readme(entry) {
  const requirements = entry.requirements ?? [];
  return [
    `# ${entry.name}`,
    "",
    entry.summary,
    "",
    "- **Author:** Amble",
    `- **License:** ${entry.license}`,
    `- **Version:** ${entry.version}`,
    "",
    ...(requirements.length > 0
      ? ["## Requirements", "", ...requirements.map((line) => `- ${line}`), ""]
      : []),
    "Installs from a checksummed Amble release; Amble verifies the download before it installs.",
  ].join("\n");
}

const outputs = new Map();
outputs.set(
  "index.json",
  {
    schemaVersion: 1,
    registry: { name: "Amble plugins", url: "https://github.com/AmbleCode/amble-plugins" },
    categories,
    featured: listable.filter((entry) => sources[entry.id]?.featured).map((entry) => `${OWNER}/${entry.id}`),
    plugins: listable.map(listing),
    generatedAt: DATE,
  },
);
for (const entry of listable) {
  outputs.set(`plugins/${OWNER}/${entry.id}.json`, { ...listing(entry), readme: readme(entry) });
}

let stale = 0;
const dir = join(root, "plugins", OWNER);
const expected = new Set([...outputs.keys()].filter((p) => p.startsWith("plugins/")));
if (existsSync(dir)) {
  for (const file of readdirSync(dir)) {
    const rel = `plugins/${OWNER}/${file}`;
    if (!expected.has(rel)) {
      stale += 1;
      if (check) console.error(`unexpected ${rel}`);
      else rmSync(join(root, rel));
    }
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
console.log(`${listable.length} listed of ${addons.length} add-ons${check ? ", up to date" : ""}`);
