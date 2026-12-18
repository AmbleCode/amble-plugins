# Amble plugins

This is the list of plugins that Amble builds, reviews and releases. Each entry pins one release,
and Amble verifies that release's checksum before it installs anything.

You can browse the same list inside Amble under **Settings > Plugins**.

## Plugins

| Plugin | What it does | Licence | Version | Source |
| --- | --- | --- | --- | --- |
| **Amble Design** | Turn a brief into an editable HTML design in a workspace panel while your Amble agents edit the same artifacts. Download it in Amble's first-run add-on menu or from Settings > Plugins. | Apache-2.0 | 0.1.0 | [AmbleCode/amble-design](https://github.com/AmbleCode/amble-design) |
| **Video editor** | Edit footage in a workspace panel while your Amble agents edit the same project. Download it in Amble's first-run add-on menu or from Settings > Plugins. | Apache-2.0 | 0.1.0 | [AmbleCode/amble-video-editor](https://github.com/AmbleCode/amble-video-editor) |
| **Amble Teams** | Coordinate agents and people in one workspace panel. | Apache-2.0 | 0.1.0-preview.6 | [AmbleCode/amble-teams](https://github.com/AmbleCode/amble-teams) |
| **Terminal Appearance** | Customise terminal fonts and colours, preview changes and import a Ghostty appearance. | Apache-2.0 | 0.1.0-preview.2 | [AmbleCode/amble-terminal-appearance](https://github.com/AmbleCode/amble-terminal-appearance) |
| **GitHub panel** | Worktree changes, history, branches, compare and Git tools in the workspace Explorer. | Apache-2.0 | 0.1.0-preview.1 | [AmbleCode/amble-github-panel](https://github.com/AmbleCode/amble-github-panel) |
| **VSCodium** | The VSCodium IDE surface in the workspace launcher and file routing. | MIT | 0.1.0-preview.1 | [AmbleCode/amble-vscodium-ide](https://github.com/AmbleCode/amble-vscodium-ide) |
| **Amble Notebooks** | Write local Markdown notes in a workspace panel and reference them from your Amble agents. | Apache-2.0 | 0.1.0-preview.1 | [AmbleCode/amble-notebooks](https://github.com/AmbleCode/amble-notebooks) |
| **Amble Craft Anything** | Study how a website, app or game works with real inspection tools, then have your connected agent build your own version. | Apache-2.0 | 0.1.0 | [AmbleCode/amble-craft-anything](https://github.com/AmbleCode/amble-craft-anything) |
| **Amble Organization** | Give your Bots a company structure: a CEO, coordinators and workers with goals and advisory budgets. | Apache-2.0 | 0.1.0-preview.1 | [AmbleCode/amble-organization](https://github.com/AmbleCode/amble-organization) |
| **marimo Notebooks** | Find reactive Python notebooks and open the marimo editor on the host desktop. | Apache-2.0 | 0.1.1 | [AmbleCode/amble-research-marimo](https://github.com/AmbleCode/amble-research-marimo) |

Each release package is published from the plugin's own repository, one `v<version>` release per
version. Amble reads this repository as its plugin registry; the same records are the install pins.

## Install

In Amble, open **Settings > Plugins**, choose a plugin, review its source and trust notice, and
install it on the computer that will run it. Plugins run trusted code with the host user's access.
Listing a plugin installs nothing: nothing is downloaded, enabled or run until you confirm on that
computer.

## Files

| File | What it is |
| --- | --- |
| `addons.json` | The add-on catalogue text: summary, overview, data access, credits, requirements, setup steps, agent operations and demo for each plugin. Edit this file. |
| `sources.json` | Source repository, featured flag and the exact published release pin for each plugin. |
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

Amble's own plugins use one artifact kind the Paseo protocol does not define. It pins the release in
the plugin's own repository:

```json
{
  "kind": "release",
  "repository": "https://github.com/AmbleCode/amble-design",
  "version": "0.2.0",
  "tag": "v0.2.0",
  "asset": "amble-design-0.2.0.zip",
  "checksums": "SHA256SUMS-amble-design.txt",
  "sha256": "<the archive SHA-256>"
}
```

The Amble host resolves it to
`<repository>/releases/download/<tag>/<asset>`, checks the published SHA-256 and the reviewed pin,
and then installs it. Clients that only know the `npm` and `git` kinds can still list these plugins
but cannot install them.

Only MIT, Apache-2.0, BSD and ISC plugins with a published release tag are listed. A plugin whose
status is `held` is left out.

## Changes and reviews

The Amble team maintains this registry. To suggest a change, open an issue or pull request.
Report a security problem privately as described in [SECURITY.md](SECURITY.md). The default
registry base is `https://raw.githubusercontent.com/AmbleCode/amble-plugins/main`; publish this
repository publicly (or serve the same files from a public HTTPS static host) for apps and the CLI
to read it without credentials.

## Licence

The list and scripts are released under the [MIT License](LICENSE). Each plugin has its own
licence, shown in the table above and in its release.
