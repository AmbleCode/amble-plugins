Amble Design turns a brief into an editable HTML design inside an Amble workspace panel. You and your workspace agents work on the same design artifacts, and panel edits and agent edits share one undo history. Designs are self-contained HTML documents with inline styles.

Start from a blank page, a starter, a bundled template or a design system, or ask an agent to create a design. The panel offers Preview and Code views, canvas element editing for text, styles, attributes and removal, comments, tweaks, variants, line diffs, restored revisions and a presenter for decks with speaker notes. The bundled read-only reference library includes 152 design systems, craft rulebooks, templates, skills, scaffolds and device frames. Requests and comments go back to Amble through Send to chat, which adds the text to the workspace composer without sending it.

## Setup and settings

Amble 0.1.9 or later below 0.3.0 is required, including the specific 0.2.0-test prerelease where offered, with foundation 0.11.2 to 0.11.x. The plugin needs Owner access to the selected computer and the Plugins execution switch on the host. Agent tools require a host that advertises Amble extension tools. The studio runs in the Amble desktop app and browser clients; phone clients show an availability state while agent tools on the host still work.

Open Design from the sidebar or Command Center to reach the full-screen studio, or open the workspace panel beside a conversation. The workspace picker chooses which workspace owns the designs. The Design tool button opens source editing, element editing, viewports, history, variants, design systems, accessibility checks, decks and exports. The composer attachment menu also offers Design, and agents discover the design tools for the workspace without per-agent setup.

## Data access and limits

Designs, supporting files, comments, workspace DESIGN.md content and revisions are stored under the plugin's data directory on the computer running Amble, scoped by project and workspace. They are not written into project files and are kept when the plugin is disabled or removed. Limits are 120 artifacts per workspace, 2 MiB per document, 40 retained revisions per artifact, 30 shared history steps and 200 comments of 2,000 characters per design. The workspace DESIGN.md is capped at 200,000 characters.

The live preview runs in a sandboxed frame that cannot read Amble, its storage or your session. A design may load remote images, fonts and scripts. The plugin makes no network request of its own. Optional PNG, PDF and PowerPoint exports are offered when the host has a Chromium-family browser and render the saved design in an isolated local browser with no network access, so remote images, styles and fonts do not appear in those files. Export output is bounded, and kept copies are capped at the newest 20 and two days. Agents use the same validated artifact and revision API as the panel, and every mutation checks the expected revision.

## Agent tools

Agents discover these operations through Amble's extension tools and call them against the selected workspace. Mutations take the revision returned by the matching read call.

