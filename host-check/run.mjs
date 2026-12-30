// Installs listed plugins on a released Amble host from npm and opens each one in its web app.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve("work");
const out = resolve("out");
const home = join(root, "home");
const project = join(root, "demo-project");
for (const dir of [out, home, project]) mkdirSync(dir, { recursive: true });
const env = {
  ...process.env,
  PASEO_HOME: home, AMBLE_HOME: home, LYRE_HOME: home,
  PASEO_LISTEN: "127.0.0.1:6837", PASEO_RELAY_ENABLED: "0", PASEO_WEB_UI_ENABLED: "1",
  PASEO_DICTATION_ENABLED: "0", PASEO_VOICE_MODE_ENABLED: "0",
};
const cli = resolve("work/node_modules/@amblecode/cli/bin/paseo");
const results = { plugins: {}, errors: [] };
function amble(...args) {
  try {
    return { ok: true, out: execFileSync(process.execPath, [cli, ...args], { env, encoding: "utf8", timeout: 900000, stdio: ["ignore", "pipe", "pipe"] }) };
  } catch (error) {
    return { ok: false, out: `${error.stdout ?? ""}${error.stderr ?? ""}${error.message}`.slice(-3000) };
  }
}
const parse = (text) => JSON.parse(text.slice(text.search(/[[{]/u)));
const save = () => writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2));

const plugins = [
  ["amble-design", "Design"], ["video-editor", "Video"], ["amble-teams", "Teams"],
  ["terminal-appearance", "Terminal"], ["github-panel", null], ["craft-anything", "Craft"],
  ["research-marimo", "marimo"], ["amble-organization", "Organization"],
];

const git = (...args) => execFileSync("git", ["-C", project, "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", ...args]);
git("init", "-q", "-b", "main");
writeFileSync(join(project, "README.md"), "# Northwind Coffee\n");
git("add", "-A");
git("commit", "-q", "-m", "Add readme");
writeFileSync(join(project, "README.md"), "# Northwind Coffee\n\nOpening hours: 7 to 4.\n");

const log = openSync(join(out, "daemon.log"), "a");
const daemon = spawn(process.execPath, [cli, "daemon", "run", "--home", home], { env, stdio: ["ignore", log, log] });
for (let i = 0; i < 120; i += 1) {
  await new Promise((done) => setTimeout(done, 2000));
  if (await fetch("http://127.0.0.1:6837/").then(() => true, () => false)) break;
}
results.version = amble("--version").out.trim();
for (const [id] of plugins) {
  const install = amble("plugin", "install", `amble/${id}`, ...(results.version === "0.2.8" ? [] : ["--yes"]));
  results.plugins[id] = { install };
  save();
}
await new Promise((done) => setTimeout(done, 15000));
results.list = amble("plugin", "ls", "--json").out;
const pins = JSON.parse(readFileSync("sources.json", "utf8"));
const installed = parse(results.list);
results.list = installed.map(({ id, status, enabled, addonVersion, agentToolCount }) => ({ id, status, enabled, addonVersion, agentToolCount }));
results.wrong = plugins.map(([id]) => ({ id, want: pins[id].release.version, got: installed.find((p) => p.id === id) }))
  .filter(({ want, got }) => got?.addonVersion !== want || got?.status !== "running")
  .map(({ id, want, got }) => `${id}: want ${want}, got ${got?.addonVersion} ${got?.status}`);
