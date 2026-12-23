Video editor edits imported footage in an Amble workspace panel while your existing workspace agent edits the same project. Panel edits and agent edits use one project, one canonical document and one undo history, so Undo and Redo work in both directions. It adds no AI chat, model picker, provider key or account; your connected agent supplies the AI through the editor's tools.

In the Amble desktop app the editor is the full version. It imports video, audio and images into a media bin, records the screen, camera or microphone, arranges clips on a multitrack timeline, and edits transforms, crop, filters, colour, masks, chroma key, blend modes, keyframes, transitions, speed, reverse, audio chains and master loudness. It adds text, captions, shapes, SVG and titles, finds beats and adds markers, runs local auto-captions, removes silences, manages several projects per workspace, applies templates, packs and unpacks projects as ZIP files, and exports with presets and a range. The models the desktop editor uses ship in the download, and the desktop app asks before recording the camera, microphone or screen.

A browser or an older desktop app gets the previous editor instead: import video, audio and images, arrange clips on a multitrack timeline, trim, split, reorder, add titles and export WebM or a browser-supported MP4. Its optional local auto-captions download the 43 MB Whisper tiny English model from huggingface.co at a pinned revision only after you press Download model and consent.

## Setup and settings

Requires foundation 0.11.2 or later and Amble 0.1.9 or later below 0.3.0, or the specific 0.2.0-test prerelease. Owner access to the selected host is required to install, enable and use it. Agent tools require a host that advertises Amble extension tools, and the editor's tools are available while the panel is open. Editing and export need the Amble desktop app or a browser client; native phone clients show an availability state and keep the project in the host store.

Open Video editor from the workspace panel or Open video editor in Command Center. Imported originals stay in the plugin's data directory and can be relinked when missing. Removing or disabling the plugin removes its agent tools and keeps project files.

## Data access and limits

Imported media, project records, history and completed exports live under the plugin's host data directory, scoped by project and workspace. Workspace imports go through the existing file gateway. No arbitrary filesystem path is accepted from an agent. Export renders in the viewing desktop app or browser and uploads the finished file back to the host store. The desktop editor makes no network request; the previous editor's optional auto-caption model download is the only network fetch and starts only after explicit consent. Projects made with the previous editor are brought over when opened, and anything that cannot be converted is listed while the original stays unchanged.

Local import is limited to 512 MiB per file, 100 assets and 2 GiB total project media. Projects hold at most 12 tracks, 500 clips, 500 markers and 2,000 captions, and history keeps 50 steps. Exports are capped at 4K pixels and 1 GiB. Audio mixing, the master limiter and loudness normalization run in the offline export where available; the real-time recorder fallback skips normalization and some audio processing and says so in the export notice. Feature coverage varies between the desktop editor, the previous browser editor and individual browsers; the capability query reports what the current editor supports.

## Agent tools

Agents with access to Amble extension tools can call these operations for the selected workspace. Some editor and export operations need the Video editor panel open on the viewing computer.

- `get_video_editor` — read the shared project revision, assets, tracks, clips, undo/redo availability and export jobs.
- `apply_video_edit` — apply one timeline edit against the current revision; call `get_video_capabilities` for an operation's schema.
- `undo_video_edit` / `redo_video_edit` — undo or redo one edit in the history shared with the panel.
- `find_video_editor_tools` — search the open editor's tools; narrow queries return full input schemas.
- `run_video_editor_tool` — run a tool found with `find_video_editor_tools` in the open editor; edits appear in the panel and join the shared history.
- `get_video_editor_result` — read the result of an editor tool that was still running.
- `start_video_export` — queue a render of the current revision with an optional preset, size, frame rate, bitrates and range.
- `get_video_export` — read an export job's status and outcome.
- `cancel_video_export` — cancel a queued or rendering export while retaining completed output.
- `import_workspace_media` — copy a workspace video, audio or image file into the shared media bin.
- `list_video_projects` — list video projects in the workspace, most recently opened first.
- `create_video_project` — create a project, optionally from a template; it becomes active unless disabled.
- `open_video_project` — make a project active and show it in the panel.
- `rename_video_project` — change a project's title as an undoable edit.
- `list_video_templates` — list starter templates and their canvas sizes.
- `apply_template` — add a template's title cards at a start time as one undoable step.
- `get_video_history` — list the labelled edit history (up to 50 steps) and the current position.
- `jump_video_history` — undo or redo several edits at once, atomically.
- `export_video_subtitles` — read captions as SubRip (`srt`) or WebVTT (`vtt`) text.
- `list_video_looks` — list named looks with filter and colour values for `apply_clip_look`.
- `get_video_capabilities` — read project limits, enumerations, operation schemas, implemented features and per-feature notes.
- `get_video_clip` — read one clip with its track, source asset, stored settings and resolved visual values.
- `list_video_clips` — list clips as compact rows with optional track, kind and time-range filters.
- `get_caption_status` — read whether the optional local auto-caption model is downloaded and the host can run it.

## Credits

Built from the MIT-licensed [OpenReel](https://github.com/Augani/openreel-video) editor by Augustus Otu and Contributors. The desktop editor is built from OpenReel 2.0.2 with Amble's bridge, and the previous browser editor adapts OpenReel's interface structure and styling. The engine, project model, history and agent tools are original Amble code. Local auto-captions use [Transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0), [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) and the [Whisper tiny English model](https://github.com/openai/whisper) (Apache-2.0, converted by Xenova). Full third-party notices are in the package's `NOTICE.md`.
