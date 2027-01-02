// The feature inventory: what upstream has, what Amble does with each entry, and the verdict.
// Pure functions; suite/run.mjs does the file and process work.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** `**` crosses folders, `*` does not. */
export function globToRegExp(glob) {
  const source = glob
    .split(/(\*\*\/|\*\*|\*)/u)
    .map((part) => {
      if (part === "**/") return "(?:.*/)?";
      if (part === "**") return ".*";
      if (part === "*") return "[^/]*";
      return part.replace(/[.+?^${}()|[\]\\]/gu, "\\$&");
    })
    .join("");
  return new RegExp(`^${source}$`, "u");
}

/**
 * Names one surface finds in an upstream tree. `pattern` captures the name in group 1. `within`
 * optionally narrows each file to group 1 of its first match (an array literal, say).
 * `files` and `exclude` are globs.
 */
export function extractSurface(surface, paths, read) {
  const include = surface.files.map(globToRegExp);
  const exclude = (surface.exclude ?? ["**/*.test.*", "**/*.spec.*"]).map(globToRegExp);
  const names = new Set();
  for (const path of paths) {
    if (!include.some((re) => re.test(path)) || exclude.some((re) => re.test(path))) continue;
    let text = read(path);
    if (surface.within) text = new RegExp(surface.within, "su").exec(text)?.[1] ?? "";
    for (const match of text.matchAll(new RegExp(surface.pattern, "gu"))) names.add(match[1]);
  }
  return [...names].sort();
}

export function listUpstreamFiles(dir) {
  return execFileSync("git", ["ls-files"], { cwd: dir, encoding: "utf8", maxBuffer: 1 << 28 })
    .split("\n")
    .filter(Boolean);
}

/** Every feature id (`<surface>:<name>`) upstream has now, with problems that make it unreliable. */
export function extractInventory(inventory, upstreamDirs) {
  const found = [];
  const problems = [];
  for (const upstream of inventory.upstream ?? []) {
    const dir = upstreamDirs[upstream.name];
    if (!dir) {
      problems.push(`${upstream.name}: upstream source was not fetched`);
      continue;
    }
    const paths = listUpstreamFiles(dir);
    for (const surface of upstream.surfaces) {
      const names = extractSurface(surface, paths, (path) => readFileSync(join(dir, path), "utf8"));
      // An extractor that finds nothing has stopped matching; that must not read as "no features".
      if (names.length === 0)
        problems.push(`surface ${surface.id}: found nothing, the extractor no longer matches`);
      found.push(...names.map((name) => `${surface.id}:${name}`));
    }
  }
  return { found, problems };
}

/** The commit the add-on builds from must be the commit the inventory describes. */
export function pinProblems(inventory, readAddonJson) {
  return (inventory.upstream ?? []).flatMap((upstream) => {
    if (!upstream.pinnedBy) return [];
    let pinned;
    try {
      pinned = readAddonJson(upstream.pinnedBy.file)?.[upstream.pinnedBy.key];
    } catch {
      return [`${upstream.name}: cannot read ${upstream.pinnedBy.file}`];
    }
    return pinned === upstream.commit
      ? []
      : [
          `${upstream.name}: the add-on builds from ${pinned} but the inventory describes ${upstream.commit}; update the inventory`,
        ];
  });
}

// agent: a tool call by the scripted model; scenario: and host: the rest of that run;
// ui: the panel driven in a real client; unit: the add-on's own tests, which alone prove nothing.
const CHECK_ID = /^(agent|scenario|host|ui|unit):.+/u;

/**
 * Two verdicts. `verdict` is what blocks an update now: it installs, updates, rolls back, and every
 * agent tool it offers works. `coverage` is the whole inventory: every upstream feature accounted
 * for and proven. It is reported until the open gaps are closed, then required too.
 *
 * @param checks Map of check id to "pass" or "fail". A check that is absent did not run.
 * @param inventory null when the add-on has none: then every tool it offers must still work.
 * @param problems What fails the required verdict, found while running.
 * @param coverageProblems What fails only coverage.
 */
