Amble Canvas is a vector design editor in a workspace panel. You edit design files by hand and the workspace's Amble agents work on the same designs.

It is built on the open-source [OpenPencil](https://github.com/open-pencil/open-pencil) editor (MIT). It is unofficial and not affiliated with or endorsed by the OpenPencil project.

## What you can do

- Open and save design files in the workspace.
- Work with layers, pages, components, variables and styles.
- Read the code for a selection, and build slides and boards.

## Setup and settings

Requires Amble 0.2.10 or later. Install and enable it in Settings > Plugins, then open Canvas from the Command Center.

## Data access and limits

The panel runs on the computer that hosts Amble; phones and remote hosts are not supported. Its AI chat works only with your own key. Collaboration, the OpenPencil Cloud account and the desktop app have not been tested. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

- `canvas.status` reports the panel and open document.
- `canvas.tools` lists the design tools.
- `canvas.call` runs one of them, with or without the panel.
- `canvas.cli` runs the OpenPencil command line.

## Credits

OpenPencil v0.19.0, MIT, Copyright (c) 2026 Danila Poyarkov and OpenPencil contributors. Full notices are in the package.
