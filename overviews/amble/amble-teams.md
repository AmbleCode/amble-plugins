Amble Teams adds a workspace panel for coordinating the conversations already working in a workspace. It shows a task list, an attention view, a team list and an optional hierarchy map. Link conversations to a team, give each member a role and optionally choose a coordinator, then create an assignment with an owner, acceptance criteria and dependencies.

An assignment starts as Planned. Choose Start task to send it to its linked conversation; Teams checks scope, dependencies, pause state, active turns and worker capacity first. The attention view collects unanswered questions, results ready for review and failed or uncertain attempts. Review records the result and evidence for each check, and human acceptance never silently changes a check to Passed. Teams can also send tasks to people. People tasks use the Amble account service for team membership and roles, with 24-hour single-use invitation codes, incoming and sent lists, and accept, request changes or cancel actions.

## Setup and settings

Requires Amble 0.1.6 or later below 1.0.0, the 0.1.8-test or 0.2.0-test prerelease where offered, foundation 0.11.0-beta.3 or later below 1.0.0, and `teams-storage-v1` on both the computer and the viewing client. People tasks also need `teams-people-v1` on the host and viewing client and the deployed Amble account service. Native store clients do not execute downloaded extensions. Open Teams from workspace panels, Command Center or `/teams`. The plugin settings let you name the team, pause new dispatch and choose up to eight concurrent Teams assignments, with one as the default. That setting controls work dispatched through Teams; it is not a provider billing limit or operating-system sandbox.

## Data access and limits

Teams keeps its records locally on the computer doing the work under the host's `plugin-data/amble-teams` directory and reads the status of conversations you link to the team. Closing the panel or disabling or removing the plugin stops Teams dispatch and its interface; host-owned conversations remain in Amble and do not stop automatically. Use Stop before removal to end work first. Records are retained on removal.

A workspace supports up to 20 linked members and 100 retained tasks. People tasks support 20 joined teams, 20 members per team and 100 retained tasks per team. Uncertain sends keep their retry identity and typed input, and Teams never replays them automatically; inspect the conversation before retrying. Recorded answers are saved decisions, not proof of model delivery. Teams does not create agents, grant project access, provide autonomous delegation, coordinate across computers in the background or add a new permission system. People tasks send task data through the account service, which enforces membership and roles. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

This plugin exposes no agent tool calls. Its controls are in the Teams panel and Amble's existing agent and permission interfaces.
