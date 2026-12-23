Amble Craft Anything wraps Craft Anything's real inspection tools for websites, apps and games and offers them to the agents you already connected in Amble. Pick a connected agent, a kind, a target and a request; the panel creates an agent in the current workspace with a Study, Build, Check and Ready prompt. The agent you pick is the builder. Craft Anything's own builder and desktop app are not used, and questions and approvals stay in that agent's conversation under its provider's permission flow.

The add-on downloads the pinned Craft Anything release for this computer only when you press Install, checks its SHA-256, and unpacks it into the plugin's data folder. A `craft-anything-cli` already on PATH is used when nothing is installed. Enabled agents are offered a `craft_anything` MCP server pointed at the workspace's `craft-anything.cany` project, and it attaches only to agents started from the panel unless Offer to every agent is turned on.

## Setup and settings

Requires foundation 0.11.2 or later and a host that advertises Amble extension tools, with Owner access to the selected host. Open Craft Anything from its workspace panel or Command Center and press Install to fetch the runtime; nothing is downloaded before that. Enable it on the selected computer. Clean room is the default and is passed explicitly, so a desktop setting cannot widen it. Deep mode is a setting in the panel. Tools that run code or change a device stay off until Allow tools to run code is turned on.

## Data access and limits

The pinned Craft Anything release is unpacked into the plugin's host data directory. The `.cany` project lives in the workspace. The MCP server is offered only to enabled agents, with clean room and the workspace project path passed on each connection. Clean room limits which tools Craft Anything offers; it is not an operating-system sandbox, and the connected agent still acts with its own permissions. Use it only on software you own or may examine. The add-on contains no Craft Anything code and makes no network request beyond the pinned release download you explicitly start. Craft Anything's tools run on the selected computer through the connected agent and its permissions. Plugins run trusted, unsandboxed code with the host user's access.

## Agent tools

With Amble extension tools available to agents, the add-on exposes three operations against the workspace's shared project:

- `get_craft_anything_project` — read the shared project record: session status, evidence, open unknowns and saved investigation memory.
- `open_craft_anything_target` — open a web address as a visitor in Clean room, or with `mode: "deep"` (only for software the person owns or may examine) open a local file, folder or installed app.
- `run_craft_anything_tool` — run one inspection engine tool with JSON `params` against the shared project; the default mode follows the project, and Deep mode is explicit.

The add-on's `craft_anything` MCP bridge gives enabled agents the pinned CLI's inspection tools on the same project; it attaches only to agents started from the panel unless Offer to every agent is turned on. Permissions stay in the agent's Amble chat.

## Credits

Wraps [Craft Anything](https://github.com/storytold/craft-anything) by the ArtCraft Team and contributors, licensed MIT OR Apache-2.0. The add-on contains no Craft Anything code; it downloads the pinned upstream release on request. The ArtCraft name and logos are trademarks of the ArtCraft Team.
