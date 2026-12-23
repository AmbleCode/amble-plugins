VSCodium turns on the workspace's VSCodium surface: the VSCodium tab in the workspace launcher and the existing file routing to the IDE. It does not install VSCodium itself. When the desktop IDE is missing, the panel explains that and does not pretend to open it.

The plugin is an activation marker. The panel, webview host, file routing and desktop bridge ship in the Amble client, and enabling the plugin turns the surface on for the selected computer. An installed VSCodium desktop IDE still shows the surface without this plugin through the existing detection; the plugin is additive.

## Setup and settings

Requires Amble 0.2.0 or later below 1.0.0, or the specific 0.2.0-test prerelease, and a host that supports plugin management and source installation. Plugins must be enabled on the selected computer. Install, enable and trust review use Settings > Plugins. The VSCodium desktop IDE must be installed on that computer before the panel can open it.

## Data access and limits

The IDE runs on the selected computer through the existing desktop bridge. This plugin adds no separate access, credential, data or permission. It stores no records, and the plugin itself makes no network requests. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

This plugin exposes no agent tool calls of its own. The VSCodium surface runs through Amble's existing desktop bridge.

## Credits

Built for [VSCodium](https://github.com/VSCodium/vscodium) (MIT, Copyright (c) 2018-present The VSCodium contributors). The icon is VSCodium's official mark; the plugin adds the activation surface only and bundles no IDE code.
