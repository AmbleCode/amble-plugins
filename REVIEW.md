# Review policy

The registry helps authors publish useful plugins and helps Amble users install reviewed
artifacts. Reviewers complete the listing work they can do themselves and check the artifact
for malicious, deceptive or seriously unsafe behaviour. Ordinary submissions should move
through to approval once the concrete requirements are met. Editorial preferences and
hypothetical improvements are not extra acceptance requirements.

## From submission to review

Intake opens a pull request holding `submissions/<issue>.json`. Read the linked issue and use the
supplied Git reference or npm version when there is one; otherwise use the default branch or
`latest`. Authors do not need to tag a release first.

1. Pin it: `node scripts/add.mjs <source> --categories <slugs> --submitted-by <login>`.
   This writes `community/<owner>/<slug>.json`.
2. Complete `listing.name` and `listing.description`, and add an overview at
   `community/<owner>/<slug>.md` when it helps someone decide whether to install.
3. Delete the submission file, run `node scripts/build.mjs`, and commit.

## The artifact is the product

Review exactly what the record installs, without executing it:

- npm: the tarball at `artifact.resolved`, matching `artifact.integrity`.
- Git: the tree at `artifact.commit` on `artifact.remote`, under `artifact.pluginPath` when present.

Never install, build, import or run plugin code or its dependencies during review. Fetching,
extracting, reading and comparing files is fine. For an update, compare the old and new artifacts
and judge the changes.

## Acceptance requirements

The record identifies the intended plugin and installs the exact reviewed artifact: check the
pin, manifest, plugin path and entry files, and that the submitter has a fair claim to it. Review
install and build commands and every script they run. Dependency installation must use a lockfile
that fixes the tree. Every listing needs an accurate one-sentence description.

## Security review

Judge access against what the plugin does: dependencies and preparation scripts, network requests
and the data they send, credential and environment reads, filesystem writes and deletes,
subprocesses, evaluated or downloaded code, and whether the code can be read at all. Record
concrete harmful behaviour, such as credential theft, hidden data transmission, code injection,
unprompted remote execution or destructive actions outside the plugin's purpose. Subprocesses,
service connections and configuration reads are not findings by themselves. Unavailable source
does not establish malice; say what could not be inspected.

## Outcomes

Approve and merge once the review is complete and the listing is ready. Request changes only for a
concrete blocker that needs the author, and say exactly what to do. Every completed review gets one
short message that mentions the submitter: what happened, what you edited and what they need to do.
Clearly malicious submissions may be closed with the evidence.

## Removing a listing

An author may ask for removal in an issue or pull request. Confirm the request comes from the
account that submitted or owns the plugin, then delete its record and overview and rebuild.
Removal does not touch packages, repositories or installed copies.
