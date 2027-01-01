import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { behind, compareVersions, pinFor, writePin } from "./release-pins.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const release = (tag, extra = {}) => ({ tag_name: tag, published_at: "2027-01-01T00:00:00Z", ...extra });

test("versions order previews before their release and by number", () => {
  assert.ok(compareVersions("0.1.0-preview.10", "0.1.0-preview.9") > 0);
  assert.ok(compareVersions("0.1.1", "0.1.0-preview.2") > 0);
  assert.ok(compareVersions("0.2.0", "0.2.0-preview.1") > 0);
  assert.equal(compareVersions("1.2.3", "1.2.3"), 0);
});

test("only a newer published release counts, and drafts do not", () => {
  const sources = { a: { release: { version: "0.2.0" } }, b: { release: { version: "1.0.0" } }, c: {} };
  const found = behind(sources, {
    a: [release("v0.1.9"), release("v0.2.2"), release("v0.3.0", { draft: true }), release("nightly")],
    b: [release("v1.0.0")],
  });
  assert.deepEqual(found.map(({ id, from, to }) => [id, from, to]), [["a", "0.2.0", "0.2.2"]]);
});

test("a pin needs a matching checksum and the listed licence", () => {
  const zip = Buffer.from("package");
  const hash = createHash("sha256").update(zip).digest("hex");
  const input = {
    id: "a",
    release: release("v0.2.2"),
    zip,
    sums: `${hash}  a-0.2.2.zip\n`,
    commit: "a".repeat(40),
    license: "MIT",
    expectedLicense: "MIT",
  };
  assert.equal(pinFor(input).sha256, hash);
  assert.throws(() => pinFor({ ...input, sums: `${"0".repeat(64)}  a-0.2.2.zip\n` }), /checksum/u);
  assert.throws(() => pinFor({ ...input, license: "AGPL-3.0" }), /owner decides/u);
});

test("moving a pin changes that plugin only, and the registry still builds", () => {
  const copy = mkdtempSync(join(tmpdir(), "pins-"));
  try {
    for (const name of ["addons.json", "sources.json", "history.json"]) cpSync(join(root, name), join(copy, name));
    const read = (name) => JSON.parse(readFileSync(join(copy, name), "utf8"));
    const before = read("sources.json");
    const id = Object.keys(before).find((key) => before[key].release);
    const pin = { ...before[id].release, version: "9.0.0", tag: "v9.0.0", asset: `${id}-9.0.0.zip` };
    writePin(copy, id, pin);
    const after = read("sources.json");
    assert.deepEqual(after[id].release, pin);
    assert.deepEqual({ ...after, [id]: before[id] }, before);
    const entry = read("addons.json").find((a) => a.id === id);
    assert.equal(entry.version, "9.0.0");
    assert.equal(entry.releaseTag, "v9.0.0");
    assert.equal(read("history.json")[id][0].version, before[id].release.version);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});
