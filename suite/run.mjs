#!/usr/bin/env node
// Validates one packaged add-on inside Amble. See suite/README.md.
//
//   node suite/run.mjs --addon <add-on checkout> --package <candidate.zip> --amble <Amble checkout>
//        [--previous <last good.zip>] [--out <folder>] [--upstream-cache <folder>]
//
// Exit 0 when the required checks pass: install, update, rollback and every agent tool. With
// --require-coverage, only when every upstream feature also passed. Anything that did not run
// counts against it.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { evaluate, extractInventory, pinProblems, reportMarkdown } from "./lib/inventory.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const { values } = parseArgs({
  options: {
    addon: { type: "string" },
    package: { type: "string" },
    previous: { type: "string" },
    amble: { type: "string" },
    out: { type: "string" },
    "upstream-cache": { type: "string" },
    "foundation-version": { type: "string", default: "0.11.2" },
    "require-coverage": { type: "boolean", default: false },
  },
});
for (const name of ["addon", "package", "amble"])
  if (!values[name]) {
    console.error(`--${name} is required`);
    process.exit(2);
  }

const addon = resolve(values.addon);
const amble = resolve(values.amble);
const out = resolve(values.out ?? "plugin-suite-report");
const cache = resolve(values["upstream-cache"] ?? join(out, "upstream"));
rmSync(join(out, "report.json"), { force: true });
mkdirSync(out, { recursive: true });
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const problems = [];
const coverageProblems = [];
const checks = new Map();
let actions = null;

/** The version a release archive is named for: `<id>-<version>.zip`. */
function versionOf(file, id) {
  const match = new RegExp(`${id}-(\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.]+)?)\\.zip$`, "u").exec(file);
  if (!match) throw new Error(`${file} is not named ${id}-<version>.zip`);
  return match[1];
}

function fetchUpstream(upstream) {
  const dir = join(cache, `${upstream.name}-${upstream.commit}`);
  if (!existsSync(join(dir, ".done"))) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
    git("init", "--quiet");
    git("config", "core.longpaths", "true");
    git(
      "fetch",
      "--quiet",
      "--depth",
      "1",
      `https://github.com/${upstream.repository}`,
      upstream.commit,
    );
    git("checkout", "--quiet", "--detach", "FETCH_HEAD");
    writeFileSync(join(dir, ".done"), "");
  }
  return dir;
}

function note(check) {
  // A check reported twice passes only if every report of it passed.
  if (checks.get(check.id) !== "fail") checks.set(check.id, check.status === "pass" ? "pass" : "fail");
  const list = /^(ui|unit):/u.test(check.id) ? coverageProblems : problems;
  if (check.status !== "pass") list.push(`${check.id}: ${check.detail ?? "failed"}`);
}

/** The repository whose releases this Amble's add-on installer accepts. */
function releaseRepository() {
  const installer = join(
    amble,
    "app/packages/server/src/features/plugin-inventory/addon-download/install.ts",
  );
  const found = /github\.com\/(AmbleCode\/[A-Za-z0-9._-]+)\/releases\/download/u.exec(
    readFileSync(installer, "utf8").replaceAll("\\", ""),
  );
  if (!found) throw new Error("cannot tell where this Amble downloads add-ons from");
  return found[1];
}

