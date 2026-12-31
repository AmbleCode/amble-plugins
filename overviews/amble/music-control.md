Music Control is a multitrack MIDI editor in a workspace panel. You write notes by hand and the workspace's Amble agent edits the same song, with one undo history. It adds no AI chat, model picker or key.

## Setup and settings

Requires Amble 0.2.8 or later and git on the computer it is installed on. Install and enable it in Settings > Plugins, then open Music Control from the Command Center.

## Data access and limits

The song is stored on that computer. Playback uses a small built-in synth; MIDI devices and `.mid` file import or export are not connected. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

- `get_music_editor` reads the song.
- `apply_music_edit` changes tempo, tracks and notes.
- `undo_music_edit` and `redo_music_edit` move through the shared history.

## Credits

Built by Amble. The panel layout is adapted from [Signal](https://github.com/ryohey/signal) (MIT).
