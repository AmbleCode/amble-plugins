# Amble plugins

The Amble plugin registry: the plugins Amble builds and releases, and community plugins that have
been reviewed. Each entry pins one exact artifact, and Amble verifies it before it installs anything.

**[Submit a plugin](https://github.com/AmbleCode/amble-plugins/issues/new?template=submit-plugin.yml)**
· [Request a plugin](https://github.com/AmbleCode/amble-plugins/issues/new?template=request-plugin.yml)

## Amble and Community plugins

Every listing is one or the other, shown in its `publisher` field.

| | Amble (`"publisher": "amble"`) | Community (`"publisher": "community"`) |
| --- | --- | --- |
| Who builds it | Amble | Its author |
| Listed from | `addons.json` and `sources.json`, in `AmbleCode` repositories | `community/` |
| Tested in Amble before an update | Yes, the [plugin suite](suite/README.md) | **No.** Amble does not build or test it |
| Checks before listing | The suite, release checksum and pin | Review under [REVIEW.md](REVIEW.md), exact artifact pin |

Which list an entry is in decides this. Nothing in a plugin's manifest or record can claim Amble, and
a listing with no `publisher` is not Amble's.

## Submit a plugin

1. Open the [submission form](https://github.com/AmbleCode/amble-plugins/issues/new?template=submit-plugin.yml)
   and use your plugin's name as the issue title.
2. In **Source**, paste its public GitHub repository or folder URL, or its npm package, then tick its
   categories. Your repository or package needs an `amble-plugin.json` manifest.
3. A review pull request is opened from your issue. A tag or commit is optional; without one the
   reviewer pins the current default branch, or the latest npm version.
4. A reviewer checks the artifact under [REVIEW.md](REVIEW.md), completes the listing and tells you
   the outcome.

Edit the issue to correct anything. npm updates are proposed automatically; to update a Git plugin,
submit it again. To remove your listing, open a blank issue naming the plugin.

You do not have to wait for a review to share a plugin: a public repository with the `amble-plugin`
topic and an `amble-plugin.json` at its root also shows under **Settings > Plugins > Community** in
Amble, marked as not reviewed.

## Request a plugin

Want something that does not exist yet? Open a
[plugin request](https://github.com/AmbleCode/amble-plugins/issues/new?template=request-plugin.yml).

## Amble's plugins

| Plugin | What it does | Licence | Version | Source |
| --- | --- | --- | --- | --- |
| **Amble Design** | Turn a brief into an editable HTML design in a workspace panel while your Amble agents edit the same artifacts. Download it in Amble's first-run add-on menu or from Settings > Plugins. | Apache-2.0 | 0.2.3 | [AmbleCode/amble-design](https://github.com/AmbleCode/amble-design) |
| **Video editor** | Edit footage in a workspace panel while your Amble agents edit the same project. Download it in Amble's first-run add-on menu or from Settings > Plugins. | Apache-2.0 | 0.2.3 | [AmbleCode/amble-video-editor](https://github.com/AmbleCode/amble-video-editor) |
| **Amble Teams** | Coordinate agents and people in one workspace panel. | Apache-2.0 | 0.1.0-preview.7 | [AmbleCode/amble-teams](https://github.com/AmbleCode/amble-teams) |
| **Terminal Appearance** | Customise terminal fonts and colours, preview changes and import a Ghostty appearance. | Apache-2.0 | 0.1.0-preview.4 | [AmbleCode/amble-terminal-appearance](https://github.com/AmbleCode/amble-terminal-appearance) |
| **GitHub panel** | Worktree changes, history, branches, compare and Git tools in the workspace Explorer. | Apache-2.0 | 0.1.1 | [AmbleCode/amble-github-panel](https://github.com/AmbleCode/amble-github-panel) |
| **VSCodium** | Open and edit project files in VSCodium inside the Amble desktop app. VSCodium itself is a separate download. | MIT | 0.1.0-preview.1 | [AmbleCode/amble-vscodium-ide](https://github.com/AmbleCode/amble-vscodium-ide) |
| **Amble Notebooks** | Write local Markdown notes in a workspace panel and reference them from your Amble agents. | Apache-2.0 | 0.1.0-preview.4 | [AmbleCode/amble-notebooks](https://github.com/AmbleCode/amble-notebooks) |
| **Amble Craft Anything** | Study how a website, app or game works with real inspection tools, then have your connected agent build your own version. | Apache-2.0 | 0.2.11 | [AmbleCode/amble-craft-anything](https://github.com/AmbleCode/amble-craft-anything) |
| **marimo Notebooks** | Find reactive Python notebooks and open the marimo editor on the host desktop. | Apache-2.0 | 0.1.6 | [AmbleCode/amble-research-marimo](https://github.com/AmbleCode/amble-research-marimo) |
| **Whiteboard** | Sketch diagrams in a workspace panel, with Amble agents drawing on the same board. | Apache-2.0 | 0.1.1 | [AmbleCode/amble-excalidraw](https://github.com/AmbleCode/amble-excalidraw) |
| **Music Control** | Write and edit multitrack MIDI songs, with Amble agents editing the same song. | Apache-2.0 | 0.2.0 | [AmbleCode/amble-music-control](https://github.com/AmbleCode/amble-music-control) |

Each release package is published from the plugin's own repository, one `v<version>` release per
version. Whiteboard and Music Control install from a pinned commit of their repository instead. Amble reads this repository as its plugin registry; the same records are the install pins.

## Install

Amble reads this list and shows it under **Settings > Plugins**. To use a different list, start the
Amble host with `AMBLE_PLUGIN_REGISTRY` set to its address. Choose a plugin, review its source and trust notice, and
install it on the computer that will run it. Plugins run trusted code with the host user's access.
Listing a plugin installs nothing: nothing is downloaded, enabled or run until you confirm on that
computer.

## Files

| File | What it is |
| --- | --- |
| `addons.json` | The add-on catalogue text: summary, overview, data access, credits, requirements, setup steps, agent operations and demo for each plugin. Edit this file. |
| `history.json` | Earlier releases of Amble's own plugins, shown on each plugin's Updates tab. `release-pins.mjs --write` adds to it. |
| `sources.json` | Source repository, icon path and listing media URLs, featured flag and the exact published release pin for each plugin. |
| `assets/amble/<id>/*.png` | Listing screenshots for each plugin, served from this repository. They are real captures of the plugin interface with synthetic demo data. |
| `overviews/<owner>/<slug>.md` | Published overview for a plugin, used instead of the generated text when present. Amble's own plugins keep their page overviews under `overviews/amble/`. |
| `categories.json` | Gallery categories. |
| `community/<owner>/<slug>.json` | Reviewed community records, each with an optional `<slug>.md` overview. |
| `submissions/<issue>.json` | A submission waiting for review. Never published. |
| `downloads.json` | Package download totals per plugin, published as the listing's `installs` count. Refresh with `scripts/downloads.mjs`. |
| `index.json` | Generated directory document: every listable plugin, in the plugin registry protocol v1 format. |
| `plugins/<owner>/<slug>.json` | Generated detail document for one plugin, with its overview. |
| `scripts/build.mjs` | Regenerates `index.json` and `plugins/` from the files above. |
| `scripts/add.mjs`, `submit.mjs`, `validate.mjs`, `bump.mjs`, `downloads.mjs` | Review pin, issue intake, record checks, npm update proposals and download count refresh. |

Run `node scripts/build.mjs` after you change `addons.json`, `sources.json`, `categories.json`,
`overviews/` or `downloads.json`, and `node scripts/build.mjs --check` to confirm the generated
files are current. Run `node scripts/downloads.mjs` to refresh `downloads.json` from the plugins'
GitHub releases; the Downloads workflow does this daily and opens a pull request when counts
change.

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

Community entries use the protocol's `npm` and `git` artifact kinds.

For Amble's own plugins, each `sources.json` entry names the `icon` file in the plugin's repository
and the `media` URLs. The build pins the icon to the release commit. A `media` entry may be a path
relative to the plugin repository, which is pinned to the release commit, or an HTTPS URL such as
the listing screenshots in `assets/amble/<id>/`. The gallery shows the plugin's icon and these
screenshots as its demo images. A plugin with an `overviews/<owner>/<slug>.md` file publishes that
Markdown as the overview on its page; a plugin without one gets an overview generated from
`addons.json`.

Amble's own entries are listed when they are MIT, Apache-2.0, BSD or ISC and have a published release
tag; one whose status is `held` is left out. Amble's gallery shows community plugins that are MIT,
Apache-2.0 or declare no licence.

## Changes and reviews

The Amble team maintains this registry. See [CONTRIBUTING.md](CONTRIBUTING.md).
Report a security problem privately as described in [SECURITY.md](SECURITY.md). The registry base is
`https://raw.githubusercontent.com/AmbleCode/amble-plugins/main`.

## Licence

The list and scripts are released under the [MIT License](LICENSE); adapted files are credited in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Each plugin has its own licence.
