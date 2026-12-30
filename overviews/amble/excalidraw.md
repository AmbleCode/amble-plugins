Whiteboard puts the Excalidraw drawing surface in a workspace panel. You draw by hand and the workspace's Amble agent draws on the same board, with one stored board and one undo history. It adds no AI chat, model picker or key.

## Setup and settings

Requires Amble 0.2.8 or later and git on the computer it is installed on. Install and enable it in Settings > Plugins, then open Whiteboard from the Command Center.

## Data access and limits

One board per workspace is stored on that computer. The drawing surface runs in a sandboxed frame with its fonts built in, so it works offline. Images on a board are limited to 8 MB, and collaboration, libraries and Mermaid import are not connected. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

- `get_whiteboard` reads the board.
- `apply_whiteboard_edit` adds, connects, changes and removes elements, or replaces the scene.
- `undo_whiteboard_edit` and `redo_whiteboard_edit` move through the shared history.

## Credits

Built by Amble on [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT). The plugin's THIRD_PARTY_NOTICES.md lists every bundled package and font.
