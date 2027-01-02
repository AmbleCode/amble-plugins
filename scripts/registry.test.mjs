import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { recordProblems } from "./lib/records.mjs";
import { buildDownloads, downloadTotal } from "./downloads.mjs";
import { AuthorError, parseSource, parseSubmissionIssue } from "./lib/source.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const categories = JSON.parse(readFileSync(join(root, "categories.json"), "utf8"));

test("reads GitHub and npm sources", () => {
  const repository = { kind: "git", source: "https://github.com/acme/review" };
  for (const input of ["https://github.com/acme/review", "https://github.com/acme/review.git", "git:acme/review", "github:acme/review", "git@github.com:acme/review.git"])
    assert.deepEqual(parseSource(input), repository, input);
  assert.deepEqual(parseSource("https://github.com/acme/mono/tree/v1/plugins/review"), {
    kind: "git", source: "https://github.com/acme/mono", ref: "v1", pluginPath: "plugins/review",
  });
  assert.deepEqual(parseSource("acme/mono:plugins/review#v2"), {
    kind: "git", source: "https://github.com/acme/mono", ref: "v2", pluginPath: "plugins/review",
  });
  assert.deepEqual(parseSource("@acme/review@1.2.0"), { kind: "npm", package: "@acme/review", version: "1.2.0" });
  assert.deepEqual(parseSource("https://www.npmjs.com/package/amble-review"), { kind: "npm", package: "amble-review" });
});

test("refuses sources that cannot be installed", () => {
  for (const input of ["acme/review", "./local", "C:\\plugins\\review", "https://example.com/repo", "acme/mono:../x", "https://github.com/acme/review#-u"])
    assert.throws(() => parseSource(input), AuthorError, input);
});

test("reads the issue form", () => {
  const body = "### Source\n\n[repo](https://github.com/acme/review)\n\n### Categories\n\n- [x] Git\n- [ ] Utils\n- [X] Themes\n";
  assert.deepEqual(parseSubmissionIssue(body, categories), {
    source: { kind: "git", source: "https://github.com/acme/review" },
    categories: ["git", "themes"],
  });
  assert.throws(() => parseSubmissionIssue("### Source\n\n_No response_\n", categories), AuthorError);
});

test("the form offers every community category", () => {
  const form = readFileSync(join(root, ".github/ISSUE_TEMPLATE/submit-plugin.yml"), "utf8");
  for (const { slug, label } of categories)
    assert.equal(form.includes(`- label: ${label}\n`) || form.includes(`- label: ${label}\r\n`), slug !== "amble", label);
});

const record = {
  id: "acme/review",
  artifact: { kind: "git", remote: "https://github.com/acme/review.git", commit: "a".repeat(40), tag: "v1" },
  repository: { url: "https://github.com/acme/review" },
  license: "MIT",
  categories: ["git"],
  listing: { name: "Review", description: "Reviews changes." },
  submittedAt: "2027-01-01T00:00:00Z",
  publishedAt: "2027-01-01T00:00:00Z",
  reviewedAt: "2027-01-01T00:00:00Z",
};