function hostRun(id, version, scenarios) {
  const server = join(amble, "app/packages/server");
  const folder = join(server, "src/server/zz-plugin-suite");
  const results = join(out, "host.json");
  for (const file of [results, `${results}.trace.log`, `${results}.daemon.log`])
    rmSync(file, { force: true });
  mkdirSync(folder, { recursive: true });
  try {
    copyFileSync(join(here, "host/plugin-suite.test.ts"), join(folder, "plugin-suite.test.ts"));
    const previous = values.previous ? resolve(values.previous) : "";
    // Windows runners give an 8.3 temporary path (RUNNER~1). Watching a folder by that name
    // trips a libuv assertion that kills the host, so hand the run the long name.
    const temporary = realpathSync.native(tmpdir());
    const run = spawnSync(
      process.execPath,
      [
        join(amble, "app/node_modules/vitest/vitest.mjs"),
        "run",
        "src/server/zz-plugin-suite/plugin-suite.test.ts",
        "--maxWorkers=1",
      ],
      {
        cwd: server,
        stdio: "inherit",
        timeout: 45 * 60_000,
        env: {
          ...process.env,
          TEMP: temporary,
          TMP: temporary,
          SUITE_PLUGIN_ID: id,
          SUITE_RELEASES: releaseRepository(),
          SUITE_VERSION: version,
          SUITE_PACKAGE: resolve(values.package),
          SUITE_SCENARIOS: scenarios,
          SUITE_HOST_RESULTS: results,
          SUITE_PREVIOUS: previous,
          SUITE_PREVIOUS_VERSION: previous ? versionOf(previous, id) : "",
          SUITE_AMBLE_VERSION: json(join(amble, "app/packages/desktop/package.json")).version,
          SUITE_FOUNDATION_VERSION: values["foundation-version"],
        },
      },
    );
    if (run.status !== 0) problems.push(`the run inside Amble exited with ${run.status ?? run.signal}`);
    if (!existsSync(results)) {
      problems.push("the run inside Amble left no results");
      return;
    }
    const host = json(results);
    actions = host.actions;
    host.checks.forEach(note);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The add-on's own checks in a real client. Each command writes `{checks:[{id,status}]}`. */
function uiRuns(config) {
  for (const [index, run] of (config.ui ?? []).entries()) {
    const results = join(out, `ui-${index}.json`);
    rmSync(results, { force: true });
    const done = spawnSync(run.command, {
      cwd: addon,
      shell: true,
      stdio: "inherit",
      timeout: (run.timeoutMinutes ?? 45) * 60_000,
      env: {
        ...process.env,
        SUITE_AMBLE: amble,
        SUITE_PACKAGE: resolve(values.package),
        SUITE_UI_RESULTS: results,
      },
    });
    // A panel run that dies leaves its checks unrun: agent tools among them still block.
    if (done.status !== 0)
      coverageProblems.push(`${run.name}: exited with ${done.status ?? done.signal}`);
    if (existsSync(results)) json(results).checks.forEach(note);
    else coverageProblems.push(`${run.name}: left no results`);
  }
}

let inventory = null;
let id = "unknown";
let version;
let found = [];
try {
  const manifestFile = ["amble-plugin.json", "paseo-plugin.json"]
    .map((name) => join(addon, name))
    .find(existsSync);
  if (!manifestFile) throw new Error("no amble-plugin.json in the add-on");
  id = json(manifestFile).id;
  version = versionOf(resolve(values.package), id);
  const inventoryFile = join(addon, "validation/inventory.json");
  if (existsSync(inventoryFile)) {
    inventory = json(inventoryFile);
    if (inventory.plugin !== id) throw new Error(`the inventory is for ${inventory.plugin}`);
    // Upstream drift is a coverage gap; it must not stop the install and tool checks.
    try {
      coverageProblems.push(...pinProblems(inventory, (file) => json(join(addon, file))));
      const dirs = Object.fromEntries(
        (inventory.upstream ?? []).map((upstream) => [upstream.name, fetchUpstream(upstream)]),
      );
      const extracted = extractInventory(inventory, dirs);
      found = extracted.found;
      coverageProblems.push(...extracted.problems);
    } catch (error) {
      coverageProblems.push(`upstream: ${error.message}`);
    }
  }

  // With no scenarios the package is still installed and updated, and any tool it offers is unrun.
  let scenarios = join(addon, "validation/scenarios.mjs");
  if (!existsSync(scenarios)) {
    scenarios = join(out, "no-scenarios.mjs");
    writeFileSync(scenarios, "export default [];\n");
  }
  hostRun(id, version, scenarios);
  const config = join(addon, "validation/suite.json");
  if (existsSync(config)) uiRuns(json(config));
} catch (error) {
  problems.push(error.message);
}

const commitOf = (dir) => {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
  } catch {
    return null;
  }
};
const report = {
  plugin: id,
  version,
  sha256: existsSync(values.package)
    ? createHash("sha256").update(readFileSync(values.package)).digest("hex")
    : null,
  platform: `${process.platform}-${process.arch}`,
  commits: { addon: commitOf(addon), amble: commitOf(amble), suite: commitOf(here) },
  updateFrom: values.previous ?? null,
  coverageRequired: values["require-coverage"],
  ...evaluate({ inventory, found, checks, actions, problems, coverageProblems }),
};
writeFileSync(join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
const markdown = reportMarkdown(report);
writeFileSync(join(out, "report.md"), markdown);
if (process.env.GITHUB_STEP_SUMMARY)
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, markdown, { flag: "a" });
console.log(markdown.split("\n").slice(0, 40).join("\n"));
console.log(`Report: ${join(out, "report.json")}`);
const passed = report.verdict === "pass" && (!report.coverageRequired || report.coverage === "pass");
process.exit(passed ? 0 : 1);
