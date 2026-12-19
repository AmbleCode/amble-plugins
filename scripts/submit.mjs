#!/usr/bin/env node
// Turns a submission issue into a review pull request. Intake records the author's intent; only the
// reviewer pins an artifact. Adapted from getpaseo/plugins (MIT), see THIRD_PARTY_NOTICES.md.
//
//   ISSUE_NUMBER=12 node scripts/submit.mjs   one issue
//   node scripts/submit.mjs                   every open submission without a pull request
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { AuthorError, isSubmissionIssue, parseSubmissionIssue } from "./lib/source.mjs";

const run = (command, args) => execFileSync(command, args, { encoding: "utf8" }).trim();
const gh = (...args) => run("gh", args);
const ghJson = (...args) => JSON.parse(gh(...args));
const git = (...args) => run("git", args);

function submit(number) {
  const issue = ghJson("issue", "view", number, "--json", "body,author,title,state,url,labels,comments");
  if (issue.state !== "OPEN" || /\/pull\/\d+$/u.test(issue.url)) return;
  const labelled = issue.labels.some((label) => label.name === "submission");
  if (!labelled && !isSubmissionIssue(issue.body)) return;
  if (!labelled) gh("issue", "edit", number, "--add-label", "submission");
  const comment = (body) => {
    if (!issue.comments.some((entry) => entry.body === body)) gh("issue", "comment", number, "--body", body);
  };
  const branch = `submit/issue-${number}`;
  const pulls = ghJson("pr", "list", "--head", branch, "--state", "all", "--json", "number,state,url,closedAt");
  // The reviewer owns the branch once a pull request exists and reads later edits from the issue.
  const active = pulls.find((pull) => pull.state !== "CLOSED");
  if (active) return console.log(`Already in review: ${active.url}`);
  const closed = pulls.map((pull) => pull.closedAt).sort().at(-1);
  // A closed review is reopened only after the submitter edits or replies again.
  if (closed) {
    const [owner, name] = process.env.GITHUB_REPOSITORY.split("/");
    const activity = ghJson("api", "graphql", "-F", `number=${number}`, "-f", `owner=${owner}`, "-f", `name=${name}`, "-f",
      "query=query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){issue(number:$number){lastEditedAt comments(last:100){nodes{createdAt author{__typename}}}}}}",
    ).data.repository.issue;
    const dates = [activity.lastEditedAt, ...activity.comments.nodes.filter((c) => c.author?.__typename === "User").map((c) => c.createdAt)];
    if (!dates.some((date) => date && date > closed)) return;
  }
  try {
    const categories = JSON.parse(readFileSync("categories.json", "utf8"));
    const submission = parseSubmissionIssue(issue.body, categories);
    git("checkout", "-B", branch, "origin/main");
    const file = `submissions/${number}.json`;
    mkdirSync("submissions", { recursive: true });
    writeFileSync(file, `${JSON.stringify({ issue: Number(number), title: issue.title, submittedBy: issue.author.login, ...submission }, null, 2)}\n`);
    git("add", file);
    git("commit", "-m", `Submit plugin from issue #${number}`);
    git("push", "--force-with-lease", "--set-upstream", "origin", branch);
    const url = gh("pr", "create", "--head", branch, "--base", "main", "--label", "submission", "--title", `Review ${issue.title}`, "--body",
      [
        `Closes #${number}. Submitted by @${issue.author.login}.`,
        "",
        `Ready for review under REVIEW.md. The reviewer pins the source in \`${file}\`, completes the listing and removes that file.`,
      ].join("\n"),
    );
    comment(`@${issue.author.login}, your submission is ready for review: ${url}`);
  } catch (error) {
    comment(
      error instanceof AuthorError
        ? `${error.message}\n\nEdit this issue and intake will retry automatically.`
        : "I couldn't open the review pull request because of a service error. It will retry automatically; there is nothing you need to change.",
    );
    throw error;
  }
}

const single = process.env.ISSUE_NUMBER;
if (single && !/^[1-9]\d*$/u.test(single)) throw new Error("ISSUE_NUMBER must be a positive issue number");
const numbers = single
  ? [single]
  : ghJson("issue", "list", "--state", "open", "--limit", "500", "--json", "number,body,labels")
      .filter((issue) => issue.labels.some((label) => label.name === "submission") || isSubmissionIssue(issue.body))
      .map((issue) => String(issue.number));
for (const number of numbers) {
  try {
    submit(number);
  } catch (error) {
    console.error(`Issue #${number}: ${error.message}`);
    if (!(error instanceof AuthorError)) process.exitCode = 1;
  }
}
