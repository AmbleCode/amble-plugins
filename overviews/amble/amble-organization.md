Amble Organization gives your Bots a company structure: one CEO, coordinators under it and workers under them. Each role is an existing Bot, with goals and an advisory monthly token budget per role.

Pick an autonomy level. Approve key actions tells Bots to ask you before spending, posting, hiring or using a connected account. Autonomous within budget lets them work until an advisory budget is over.

## Setup and settings

Requires Amble 0.2.0 or later below 1.0.0. Agent tools require a host advertising Amble extension tools and a provider with Amble tools enabled. Open Amble Organization from the Command Center, create an organization and give an existing Bot the CEO role by its Bot id, then add coordinators and workers under it.

## Data access and limits

Roles grant nothing. A Bot keeps its own computer, tools, projects and permissions, and hand-offs still follow the host's limits. The plugin stores one `organizations.json` file on the computer and cannot edit Bots or Bots projects.

Budgets are advisory. Usage comes from each provider's reported usage after a turn, a missing cost shows as unpriced rather than zero, and reaching a limit warns without stopping a Bot. The chart does not show whether a Bot's computer is online. Plugins run as trusted, unsandboxed code with the host user's access.

## Agent tools

The CEO and coordinators get `org_get_chart`, `org_update_goal`, `org_add_goal` and `org_register_role`, limited to their own reporting line. Workers get `org_get_chart` and `org_update_goal`. Tools attach when a chat opens interactively.
