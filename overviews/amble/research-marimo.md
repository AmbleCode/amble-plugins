marimo Notebooks adds Notebooks to a workspace and Open marimo notebooks to its Command Center. It finds existing marimo `.py` notebooks in a workspace, starts one trusted notebook server per workspace on the computer running Amble, reports when the server is ready, and stops it only after you confirm. Findings are searchable by notebook name and workspace-relative path without executing Python.

The marimo editor handles editing, widgets, plots, saving and kernel work itself. It opens in Amble's desktop workspace browser on the computer running marimo after you acknowledge that the selected computer is this desktop. Paired Owner clients, including phones, can discover notebooks and use start, status and stop controls, but they cannot open the editor: a remote computer's localhost is not the viewing device's loopback.

## Setup and settings

Requires foundation 0.11.2 or later below 1.0.0, the public workspace-files API and Owner access. Install Python and marimo yourself on the selected computer; the plugin bundles neither, does not change PATH and does not install packages. Use a compatible marimo that supports `edit`, `--headless`, `--host`, `--port`, `--token`, `--token-password-file -`, `--no-sandbox` and `--skip-update-check`. Open Notebooks from a workspace panel or Command Center, choose an optional workspace-relative folder, find notebooks, select one and choose Start selected notebook. Stop a notebook through the confirmation prompt; changing the discovery folder does not stop the active notebook.

## Data access and limits

Notebook discovery and bounded reads go through the existing workspace file gateway. Discovery returns at most 100 notebook names, reads at most 250 candidates, limits folders to 100 and depth to five, caps each notebook read at 256 KiB and stops after eight seconds. The plugin retains at most 20 owned workspace sessions. It never rewrites notebook source or imports notebook files to discover them.

Starting a notebook executes trusted Python on the selected computer with that account's access. The server binds loopback with a random token supplied through stdin, isolates module resolution with `-I`, and passes only basic executable, OS, home, locale and temporary directory values, excluding provider credentials and Python injection variables. The temporary editor URL is returned only on explicit Open and should not be shared. Closing the panel preserves its owned notebook process; archiving the workspace, disabling or reloading the plugin and normal teardown clean it up. External marimo processes are never discovered or killed. The editor has no paired-device transport and provides no Share or public bind action. Its behaviour depends on the marimo version you install.

## Agent tools

This plugin exposes no agent tool calls. Notebook discovery, start, open and stop are panel controls only.

## Credits

Opens the [marimo](https://github.com/marimo-team/marimo) editor by the marimo team (Apache-2.0), which you install separately; no marimo or Python code is bundled. The integration inherits foundation material from [Paseo](https://github.com/getpaseo/paseo) under Apache-2.0, Copyright (c) 2025-present Mohamed Boudra; the Amble integration code is licensed under Apache-2.0.