- `list_design_artifacts` — read the workspace's designs, snapshot revision, metadata and undo/redo availability.
- `read_design_artifact` — read one design's stored HTML and metadata.
- `create_design_artifact` — create a self-contained HTML design from a brief; call `get_design_guide` first.
- `update_design_artifact` — replace one design's HTML with a complete new document.
- `rename_design_artifact` — change a design's display title.
- `delete_design_artifact` — remove a design from the workspace; undo can restore it while its state is retained.
- `undo_design_edit` / `redo_design_edit` — step backward or forward through the history shared with the panel.
- `import_design_markup` — import `<artifact>` blocks or one HTML document from another design tool.
- `get_design_guide` — read authoring rules, formats, checks and the shared revision workflow.
- `check_design` — run static HTML checks and a no-network headless browser render returning findings, visible text and a screenshot path for self-review.
- `check_design_accessibility` — statically check alt text, control names, language and title, heading order, duplicate ids, zoom-blocking viewports and resolvable contrast.
- `decompose_to_ui_kit` — break a design into a UI kit (entry page, components, tokens, manifest and README) when a coding handoff is requested.
- `verify_ui_kit_parity` — compare a UI kit with its source design by structure, visible text and token values.
- `verify_ui_kit_visual_parity` — render the design and UI kit, then score answers to twelve visual comparison questions.
- `list_design_systems` — list built-in and personal design systems with ids, status and problems.
- `read_design_system` — read one system's `DESIGN.md` and `App.jsx` sample with its fingerprint.
- `create_design_system` — create a personal design system starter to refine.
- `fork_design_system` — copy a built-in, preset or personal system into an editable personal copy.
- `write_design_system_file` — replace a personal system's `DESIGN.md` or `App.jsx`, checked against its fingerprint.
- `validate_design_system` — validate `DESIGN.md` and, when Chrome or Edge is available, render the sample page.
- `update_design_system` — rename or describe a personal design system.
- `import_design_system` — import a system from a design's `DESIGN.md` or from pasted `DESIGN.md` text and assets.
- `apply_design_system` — copy a ready system's `DESIGN.md` and assets into a design's files without overwriting existing files.
- `patch_design_elements` — change an element's text, inline styles, attributes or remove it by CSS path as one revision.
- `list_design_files` — list the supporting files kept with one design.
- `read_design_file` — read one supporting file as text or base64 binary.
- `write_design_file` — create or replace one supporting file beside a design.
- `delete_design_file` — remove one supporting file other than `index.html`.
- `list_design_presets` — list bundled design systems, skills, templates, rulebooks and scaffolds with filtering and paging.
- `get_design_preset` — read one bundled preset or a named file inside it.
- `get_design_preview` — read a design's preview source: its own page or a development server address.
- `set_design_preview` — point a design's preview at a local development server or back at its page.
- `save_design_to_project` — write a design and its supporting files into a project folder as ordinary files.
- `load_design_from_project` — load a saved design folder back into the store as a new revision.
- `link_project_design_system` — read the project's style and theme files and keep them as the workspace's design system.
- `unlink_project_design_system` — forget the project-derived design system without changing project files.
- `record_research_source` — save a page URL and the exact excerpt read as a research source.
- `record_research_evidence` — save a fact, calculation, forecast or inference with source or formula references.
- `link_research_slide` — link saved evidence to a deck slide section or chart.
- `export_research_sources` — write `sources.md` beside a deck from saved evidence in current slide order.
- `read_research_records` — read saved research sources and evidence in pages.
- `add_design_comment` — add a review comment to a design or an element.
- `list_design_comments` — list comments with text, status, target selector and revision.
- `resolve_design_comment` — resolve or reopen a comment with an optional note.
- `read_design_tweaks` — read the editable values declared in a design's `EDITMODE` block.
- `list_design_revisions` — list a design's stored revisions, newest first.
- `read_design_revision` — read the stored HTML of one earlier revision.
- `restore_design_revision` — make an earlier revision's content the newest revision without deleting history.
- `duplicate_design_artifact` — copy a design's current HTML into a new artifact.
- `reorder_design_artifacts` — set the order of design artifacts in the gallery.
- `get_design_slide_notes` — read slides and speaker notes of a deck design.
- `set_design_slide_notes` — set speaker notes for one slide, or clear them.
- `get_workspace_design_system` — read the workspace's shared `DESIGN.md` with its revision and validation summary.
- `set_workspace_design_system` — store the workspace `DESIGN.md`, with validation and revision checks.
- `validate_design_md` — validate `DESIGN.md` text or the stored workspace file and return findings.
- `extract_design_tokens` — extract colours, type, spacing, radii and shadows from pasted CSS, Tailwind or DTCG token text.
- `read_design_memory` — read workspace and user design memory and the project-linked design system.
- `write_design_memory` — replace workspace or user design memory with new Markdown.
- `ask_design_question` — show a questionnaire (text options, SVG options, slider, files or free text) in the Design screen.
- `read_design_answers` — read or briefly wait for answers to a design question.
- `export_design_tokens` — export a design's or pasted tokens as CSS custom properties, a Tailwind theme block or DTCG JSON.
- `create_design_variant` — branch a design into a variant linked to its original.
- `adopt_design_variant` — make a variant's HTML a new revision of its original design.

## Credits

Built from the MIT-licensed [Open CoDesign](https://github.com/OpenCoworkAI/open-codesign) and the Apache-2.0 [OpenDesign](https://github.com/nexu-io/open-design). Amble adapts Open CoDesign's artifact parser, design guidance and interface geometry, and bundles OpenDesign's design systems, craft rulebooks, templates and skills, with additional material from [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md), [bergside/awesome-design-skills](https://github.com/bergside/awesome-design-skills), [Tom-Opencart/tom-modern-html-style-rule](https://github.com/Tom-Opencart/tom-modern-html-style-rule) and [Cloudflare Kumo](https://github.com/cloudflare/kumo). Templates also include MIT work from Start Bootstrap and other authors listed in the package's `NOTICE.md`. The panel, artifact store, revision history, agent tools and icon are original Amble code.
