import assert from "node:assert/strict";
import { test } from "node:test";
import { changedPins, verdict } from "../gate.mjs";
import { evaluate, extractSurface, globToRegExp, pinProblems } from "../lib/inventory.mjs";

const inventory = (features, actions = ["make"]) => ({
  actions,
  features,
  upstream: [{ name: "u", surfaces: [{ id: "tool", kind: "agent" }, { id: "ui", kind: "ui" }] }],
});
const run = (features, checks, extra = {}) =>
  evaluate({
    inventory: inventory(features),
    found: features.filter((f) => !f.manual).map((f) => f.id),
    checks: new Map(Object.entries({ "agent:make": "pass", ...checks })),
    actions: ["make"],
    ...extra,
  });
const tool = { id: "tool:make", checks: ["agent:make"] };

test("passes only when every feature passed or has a platform reason", () => {
  assert.equal(run([tool], {}).verdict, "pass");
  assert.equal(run([tool], {}).coverage, "pass");
  const reason = { id: "tool:gpu", unsupported: { platformReason: "needs a GPU API" } };
  assert.equal(run([tool, reason], {}).verdict, "pass");
});

test("anything unrun, unmapped or missing fails", () => {
  for (const feature of [
    { id: "tool:a", checks: [] },
    { id: "tool:a", checks: ["agent:make", "ui:never-ran"] },
    { id: "tool:a", checks: ["unit:x"] },
    { id: "tool:a", missing: "not built" },
    { id: "tool:a", unsupported: {} },
    { id: "ui:button", checks: ["agent:make"] },
    { id: "tool:a", checks: ["scenario:only"] },
  ]) {
    const report = run([tool, feature], { "unit:x": "pass", "scenario:only": "pass" });
    assert.equal(report.coverage, "fail", JSON.stringify(feature));
    // An untested feature does not block an update yet.
    assert.equal(report.verdict, "pass", JSON.stringify(feature));
  }
});

test("a panel feature passes with an agent check and a panel check", () => {
  const button = { id: "ui:button", checks: ["agent:make", "ui:press"] };
  assert.equal(run([tool, button], { "ui:press": "pass" }).verdict, "pass");
});

test("new and removed upstream features and tools fail", () => {
  const added = run([tool], {}, { found: ["tool:make", "tool:new"] });
  assert.match(added.coverageProblems.join(), /tool:new: new upstream feature/u);
  assert.equal(added.verdict, "pass");
  const removed = run([tool], {}, { found: [] });
  assert.match(removed.coverageProblems.join(), /removed upstream/u);
  const extra = run([tool], {}, { actions: ["make", "surprise"] });
  assert.match(extra.problems.join(), /surprise: new/u);
  const gone = run([tool], {}, { actions: [] });
  assert.match(gone.problems.join(), /make: no longer offered/u);
  assert.equal(run([tool], {}, { actions: null }).verdict, "fail");
  assert.equal(run([], {}).coverage, "fail");
});

test("an offered tool nothing called fails", () => {
  const report = evaluate({
    inventory: inventory([tool], ["make", "idle"]),
    found: ["tool:make"],
    checks: new Map([["agent:make", "pass"]]),
    actions: ["make", "idle"],
  });
  assert.equal(report.verdict, "fail");
  assert.match(report.problems.join(), /idle: was not exercised/u);
});

test("install, update and tool checks block; panel checks only count towards coverage", () => {
  for (const id of ["host:update", "scenario:edit", "agent:make"])
    assert.equal(run([tool], { [id]: "fail" }).verdict, "fail", id);
  const panel = run([tool], { "ui:press": "fail" });
  assert.equal(panel.verdict, "pass");
  assert.equal(panel.coverage, "fail");
});

test("without an inventory every offered tool must still work", () => {
  const bare = (checks, actions) =>
    evaluate({ inventory: null, found: [], checks: new Map(Object.entries(checks)), actions });
  assert.equal(bare({ "host:install": "pass" }, []).verdict, "pass");
  assert.equal(bare({ "host:install": "pass" }, []).coverage, "fail");
  assert.equal(bare({ "host:install": "pass" }, ["make"]).verdict, "fail");
  assert.equal(bare({ "agent:make": "pass" }, ["make"]).verdict, "pass");
  assert.equal(bare({}, null).verdict, "fail");
});

test("extracts names, narrows with `within` and skips tests", () => {
  const files = { "a/x.ts": "const F = ['html', 'pdf']; const G = ['no']", "a/x.test.ts": "['zz']" };
  const surface = { files: ["a/**/*.ts", "a/*.ts"], within: "F = \\[([^\\]]*)\\]", pattern: "'(\\w+)'" };
  assert.deepEqual(extractSurface(surface, Object.keys(files), (p) => files[p]), ["html", "pdf"]);
  assert.ok(globToRegExp("a/**/*.ts").test("a/b/c.ts"));
  assert.ok(!globToRegExp("a/*.ts").test("a/b/c.ts"));
});

test("an upstream bump without an inventory update fails", () => {
  const pinned = { upstream: [{ name: "u", commit: "old", pinnedBy: { file: "f", key: "commit" } }] };
  assert.equal(pinProblems(pinned, () => ({ commit: "old" })).length, 0);
  assert.equal(pinProblems(pinned, () => ({ commit: "new" })).length, 1);
});

test("the gate plans moved pins and treats anything but success as a failure", () => {
  const source = (sha256) => ({
    repository: "https://github.com/o/r",
    release: { sha256, tag: "v1", asset: "a.zip", commit: "c" },
  });
  assert.equal(changedPins({ a: source("1") }, { a: source("1") }).length, 0);
  assert.equal(changedPins({ a: source("1") }, { a: source("2"), b: source("3") }).length, 2);
  assert.equal(verdict("success", 0, "skipped"), null);
  assert.equal(verdict("success", 1, "success"), null);
  for (const result of ["skipped", "failure", "cancelled", ""])
    assert.ok(verdict("success", 1, result));
  assert.ok(verdict("failure", 0, "skipped"));
});
