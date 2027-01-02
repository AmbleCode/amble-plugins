#!/usr/bin/env node
// Which pins a change moves. Each one has to pass the suite before the change can merge, so users
// keep the last good version until it does.
//
//   node suite/gate.mjs plan <base ref>          changed pins, as a workflow matrix
//   node suite/gate.mjs verdict <plan> <result>  fails unless every planned run succeeded
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Pins in `head` that are new or name different bytes than in `base`. */
export function changedPins(base, head) {
  return Object.entries(head).flatMap(([id, source]) => {
    const pin = source.release;
    const old = base[id]?.release;
    if (!pin || (old && old.sha256 === pin.sha256 && old.tag === pin.tag)) return [];
    return [
      {
        id,
        repository: source.repository.replace(/^https:\/\/github\.com\//u, ""),
        commit: pin.commit,
        tag: pin.tag,
        asset: pin.asset,
        sha256: pin.sha256,
        previousTag: old?.tag ?? "",
        previousAsset: old?.asset ?? "",
      },
    ];
  });
}

/** A skipped, cancelled or unrun suite is not a pass. */
export function verdict(planResult, planned, runResult) {
  if (planResult !== "success") return "the list of changed pins was not produced";
  if (planned === 0) return null;
  return runResult === "success" ? null : `the plugin suite did not pass: ${runResult}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  if (command === "plan") {
    const base = JSON.parse(
      execFileSync("git", ["show", `${args[0]}:sources.json`], { encoding: "utf8" }),
    );
    console.log(JSON.stringify(changedPins(base, JSON.parse(readFileSync("sources.json", "utf8")))));
  } else if (command === "verdict") {
    const [planResult, plan, runResult] = args;
    const problem = verdict(planResult, plan ? JSON.parse(plan).length : -1, runResult);
    if (problem) {
      console.error(problem);
      process.exit(1);
    }
    console.log("Every moved pin passed the plugin suite.");
  } else {
    console.error("usage: gate.mjs plan <base> | verdict <plan result> <plan> <run result>");
    process.exit(2);
  }
}