export function evaluate({
  inventory: given,
  found,
  checks,
  actions,
  problems = [],
  coverageProblems = [],
}) {
  const required = [...problems];
  const all = [...coverageProblems];
  const inventory = given ?? { actions: actions ?? [], features: [] };
  if (!given) all.push("no validation/inventory.json: no upstream feature can be verified");
  const features = inventory.features ?? [];
  const byId = new Map();
  for (const feature of features) {
    if (byId.has(feature.id)) all.push(`${feature.id}: listed twice`);
    byId.set(feature.id, feature);
  }
  for (const id of found)
    if (!byId.has(id)) all.push(`${id}: new upstream feature, not in the inventory`);
  const present = new Set(found);
  for (const feature of features)
    if (!feature.manual && !present.has(feature.id))
      all.push(`${feature.id}: removed upstream, still in the inventory`);

  // The tools Amble really offers must be exactly the ones the inventory expects.
  const expected = new Set(inventory.actions ?? []);
  if (actions === null) required.push("the installed add-on's tools were never listed");
  else {
    for (const action of actions)
      if (!expected.has(action)) required.push(`agent tool ${action}: new, not in the inventory`);
    for (const action of expected)
      if (!actions.includes(action)) required.push(`agent tool ${action}: no longer offered`);
  }

  const kinds = new Map(
    (inventory.upstream ?? []).flatMap((upstream) =>
      upstream.surfaces.map((surface) => [surface.id, surface.kind]),
    ),
  );
  const results = features.map((feature) =>
    judge(feature, checks, feature.kind ?? kinds.get(feature.id.split(":")[0])),
  );
  // Every offered tool must have been called successfully, whether or not a feature cites it.
  const uncalled = [...expected].filter((action) => checks.get(`agent:${action}`) !== "pass");
  for (const action of uncalled) {
    required.push(
      `agent tool ${action}: ${checks.has(`agent:${action}`) ? "failed" : "was not exercised"}`,
    );
  }
  for (const [id, status] of checks)
    if (status !== "pass")
      (/^(ui|unit):/u.test(id) ? all : required).push(`check ${id}: failed`);

  const count = (status) => results.filter((result) => result.status === status).length;
  const summary = {
    features: results.length,
    passed: count("passed"),
    unsupported: count("unsupported"),
    failed: count("failed"),
    untested: count("untested"),
    missing: count("missing"),
    withoutAgentAccess: results.filter((result) => result.noAgent).length,
    tools: expected.size,
    toolsPassed: expected.size - uncalled.length,
  };
  const blocked = summary.failed + summary.untested + summary.missing > 0;
  const verdict = required.length === 0 ? "pass" : "fail";
  const coverage =
    verdict === "pass" && !blocked && all.length === 0 && results.length > 0 ? "pass" : "fail";
  return {
    verdict,
    coverage,
    summary,
    problems: [...new Set(required)],
    coverageProblems: [...new Set(all)],
    features: results,
  };
}

function judge(feature, checks, kind) {
  const result = (status, detail) => ({
    id: feature.id,
    status,
    ...(detail ? { detail } : {}),
    ...(feature.noAgent && status === "passed" ? { noAgent: feature.noAgent } : {}),
  });
  if (feature.missing) return result("missing", feature.missing);
  if (feature.unsupported) {
    const { platformReason } = feature.unsupported;
    return platformReason
      ? result("unsupported", platformReason)
      : result("untested", "unsupported without a platform reason");
  }
  const cited = feature.checks ?? [];
  if (cited.length === 0) return result("untested", "no check is cited");
  if (cited.some((id) => !CHECK_ID.test(id))) return result("untested", "malformed check id");
  const failed = cited.filter((id) => checks.get(id) === "fail");
  if (failed.length) return result("failed", failed.join(", "));
  const absent = cited.filter((id) => !checks.has(id));
  if (absent.length) return result("untested", `did not run: ${absent.join(", ")}`);
  // A unit test of the add-on on its own says nothing about Amble.
  if (!cited.some((id) => !id.startsWith("unit:")))
    return result("untested", "no check runs inside Amble");
  // A tool that does the same job does not show that the panel's control works.
  if (kind === "ui" && !cited.some((id) => id.startsWith("ui:")))
    return result("untested", "a panel feature, and no panel check drives it");
  if (!feature.noAgent && !cited.some((id) => id.startsWith("agent:")))
    return result("untested", "no agent check, and no reason why agents cannot need one");
  return result("passed");
}

export function reportMarkdown(report) {
  const { summary } = report;
  const lines = [
    `# Plugin suite: ${report.plugin} ${report.version ?? ""} — ${report.verdict.toUpperCase()}`,
    "",
    `Required (install, update, agent tools): **${report.verdict.toUpperCase()}**. Full feature coverage, ${report.coverageRequired ? "also required" : "not yet required"}: **${report.coverage.toUpperCase()}**.`,
    "",
    `Package sha256 \`${report.sha256 ?? "none"}\`, on ${report.platform}.`,
    "",
    `Features: ${summary.passed} passed, ${summary.unsupported} platform-unsupported, ${summary.failed} failed, ${summary.untested} untested, ${summary.missing} missing (of ${summary.features}).`,
    `Agent tools: ${summary.toolsPassed} of ${summary.tools} passed. Features with no agent access: ${summary.withoutAgentAccess}.`,
  ];
  for (const [title, list] of [
    ["Blocks the update", report.problems],
    ["Coverage gaps", report.coverageProblems],
  ]) {
    if (!list.length) continue;
    lines.push("", `## ${title}`, "", ...list.slice(0, 200).map((p) => `- ${p}`));
    if (list.length > 200) lines.push(`- ${list.length - 200} more in report.json`);
  }
  const open = report.features.filter((f) => !["passed", "unsupported"].includes(f.status));
  if (open.length) {
    lines.push("", "## Features not passed", "");
    lines.push(...open.slice(0, 300).map((f) => `- ${f.id}: ${f.status} (${f.detail ?? ""})`));
    if (open.length > 300) lines.push(`- ${open.length - 300} more in report.json`);
  }
  return `${lines.join("\n")}\n`;
}
