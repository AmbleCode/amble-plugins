// Runs inside an AmbleCode/Amble checkout (suite/run.mjs copies it in and removes it again).
// It installs the candidate package the way a person does, then uses its tools the way an agent
// does: through the MCP server Amble injects into the agent's session.
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import pino from "pino";
import { expect, test, vi } from "vitest";
import { DaemonClient } from "../test-utils/daemon-client.js";
import { createTestAgentClients } from "../test-utils/fake-agent-client.js";
import { createTestPaseoDaemon } from "../test-utils/paseo-daemon.js";
import type { AgentSessionConfig } from "../agent/agent-sdk-types.js";

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set; run suite/run.mjs`);
  return value;
};

interface Release {
  version: string;
  sha256: string;
  bytes: Buffer;
  url: string;
  checksumsUrl: string;
  checksums: string;
}

async function release(id: string, file: string, version: string): Promise<Release> {
  const bytes = await readFile(file);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  // Where this Amble's installer accepts add-on releases from; run.mjs reads it from the installer.
  const base = `https://github.com/${env("SUITE_RELEASES")}/releases/download/${id}-v${version}/`;
  return {
    version,
    sha256,
    bytes,
    url: `${base}${id}-${version}.zip`,
    checksumsUrl: `${base}SHA256SUMS-${id}.txt`,
    checksums: `${sha256}  ${id}-${version}.zip\n`,
  };
}

/** Serves only the candidate's own release addresses; every other request goes out unchanged. */
function serve(releases: Release[], corrupt: Set<string>) {
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    for (const item of releases) {
      let body: Buffer | string | null = null;
      if (url === item.url)
        body = corrupt.has(url) ? Buffer.concat([item.bytes, Buffer.from("x")]) : item.bytes;
      if (url === item.checksumsUrl) body = item.checksums;
      if (body === null) continue;
      const response = new Response(body);
      Object.defineProperty(response, "url", { value: url });
      return response;
    }
    return real(input, init);
  });
}

interface Check {
  id: string;
  status: "pass" | "fail";
  detail?: string;
}

interface ToolResult {
  isError?: boolean;
  content?: Array<{ type: string; text?: string }>;
  structuredContent?: any;
}

interface Action {
  method: string;
  description?: string;
  inputSchema?: { type?: string };
}

const text = (result: ToolResult) => result.content?.map((part) => part.text ?? "").join("") ?? "";

