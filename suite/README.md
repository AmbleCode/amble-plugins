# Plugin suite

A plugin version ships only when its exact package passes this suite inside Amble. A pin in
`sources.json` that moves is checked by `.github/workflows/plugin-suite.yml`; a failed pin is not
merged, so users stay on the last good version.

## Which plugins

The suite is for Amble's own plugins: the pins in `sources.json`. Community plugins (`community/`) are
never run by it, are not held back for having no test scripts, and are never reported as tested. Their
review and pin checks (`scripts/validate.mjs`) are unchanged.

## Two verdicts

| Verdict | Covers | Effect now |
| --- | --- | --- |
| Required | Install, damaged update keeps the previous version, update, Amble tools reaching the agent, and every agent tool the plugin offers. | Fails the run. |
| Coverage | Every upstream feature in the inventory, panel checks, upstream drift. | Reported. `--require-coverage` makes it fail the run; turn that on in the workflow once the gaps are closed. |

An Amble plugin with no `validation/` folder is still installed and updated. If it offers agents any tool,
the run fails until scenarios call it.

## Run it

```
node suite/run.mjs --addon <add-on checkout> --package <dir>/<id>-<version>.zip \
  --amble <AmbleCode/Amble checkout> [--previous <dir>/<id>-<last good>.zip] [--out <folder>]
```

The Amble checkout needs `npm ci`, `npm run postinstall` and `npm run build:server` in `app/`.
Exit 0 means the required checks passed. `report.json` and `report.md` in the output folder say what happened. No model
key is used. From Amble, open this repository as a workspace and ask an agent to run the command,
or run it in a workspace terminal.

## What it does

1. Fetches upstream at the inventory's commit and extracts its features. New, removed or unlisted
   features fail, and so does a build pinned to a different commit.
2. Inside a real Amble host, installs the zip through the add-on installer people use (release
   address, checksum, size limits). With `--previous`, installs that first, checks a damaged
   update leaves it running, then updates.
3. Creates an agent, takes the Amble MCP server from the session configuration Amble injected, and
   runs the add-on's scenarios through `list_extensions` and `call_extension`.
4. Runs the add-on's panel checks, if it has any.
5. Required: every offered tool was called successfully and the install and update steps passed.
   Coverage: every feature passed or has a platform reason. Nothing skipped or unrun counts as passed.

A scripted model cannot show that a real model picks the right tool, understands the descriptions
and schemas, or makes something good with them.

## What an add-on provides

Its zip is laid out as Amble's installer expects (one `<id>/` folder, at most 50 MB packed (150 MB for video-editor), 200 MB
and 4000 files unpacked) and named `<id>-<version>.zip`. Its repository holds:

| File | Purpose |
| --- | --- |
| `amble-plugin.json` | The id the package installs as. |
| `validation/inventory.json` | Upstream features and Amble tools. |
| `validation/scenarios.mjs` | The scripted model. |
| `validation/suite.json` | Optional panel checks. |

### inventory.json

```json
{
  "plugin": "<id>",
  "upstream": [
    {
      "name": "upstream-name",
      "repository": "owner/repo",
      "commit": "<full sha>",
      "pinnedBy": { "file": "tools/upstream.json", "key": "commit" },
      "surfaces": [
        { "id": "agent-tool", "kind": "agent", "files": ["src/tools/*.ts"], "pattern": "name: '([a-z_]+)'" }
      ]
    }
  ],
  "actions": ["every", "tool", "amble", "offers"],
  "features": [
    { "id": "agent-tool:open_file", "checks": ["agent:open_file"] },
    { "id": "ui-command:zoom", "checks": ["ui:zoom"], "noAgent": "Changes only the view." },
    { "id": "format:raw", "unsupported": { "platformReason": "Needs a native codec Amble does not ship." } },
    { "id": "agent-tool:x", "missing": "Not ported yet." },
    { "id": "amble:history", "manual": true, "kind": "agent", "checks": ["agent:undo"] }
  ]
}
```

- A surface has `kind` `ui`, `format`, `agent` or `cli`, `files` globs, a `pattern` whose group 1
  is the name, and optionally `within` (a regex whose group 1 narrows each file) and `exclude`.
  Cover UI commands, file formats and CLI or MCP tools. A surface that finds nothing fails.
- A feature id is `<surface id>:<name>`. `manual` marks one no surface can extract.
- `missing` always fails. `unsupported` is for what the platform cannot do, not for work not done.
- Check ids: `agent:<tool>`, `scenario:<name>`, `host:<step>`, `ui:<name>`, `unit:<name>`. A
  feature needs an `agent:` check unless `noAgent` gives a reason, and a `ui` feature also needs a
  `ui:` panel check. `unit:` alone never passes.

### scenarios.mjs

```js
export default [
  {
    name: "files",
    async run({ call, refused, expect, workspaceDirectory }) {
      const made = await call("create_file", { name: "a" }); // returns the tool's result
      await refused("create_file", { name: "../a" });
      expect((await call("list_files")).files).toContain(made.id);
    },
  },
];
```

Amble adds `projectId` and `workspaceId`. Check the effect, not only that the call returned. A
failing scenario fails every tool it called.

### suite.json

```json
{ "ui": [{ "name": "panel", "command": "node validation/panel.mjs", "timeoutMinutes": 30 }] }
```

The command runs in the add-on folder with `SUITE_AMBLE`, `SUITE_PACKAGE` and `SUITE_UI_RESULTS`,
and writes `{"checks":[{"id":"ui:zoom","status":"pass"}]}` to the last one. It must install that
package into an isolated Amble, never the person's running one.

## Design for this now

- Every upstream feature needs a tool an agent can call, with a result the scenario can check.
- Tools need a description and an object input schema.
- Tools must work with no panel open. A feature that needs the panel needs a panel check, and
  agent tools that only answer while it is open cannot pass the host run.
- Keep the upstream commit in one JSON file and build from it.
- Keep lists of commands, formats and tools in places a regex can read.
