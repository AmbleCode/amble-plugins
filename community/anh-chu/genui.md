Agents and Bots answer with interactive charts, diagrams, maps, plans, tables and forms drawn in the chat. Sliders, toggles and tables update on your device without another model call. Buttons and forms send your choice back as your next message.

By anh-chu, ported from ComicBit's bb-plugin-genui (both Apache-2.0). Made for Paseo; its own screens and commands may use that name.

## Setup

Install it on the computer that runs your agents. New agents and Bots then get the component reference automatically. For a chat that already exists, run `/genui`. `/genui-gallery` shows every component.

## What it can reach

- **Files**: reads data, log and image files in the agent's workspace, its own scratch folder, `/tmp` and any folders you add in the plugin's settings.
- **Git and GitHub**: cards that show changes, commits or a pull request run `git` and `gh` on your computer with your sign-in.
- **Web**: on by default. Your computer searches Wikimedia Commons for photos, Photon for places, loads OpenStreetMap tiles, and fetches any public `https` image address an agent writes, without asking first. An agent or Bot that has read untrusted content could be tricked into putting private text in such an address. Turn off **Web lookups** in the plugin's settings to stop these requests.
- **Automatic follow-ups**: when a card fails to draw, it sends the agent one message asking for a fix, which uses a model turn. It also approves its own `render_ui` tool.

No account, subscription or API key is needed.

## Limits

Sandboxed mini-apps need the desktop or web app; phones show their source.