test("the packaged add-on works inside Amble", { timeout: 1_800_000 }, async () => {
  const id = env("SUITE_PLUGIN_ID");
  const out = env("SUITE_HOST_RESULTS");
  const candidate = await release(id, env("SUITE_PACKAGE"), env("SUITE_VERSION"));
  const previous = process.env.SUITE_PREVIOUS
    ? await release(id, process.env.SUITE_PREVIOUS, env("SUITE_PREVIOUS_VERSION"))
    : null;
  const scenarios = await import(pathToFileURL(env("SUITE_SCENARIOS")).href);
  const corrupt = new Set<string>();
  serve([candidate, ...(previous ? [previous] : [])], corrupt);

  const checks: Check[] = [];
  const results: { actions: string[] | null; checks: Check[]; calls: number } = {
    actions: null,
    checks,
    calls: 0,
  };
  const save = () => writeFile(out, JSON.stringify(results, null, 2));
  const record = (check: string, error?: unknown) => {
    checks.push({
      id: check,
      status: error === undefined ? "pass" : "fail",
      ...(error === undefined ? {} : { detail: String(error).slice(0, 800) }),
    });
  };
  const step = async (check: string, run: () => Promise<void>) => {
    try {
      await run();
      record(check);
    } catch (error) {
      record(check, error);
    }
    await save();
  };

  // Written synchronously, so a crash of the host still shows the step it happened in.
  const trace = (line: string) =>
    appendFileSync(`${out}.trace.log`, `${new Date().toISOString()} ${line}\n`);
  const root = await mkdtemp(path.join(tmpdir(), "plugin-suite-"));
  const workspaceDirectory = path.join(root, "workspace");
  await mkdir(workspaceDirectory);
  // The session configuration a real harness would be started with.
  let session: AgentSessionConfig | undefined;
  const host = await createTestPaseoDaemon({
    daemonVersion: env("SUITE_AMBLE_VERSION"),
    foundationVersion: env("SUITE_FOUNDATION_VERSION"),
    pluginsEnabled: true,
    logger: pino(
      { level: "info" },
      pino.destination({ dest: `${out}.daemon.log`, sync: true }),
    ),
    agentClients: createTestAgentClients({
      beforeCreateSession: async (config) => {
        session = config;
      },
    }),
  });
  const client = new DaemonClient({
    url: `ws://127.0.0.1:${host.port}/ws`,
    appVersion: env("SUITE_AMBLE_VERSION"),
  });
  const mcp = new Client({ name: "plugin-suite-scripted-model", version: "1" });
  try {
    await client.connect();
    const install = (item: Release) =>
      client.installPluginAddon({
        id,
        version: item.version,
        url: item.url,
        checksumsUrl: item.checksumsUrl,
        sha256: item.sha256,
      });
    const installed = async () => (await client.listPlugins()).find((plugin) => plugin.id === id);

    if (previous) {
      await step("host:install-previous", async () => {
        await expect(install(previous)).resolves.toMatchObject({ id, status: "running" });
      });
      await step("host:damaged-update-keeps-previous", async () => {
        corrupt.add(candidate.url);
        await expect(install(candidate)).rejects.toThrow();
        corrupt.delete(candidate.url);
        expect(await installed()).toMatchObject({
          status: "running",
          addonVersion: previous.version,
        });
      });
    }
    await step(previous ? "host:update" : "host:install", async () => {
      await expect(install(candidate)).resolves.toMatchObject({ id, status: "running" });
    });
    expect(await installed(), "the candidate did not install").toMatchObject({ status: "running" });

    const workspace = await client.createWorkspace({
      source: { kind: "directory", path: workspaceDirectory },
    });
    if (!workspace.workspace) throw new Error(workspace.error ?? "no workspace");
    const agent = await client.createAgent({
      provider: "codex",
      cwd: workspaceDirectory,
      workspaceId: workspace.workspace.id,
    });
    const server = Object.values(session?.mcpServers ?? {}).find(
      (entry: any) => typeof entry.url === "string" && entry.url.includes("/mcp/agents"),
    ) as { url: string; headers?: Record<string, string> } | undefined;
    await step("host:agent-gets-amble-tools", async () => {
      if (!server) throw new Error(`no Amble MCP server in the session for ${agent.id}`);
    });
    if (!server) return;
    await mcp.connect(
      new StreamableHTTPClientTransport(new URL(server.url), {
        requestInit: { headers: server.headers ?? {} },
      }),
    );
    const offered = new Set((await mcp.listTools()).tools.map((tool) => tool.name));
    // Some tool modes put Amble's tools behind a catalogue (amble_tools / amble_call).
    const tool = async (name: string, args: Record<string, unknown>): Promise<ToolResult> =>
      (offered.has(name)
        ? await mcp.callTool({ name, arguments: args }, undefined, { timeout: 180_000 })
        : await mcp.callTool(
            { name: "amble_call", arguments: { name, arguments: args } },
            undefined,
            { timeout: 180_000 },
          )) as ToolResult;

    let generation = "";
    const actions: Action[] = [];
    await step("host:agent-discovers-tools", async () => {
      for (let offset: number | null = 0; offset !== null; ) {
        const page = await tool("list_extensions", { extensionId: id, offset, limit: 10 });
        if (page.isError) throw new Error(text(page));
        const body = page.structuredContent ?? JSON.parse(text(page));
        // A plugin may offer none; an inventory that expects tools then reports them as gone.
        const entry = body.extensions[0];
        if (!entry) break;
        generation = entry.generation;
        actions.push(...entry.actions);
        offset = body.nextOffset;
      }
      const vague = actions.filter(
        (action) => !action.description?.trim() || action.inputSchema?.type !== "object",
      );
      if (vague.length)
        throw new Error(`no usable schema: ${vague.map((action) => action.method).join(", ")}`);
    });
    results.actions = actions.map((action) => action.method).sort();

    const passed = new Set<string>();
    const failed = new Map<string, string>();
    // Rewritten after each scenario, so results so far survive a later crash.
    const recordTools = () => {
      for (let index = checks.length - 1; index >= 0; index -= 1)
        if (checks[index]!.id.startsWith("agent:")) checks.splice(index, 1);
      for (const action of new Set([...passed, ...failed.keys()]))
        record(`agent:${action}`, failed.get(action));
    };
    for (const scenario of scenarios.default as Array<{
      name: string;
      run: (context: unknown) => Promise<void>;
    }>) {
      const called = new Set<string>();
      const invoke = async (action: string, args: Record<string, unknown>) => {
        results.calls += 1;
        called.add(action);
        trace(`${scenario.name} ${action}`);
        return tool("call_extension", { extensionId: id, action, generation, arguments: args });
      };
      try {
        await scenario.run({
          workspaceDirectory,
          expect,
          call: async (action: string, args: Record<string, unknown> = {}) => {
            const result = await invoke(action, args);
            if (result.isError) throw new Error(`${action}: ${text(result)}`);
            return (result.structuredContent ?? JSON.parse(text(result))).result;
          },
          /** A call that must be refused: bad input, a stale revision and the like. */
          refused: async (action: string, args: Record<string, unknown>) => {
            const result = await invoke(action, args);
            if (!result.isError) throw new Error(`${action}: accepted what it must refuse`);
            return text(result);
          },
        });
        for (const action of called) passed.add(action);
        record(`scenario:${scenario.name}`);
      } catch (error) {
        // Which call in a failed scenario is wrong is not knowable, so none of them counts.
        for (const action of called) failed.set(action, `${scenario.name}: ${String(error)}`);
        record(`scenario:${scenario.name}`, error);
      }
      recordTools();
      await save();
    }
  } finally {
    await save();
    await mcp.close().catch(() => undefined);
    await client.close().catch(() => undefined);
    await host.close();
    vi.unstubAllGlobals();
    await rm(root, { recursive: true, force: true }).catch(() => undefined);
  }
});