test("a community record is published beside Amble's plugins without changing their pins", () => {
  const copy = mkdtempSync(join(tmpdir(), "registry-"));
  try {
    for (const name of ["addons.json", "sources.json", "categories.json", "downloads.json", "history.json", "index.json", "overviews", "plugins", "scripts"])
      cpSync(join(root, name), join(copy, name), { recursive: true });
    const before = JSON.parse(readFileSync(join(copy, "index.json"), "utf8"));
    mkdirSync(join(copy, "community/acme"), { recursive: true });
    writeFileSync(join(copy, "community/acme/review.json"), JSON.stringify(record));
    execFileSync(process.execPath, [join(copy, "scripts/build.mjs")]);
    const after = JSON.parse(readFileSync(join(copy, "index.json"), "utf8"));
    const added = after.plugins.find((plugin) => plugin.id === "acme/review");
    assert.equal(added.artifact.commit, record.artifact.commit);
    assert.equal(added.artifact.tag, undefined);
    assert.deepEqual(after.plugins.filter((plugin) => plugin !== added), before.plugins.filter((plugin) => plugin.id !== "acme/review"));
    assert.match(readFileSync(join(copy, "plugins/acme/review.json"), "utf8"), /# Review/u);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});

test("download totals count package ZIPs in published releases", () => {
  const releases = [
    { assets: [{ name: "plugin-1.0.0.zip", download_count: 5 }, { name: "SHA256SUMS-plugin.txt", download_count: 9 }] },
    { draft: true, assets: [{ name: "plugin-0.9.0.zip", download_count: 100 }] },
    { assets: [{ name: "plugin-0.9.0.zip", download_count: 7 }] },
  ];
  assert.equal(downloadTotal(releases), 12);
  assert.deepEqual(
    buildDownloads(
      { plugin: { repository: "https://github.com/AmbleCode/plugin", release: {} } },
      { plugin: releases },
    ),
    { "amble/plugin": 12 },
  );
});

test("listed plugins publish overviews, icons, media and download counts", () => {
  const index = JSON.parse(readFileSync(join(root, "index.json"), "utf8"));
  const addons = JSON.parse(readFileSync(join(root, "addons.json"), "utf8"));
  const downloads = JSON.parse(readFileSync(join(root, "downloads.json"), "utf8"));
  for (const listing of index.plugins) {
    if (!listing.id.startsWith("amble/")) continue;
    const detail = JSON.parse(readFileSync(join(root, "plugins", `${listing.id}.json`), "utf8"));
    assert.match(
      listing.icon,
      /^https:\/\/raw\.githubusercontent\.com\/AmbleCode\/[^/]+\/[0-9a-f]{40}\/assets\/icon\.png$/u,
    );
    assert.ok(Array.isArray(listing.media));
    assert.equal(listing.media.length, 3, `${listing.id} should have 3 listing images`);
    for (const url of listing.media) {
      assert.match(url, /^https:\/\//u);
      const local = /^https:\/\/raw\.githubusercontent\.com\/AmbleCode\/amble-plugins\/main\/(.+)$/u.exec(url);
      if (!local) continue;
      const file = join(root, local[1]);
      assert.ok(existsSync(file), `missing listing image ${local[1]}`);
      const png = readFileSync(file);
      assert.equal(png.toString("ascii", 1, 4), "PNG", `${local[1]} is not a PNG`);
      assert.equal(png.readUInt32BE(16), 1440, `${local[1]} width`);
      assert.equal(png.readUInt32BE(20), 900, `${local[1]} height`);
    }
    assert.equal(listing.installs, downloads[listing.id]);
    assert.equal(detail.readme, readFileSync(join(root, "overviews", `${listing.id}.md`), "utf8").trim());
    assert.match(detail.readme, /## Setup and settings/u);
    assert.match(detail.readme, /## Data access and limits/u);
    assert.match(detail.readme, /## Agent tools/u);
    if (
      [
        "amble-design",
        "video-editor",
        "terminal-appearance",
        "github-panel",
        "vscodium-ide",
        "amble-notebooks",
        "craft-anything",
        "research-marimo",
      ].includes(listing.id.slice("amble/".length))
    ) {
      assert.match(detail.readme, /## Credits/u, `${listing.id} needs upstream credits`);
    }
    const addon = addons.find((entry) => `amble/${entry.id}` === listing.id);
    for (const operation of addon?.agentOperations ?? []) {
      assert.ok(
        detail.readme.includes(`\`${operation.method}\``),
        `${listing.id} overview is missing agent tool ${operation.method}`,
      );
    }
  }
});

test("reserved namespaces and unpinned artifacts are refused", () => {
  assert.deepEqual(recordProblems({ id: "acme/review", record }, categories), []);
  const taken = { ...record, id: "amble/review" };
  assert.equal(recordProblems({ id: "amble/review", record: taken }, categories).length, 1);
  const unpinned = { ...record, artifact: { ...record.artifact, commit: "main" } };
  assert.equal(recordProblems({ id: "acme/review", record: unpinned }, categories).length, 1);
});

test("a community record cannot pass itself off as Amble", () => {
  const base = {
    id: "acme/tool",
    listing: { name: "Tool", description: "Does a thing." },
    categories: ["git"],
    repository: { url: "https://github.com/acme/tool" },
    artifact: { kind: "git", remote: "https://github.com/acme/tool.git", commit: "a".repeat(40) },
    submittedAt: "2026-01-01T00:00:00Z",
    publishedAt: "2026-01-01T00:00:00Z",
    reviewedAt: "2026-01-01T00:00:00Z",
  };
  const problems = (change) =>
    recordProblems({ id: "acme/tool", record: { ...base, ...change } }, categories);
  assert.deepEqual(problems({}), []);
  for (const change of [
    { publisher: "amble" },
    { author: { github: "AmbleCode" } },
    { author: { github: "acme", name: "Amble" } },
    { repository: { url: "https://github.com/AmbleCode/tool" } },
    { artifact: { ...base.artifact, remote: "git@github.com:amblecode/tool.git" } },
    { categories: ["amble"] },
  ])
    assert.notDeepEqual(problems(change), [], JSON.stringify(change));
});

test("every listing says who publishes it, from our lists", () => {
  const sources = JSON.parse(readFileSync(join(root, "sources.json"), "utf8"));
  const { plugins } = JSON.parse(readFileSync(join(root, "index.json"), "utf8"));
  for (const plugin of plugins) {
    const [namespace, slug] = plugin.id.split("/");
    const ours = namespace === "amble" && Object.hasOwn(sources, slug);
    assert.equal(plugin.publisher, ours ? "amble" : "community", plugin.id);
  }
});
