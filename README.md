# Amble plugins

This is the list of plugins that Amble builds, reviews and releases. Each entry pins one release,
and Amble verifies that release's checksum before it installs anything.

You can browse the same list inside Amble under **Settings > Plugins**.

## Plugins

| Plugin | What it does | Licence | Version | Source |
| --- | --- | --- | --- | --- |
| **Amble Design** | Turn a brief into an editable HTML design in a workspace panel while your Amble agents edit the same artifacts. Ships with the Amble desktop app. | MIT | 0.1.0 | [AmbleCode/amble-design](https://github.com/AmbleCode/amble-design) |
| **Video editor** | Edit footage in a workspace panel while your Amble agents edit the same project. Ships with the Amble desktop app. | MIT | 0.1.0 | [AmbleCode/amble-video-editor](https://github.com/AmbleCode/amble-video-editor) |
| **Amble Teams** | Coordinate agents and people in one workspace panel. | MIT | 0.1.0-preview.6 | In the Amble repository |
| **Terminal Appearance** | Customise terminal fonts and colours, preview changes and import a Ghostty appearance. | Apache-2.0 | 0.1.0-preview.2 | In the Amble repository |
| **GitHub panel** | Worktree changes, history, branches, compare and Git tools in the workspace Explorer. | MIT | 0.1.0-preview.1 | In the Amble repository |
| **VSCodium** | The VSCodium IDE surface in the workspace launcher and file routing. | MIT | 0.1.0-preview.1 | In the Amble repository |
| **Amble Notebooks** | Write local Markdown notes in a workspace panel and reference them from your Amble agents. | MIT | 0.1.0-preview.1 | In the Amble repository |
| **Amble Craft Anything** | Study how a website, app or game works with real inspection tools, then have your connected agent build your own version. | MIT | 0.1.0 | [AmbleCode/amble-video-editor](https://github.com/AmbleCode/amble-video-editor) |
| **Amble Organization** | Give your Bots a company structure: a CEO, coordinators and workers with goals and advisory budgets. | MIT | 0.1.0-preview.1 | In the Amble repository |

Release packages are published on
[AmbleCode/amble-releases](https://github.com/AmbleCode/amble-releases), one tag per version.
`addons.json` also carries **marimo Notebooks**, which is under the Amble EULA. The app does not
list it in the plugin gallery, so it is left out of `index.json`.

## Install

In Amble, open **Settings > Plugins**, choose a plugin, review its source and trust notice, and
install it on the computer that will run it. Plugins run trusted code with the host user's access.
Listing a plugin installs nothing: nothing is downloaded, enabled or run until you confirm on that
computer.

## Files

| File | What it is |
| --- | --- |
| `addons.json` | The add-on catalogue in the format the Amble app reads: summary, overview, data access, credits, requirements, setup steps, agent operations and demo for each plugin. Edit this file. |
| `sources.json` | Source repository and featured flag for plugins that have their own repository. |
| `categories.json` | Gallery categories. |
| `index.json` | Generated directory document: every listable plugin, in the plugin registry protocol v1 format. |
| `plugins/amble/<id>.json` | Generated detail document for one plugin, with its overview. |
| `scripts/build.mjs` | Regenerates `index.json` and `plugins/` from the files above. |

Run `node scripts/build.mjs` after you change `addons.json`, `sources.json` or `categories.json`,
and `node scripts/build.mjs --check` to confirm the generated files are current.

## Format

`index.json` and the detail documents follow the open
[plugin registry protocol v1](https://github.com/getpaseo/plugins/blob/main/PROTOCOL.md): a
directory at `index.json` and one detail document per plugin at `plugins/<owner>/<slug>.json`.
IDs are `amble/<id>`, as in the app.

Amble's own plugins use one artifact kind the protocol does not define:

```json
{ "kind": "release", "version": "0.1.0", "tag": "amble-design-v0.1.0" }
```

The Amble host resolves it to the ZIP named `<id>-<version>.zip` on that
`AmbleCode/amble-releases` tag, checks the published SHA-256 and then installs it. Clients that
only know the `npm` and `git` kinds can still list these plugins but cannot install them.

Only MIT, Apache-2.0, BSD and ISC plugins with a published release tag are listed. A plugin whose
status is `held` is left out.

## Changes and reviews

The Amble team maintains this list. To suggest a change, open an issue or pull request. Report a
security problem privately as described in [SECURITY.md](SECURITY.md).

## Licence

The list and scripts are released under the [MIT License](LICENSE). Each plugin has its own
licence, shown in the table above and in its release.
