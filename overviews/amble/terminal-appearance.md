Terminal Appearance customizes the font, size and colours of Amble's terminal workspace. Font controls accept custom font stacks and fractional sizes from 9 to 22, and can follow the code font and size. Colour controls cover all 16 ANSI colours, foreground, background, cursor and selection. A live preview shows the result, edits stay as drafts until you choose Save terminal appearance, and Reset terminal appearance clears only the saved overrides.

The extension can also import supported appearance fields from a Ghostty configuration. Paste the text or choose a file, review the supported values, then apply them. Unsupported settings are reported without showing their values. No Ghostty installation or account is needed.

## Setup and settings

Requires Amble 0.1.8-test or later below 0.3.0, including the specific 0.2.0-test prerelease, with the `terminal-appearance-v1` bridge on both the computer and the viewing client, and foundation 0.11.2 to 0.11.x. Earlier builds with the same test version may lack this capability. The extension runs in the Amble desktop and web clients; native store clients do not execute downloaded extensions. Open Terminal Appearance from the extension's Settings action or Command Center. The terminal workspace and its processes remain built into Amble.

## Data access and limits

This plugin contains only a client entry. It starts no server process, terminal, listener or filesystem search, and makes no network requests. Its settings apply to the device showing the page, even when the plugin is installed on another computer. Reading a Ghostty configuration happens only from text you paste or a file you select, bounded to 64 KiB; unsupported settings are reported without their values. Disabling or removing the extension preserves the saved appearance values and running terminals. Default terminal rendering continues to follow the theme and code font when no overrides are saved. Plugins run trusted, unsandboxed code with the host user's access.

## Agent tools

This plugin exposes no agent tool calls. It is a client-only appearance panel for the device showing it.

## Credits

Includes material adapted from [SilentHacks/paseo-plus](https://github.com/SilentHacks/paseo-plus) by Silent Hacks under Apache-2.0: the Ghostty import and appearance preview. Amble added bounded, reviewed imports, strict colour and font validation, device-local persistence, searchable font selectors and cross-platform rendering.
