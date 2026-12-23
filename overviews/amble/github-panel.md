GitHub panel turns on the GitHub tab in the workspace Explorer. The tab shows a worktree's edited files, branches, history, compare, blame, conflict versions and the existing Git tools maintenance action, so you can review and finish a change without leaving the conversation.

The plugin is an activation marker. The panel code ships in the Amble client, and installing and enabling the plugin turns the tab on for the selected computer. Closing the tab hides it without disabling the plugin. Without the plugin the Explorer has no GitHub tab.

## Setup and settings

Requires Amble 0.2.0 or later below 1.0.0, or the specific 0.2.0-test prerelease, and a host that supports plugin management and source installation. Plugins must be enabled on the selected computer. Install, enable and trust review use Settings > Plugins. You can also choose Install GitHub plugin from the panel's recovery state, which uses the same directory installation and trust checks.

## Data access and limits

Git and GitHub operations keep their existing owners and approvals; this plugin adds no separate access, credential, data or permission of its own. The plugin package stores no records and reads no project files; the GitHub panel uses Amble's existing Git, GitHub and permission owners. Existing behaviour is unchanged. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

This plugin exposes no agent tool calls of its own. The GitHub panel and its Git tools use Amble's existing host tools and approvals.

## Credits

Built by Amble. The icon is derived from the [Lucide](https://github.com/lucide-icons/lucide) icon set (ISC licence).
