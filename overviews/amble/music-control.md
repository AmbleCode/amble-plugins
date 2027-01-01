Music Control is a multitrack MIDI editor in a workspace panel. You write notes by hand and the workspace's Amble agent edits the same song, with one undo history. It adds no AI chat, model picker or key.

## What you can do

- Edit in a piano roll with velocity, controller, pitch bend, program and lyric lanes, or in the arrange, tempo, event list and vertical views.
- Set time signatures and loops, and transform notes.
- Open and save MIDI files, and export WAV or MP3.
- Record from a MIDI keyboard and load your own `.sf2` SoundFonts. None is bundled.

## Setup and settings

Requires Amble 0.2.8 or later and git on the computer it is installed on. Install and enable it in Settings > Plugins, then open Music Control from the Command Center.

## Data access and limits

The song is stored on that computer. SoundFonts stay in the browser that added them. Real MIDI hardware, Firefox, Safari and the native phone apps have not been tested. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

- `get_music_editor` reads the song.
- `apply_music_edit` changes tempo, tracks, notes and other events.
- `export_music_midi` returns the song as a MIDI file.
- `undo_music_edit` and `redo_music_edit` move through the shared history.

## Credits

Built by Amble, with parts copied or adapted from [Signal](https://github.com/ryohey/signal) (MIT). MP3 export uses [lamejs](https://github.com/zhuker/lamejs), a port of the LAME encoder (LGPL-3.0). Its source is in the package and can be replaced; see `NOTICE.md`.