for (const [id] of plugins) results.plugins[id].logs = amble("plugin", "logs", id).out.slice(-1500);
results.status = amble("daemon", "status", "--home", home, "--json").out;
results.workspace = amble("workspace", "create", "--isolation", "local", "--path", project, "--json");
save();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
page.on("pageerror", (error) => results.errors.push(error.message.slice(0, 300)));
page.on("dialog", (dialog) => dialog.accept());
const shot = (name) => page.screenshot({ path: join(out, `${name}.png`) });
const body = async () => (await page.locator("body").innerText()).replace(/\n+/gu, " | ").slice(0, 1500);
const wait = (ms) => page.waitForTimeout(ms);
try {
  const serverId = /srv_[A-Za-z0-9_-]+/u.exec(results.status)?.[0];
  const workspaceId = /wks_[A-Za-z0-9_-]+/u.exec(results.workspace.out)?.[0];
  const base = "http://127.0.0.1:6837";
  await page.goto(base);
  await wait(8000);
  results.first = await body();
  await shot("00-first");
  const url = `${base}/h/${serverId}/workspace/${workspaceId}`;
  results.url = url;
  await page.goto(url);
  await wait(6000);
  await shot("01-workspace");
  results.allowed = 0;
  for (let i = 0; i < 20; i += 1) {
    const button = page.getByRole("button", { name: "Allow", exact: true }).or(page.getByText("Allow", { exact: true })).first();
    if (!(await button.isVisible().catch(() => false))) break;
    await button.click();
    results.allowed += 1;
    await wait(2500);
  }
  await wait(5000);
  await shot("02-allowed");
  for (const [id, title] of plugins) {
    const entry = results.plugins[id];
    await page.goto(url);
    await wait(4000);
    if (title) {
      await page.keyboard.press("Control+k");
      await page.getByTestId("command-center-input").fill(title);
      await wait(1500);
      entry.commands = (await page.getByTestId("command-center-panel").innerText().catch(() => "")).slice(0, 600);
      if (entry.commands.includes("No matches")) entry.openError = "no command";
      await page.keyboard.press("Enter");
    } else {
      const explorer = page.getByText("Changes", { exact: true }).filter({ visible: true }).first();
      if (!(await explorer.isVisible().catch(() => false))) await page.mouse.click(1423, 18);
      await wait(2000);
      await page.mouse.click(1388, 18);
      await wait(2000);
      entry.menu = await body();
      await page.getByText(/^GitHub/u).filter({ visible: true }).last().click({ timeout: 8000 }).catch((e) => (entry.openError = e.message.slice(0, 200)));
    }
    await wait(5000);
    const allow = page.getByText("Allow on this device").first();
    if (await allow.isVisible().catch(() => false)) {
      entry.consent = true;
      await allow.click();
      await wait(6000);
    }
    entry.text = await body();
    await shot(`plugin-${id}`);
    save();
  }

  // Organization: create a small demo chart, check the core actions and take the listing images.
  await page.goto(url);
  await wait(4000);
  await page.locator('[data-testid$="-dismiss"]').first().click({ timeout: 2000 }).catch(() => {});
  await page.keyboard.press("Control+k");
  await page.getByTestId("command-center-input").fill("Organization");
  await wait(1500);
  await page.keyboard.press("Enter");
  await wait(4000);
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const press = async (label) => { await page.getByRole("button", { name: label, exact: true }).filter({ visible: true }).first().click({ timeout: 10000 }); await wait(1800); };
  await field("Organization name").fill("Northwind Coffee");
  await field("CEO Bot id").fill("bot-avery");
  await press("Create Organization");
  for (const [kind, title, bot] of [["Coordinator", "Operations lead", "bot-casey"], ["Coordinator", "Marketing lead", "bot-riley"]]) {
    await press(kind);
    await field("Role title").fill(title);
    await field("Bot id").fill(bot);
    await press("Add to Organization");
  }
  await press("Add report to Operations lead");
  await press("Worker");
  await field("Role title").fill("Stock keeper");
  await field("Bot id").fill("bot-sam");
  await press("Add to Organization");
  await press("Budget for Operations lead");
  await field("Token limit per month").fill("2000000");
  await press("Save budget");
  for (const [role, goal] of [["Operations lead", "Keep the bean order ahead of weekend demand"], ["Marketing lead", "Draft the spring menu announcement"], ["Stock keeper", "Count the storeroom every Monday"]]) {
    await press(`Set goal for ${role}`);
    await field("Goal").fill(goal);
    await press("Add goal");
  }
  await page.getByRole("button", { name: /^Mark Keep the bean .* as in-progress$/u }).first().click();
  await wait(1800);
  await page.reload();
  await wait(5000);
  if (!(await page.getByText("Northwind Coffee").filter({ visible: true }).first().isVisible().catch(() => false))) {
    await page.keyboard.press("Control+k");
    await page.getByTestId("command-center-input").fill("Organization");
    await wait(1500);
    await page.keyboard.press("Enter");
    await wait(4000);
  }
  results.organization = await body();
  const show = async (text, name) => {
    await page.getByText(text, { exact: true }).filter({ visible: true }).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.mouse.move(1439, 899);
    await wait(1500);
    await shot(name);
  };
  await show("Amble Organization", "org-chart");
  await show("ADVISORY BUDGET FOR CEO", "org-budget");
  await show("GOALS", "org-goals");
  results.organizationSaved = await page.getByText(/of 2,000,000 tokens/u).count() > 0;
  if (!results.organizationSaved) results.errors.push("organization budget was not kept");
} catch (error) {
  results.errors.push(String(error.stack ?? error).slice(0, 1500));
  await shot("error").catch(() => {});
} finally {
  await browser.close();
  daemon.kill();
  save();
}
console.log(JSON.stringify(results, null, 2));
const failed = results.errors.length > 0 || results.wrong?.length !== 0 || Object.values(results.plugins).some((p) => p.openError);
process.exit(failed ? 1 : 0);
