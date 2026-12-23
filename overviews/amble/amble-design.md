Amble Design turns a brief into an editable HTML design inside an Amble workspace panel. You and your workspace agents work on the same design artifacts, and panel edits and agent edits share one undo history. Designs are self-contained HTML documents with inline styles.

Start from a blank page, a starter, a bundled template or a design system, or ask an agent to create a design. The panel offers Preview and Code views, canvas element editing for text, styles, attributes and removal, comments, tweaks, variants, line diffs, restored revisions and a presenter for decks with speaker notes. The bundled read-only reference library includes 152 design systems, craft rulebooks, templates, skills, scaffolds and device frames. Requests and comments go back to Amble through Send to chat, which adds the text to the workspace composer without sending it.

## Setup and settings

Amble 0.1.9 or later below 0.3.0 is required, including the specific 0.2.0-test prerelease where offered, with foundation 0.11.2 to 0.11.x. The plugin needs Owner access to the selected computer and the Plugins execution switch on the host. Agent tools require a host that advertises Amble extension tools. The studio runs in the Amble desktop app and browser clients; phone clients show an availability state while agent tools on the host still work.

Open Design from the sidebar or Command Center to reach the full-screen studio, or open the workspace panel beside a conversation. The workspace picker chooses which workspace owns the designs. The Design tool button opens source editing, element editing, viewports, history, variants, design systems, accessibility checks, decks and exports. The composer attachment menu also offers Design, and agents discover the design tools for the workspace without per-agent setup.

## Data access and limits

Designs, supporting files, comments, workspace DESIGN.md content and revisions are stored under the plugin's data directory on the computer running Amble, scoped by project and workspace. They are not written into project files and are kept when the plugin is disabled or removed. Limits are 120 artifacts per workspace, 2 MiB per document, 40 retained revisions per artifact, 30 shared history steps and 200 comments of 2,000 characters per design. The workspace DESIGN.md is capped at 200,000 characters.

The live preview runs in a sandboxed frame that cannot read Amble, its storage or your session. A design may load remote images, fonts and scripts. The plugin makes no network request of its own. Optional PNG, PDF and PowerPoint exports are offered when the host has a Chromium-family browser and render the saved design in an isolated local browser with no network access, so remote images, styles and fonts do not appear in those files. Export output is bounded, and kept copies are capped at the newest 20 and two days. Agents use the same validated artifact and revision API as the panel, and every mutation checks the expected revision.
