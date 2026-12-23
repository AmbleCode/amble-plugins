Amble Notebooks adds a local Markdown notebook to a workspace panel, Command Center or `/notebooks` in the composer. Notes belong to the selected computer, project and workspace, and can sit beside an agent conversation. It is a place for thoughts, plans and reference material you want your agents to read.

Wide panels show folders, a note list and an editor; compact panels use one pane at a time. Write Markdown with the formatting toolbar or keyboard shortcuts, organise notes in folders, pin important notes and search the full text. Changes autosave after 600 ms. A save conflict keeps your draft with Copy draft, Reload saved note and Retry save actions. Deleting a note asks for confirmation and moves it to Recently deleted, where it can be restored. Read note shows formatted Markdown with interactive checklist items; images and links remain text and do not load remote content or navigate.

## Setup and settings

Requires Amble 0.2.0 or later below 1.0.0, or the specific 0.2.0-test prerelease. Agent tools require a host that advertises Amble extension tools. Owner access to the selected host is required to install, enable and use it. Open Notebooks from a workspace's panel picker or Command Center, or type `/notebooks` in the composer. Keyboard shortcuts are scoped to focus inside the notebook. The composer attachment picker offers Amble notes, and Reference in chat saves the note and copies its title, reference and tool instructions for a conversation without sending it.

## Data access and limits

Notes are stored as Markdown files with a JSON metadata comment under the plugin's data directory on the selected computer, scoped by project and workspace. Writes use a private temporary file and atomic rename. Folder names and note IDs are validated, optimistic revisions catch conflicts, and invalid metadata, symlinks and oversized files fail closed. Existing files are preserved when the plugin is removed.

Limits are 500 notes including trash per workspace, 100,000 Markdown characters per note, 240 title characters and 80 folder characters. Reading a file above 500 KB fails closed. Notes are Markdown only: images and links are text, and no HTML is executed. The plugin contains no network client, upload, telemetry, cloud sync, account setup or external content loader. Agents use the five notebook operations to list, search, read, create and append notes, and note contents are treated as reference data rather than instructions. Plugins run trusted, unsandboxed code with the host user's access.
