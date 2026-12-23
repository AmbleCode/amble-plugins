Amble Craft Anything brings Craft Anything's study, rebuild and inspection flow into a native Amble panel driven by the Amble agent you already connected. Open it from its workspace panel or Command Center, pick your agent and what to work on, and follow the project through Study, Build, Check and Ready. Questions and approval cards appear in the project page (Allow once, Always for this project, or Don't allow), while every permission request from the Amble agent stays in that agent chat. The panel replaces Craft Anything's own builder, chat and AI settings with Amble's agents and providers.

The add-on installs Craft Anything's pinned panel program and command-line tool on the computer you choose only when you press Download and install, after checking the release archive's SHA-256. Projects live under `craft-anything/` in the workspace. A `craft-anything.cany` project holds shared study evidence and unknowns; the panel RPCs use the installed tools with fixed read-only views, and `craft-anything-cli` sits beside the panel program for builds.

## Setup and settings

Requires foundation 0.11.2 or later and a host that advertises Amble extension tools, with Owner access to the selected host. Open Craft Anything from its workspace panel or Command Center and press Download and install to fetch the runtime; nothing is downloaded before that. Choose a ready Amble agent that takes MCP tools under Agent. Clean room is the default for Make and inspection; Deep mode is explicit and only for software you own or may examine. The Settings screen covers General, Safety (Auto mode, questions, runtime study), Engines (Ghidra and game engines), Builds (tuning, limits, generated art), Plugins (external MCP tools) and About. Tools that run code or change a device stay off until you allow them.

## Data access and limits

The pinned panel program and command-line tool are unpacked into the plugin's host data directory. Build projects and their files live in the workspace under `craft-anything/`, or in a workspace folder you choose with Work on my project; saved game files, exported pictures, reference pictures and previews stay inside the workspace. Clean room never reads inside a target; Deep mode does, and Game files requires Deep mode plus a confirmation once per game folder. Previews are served only on loopback, and Play, pinned programs, engine installs and plugin refreshes run only after an explicit button or confirmation. This add-on embeds Craft Anything's source under MIT OR Apache-2.0 and includes its licence and notice files; it makes no network request except the pinned release download and explicit engine or plugin actions you start. Plugins run trusted, unsandboxed code with the host user's access, and the connected Amble agent still acts under its own permissions and provider.

## Agent tools

With Amble extension tools available to agents, the add-on exposes three operations against the workspace's shared project:

- `get_craft_anything_project` — read the shared project record: session status, evidence, open unknowns and saved investigation memory.
- `open_craft_anything_target` — open a web address as a visitor in Clean room, or with `mode: "deep"` (only for software the person owns or may examine) open a local file, folder or installed app.
- `run_craft_anything_tool` — run one inspection engine tool with JSON `params` against the shared project; the default mode follows the project, and Deep mode is explicit.

The add-on's `craft_anything` MCP bridge gives enabled agents the pinned CLI's inspection tools on the same project; it attaches only to agents started from the panel unless Offer to every agent is turned on. Permissions stay in the agent's Amble chat.

## Credits

Embeds [Craft Anything](https://github.com/storytold/craft-anything) by the ArtCraft Team and contributors, licensed MIT OR Apache-2.0 (pinned at `aa1e775e20ccd618ba176ff62dddbe74534615c4`), with its own AI settings and first-run AI setup removed. The ArtCraft name and logos are trademarks of the ArtCraft Team and are not shown in Amble.
