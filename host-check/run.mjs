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

const plugins = [["excalidraw", "Whiteboard"], ["music-control", "Music Control"]];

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
const installed = parse(results.list);
results.list = installed.map(({ id, status, enabled, addonVersion, agentToolCount }) => ({ id, status, enabled, addonVersion, agentToolCount }));
results.wrong = plugins.map(([id]) => ({ id, got: installed.find((p) => p.id === id) }))
  .filter(({ got }) => got?.status !== "running")
  .map(({ id, got }) => `${id}: ${got?.status}`);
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

  // Draw something in each panel and take the listing images.
  for (const [id, title] of plugins) {
    await page.goto(url);
    await wait(4000);
    await page.locator('[data-testid$="-dismiss"]').first().click({ timeout: 2000 }).catch(() => {});
    await page.keyboard.press("Control+k");
    await page.getByTestId("command-center-input").fill(title);
    await wait(1500);
    await page.keyboard.press("Enter");
    await wait(10000);
    await shot(`use-${id}-1`);
    const drag = async (x1, y1, x2, y2) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 8 }); await page.mouse.up(); await wait(400); };
    const clip = { x: 320, y: 36, width: 1120, height: 864 };
    const listing = async (n) => { await page.mouse.move(1439, 899); await wait(2500); await page.screenshot({ path: join(out, `${id}-${n}.png`), clip }); };
    const key = async (k) => { await page.keyboard.press(k); await wait(500); };
    if (id === "excalidraw") {
      await page.mouse.click(900, 700);
      await wait(1500);
      const label = async (x, y, text) => { await page.mouse.dblclick(x, y); await wait(500); await page.keyboard.type(text); await key("Escape"); };
      const boxes = [["r", 620, "Idea"], ["d", 900, "Review"], ["o", 1180, "Ship"]];
      for (const [k, x, text] of boxes) { await key(k); await drag(x, 330, x + 200, 450); await key("Escape"); await label(x + 100, 390, text); }
      for (const x of [820, 1100]) { await key("a"); await drag(x + 8, 390, x + 72, 390); await key("Escape"); }
      await listing("board");
      await key("r"); await drag(900, 560, 1100, 660); await key("Escape"); await label(1000, 610, "Fix");
      await key("a"); await drag(1000, 458, 1000, 552); await key("Escape");
      await listing("flow");
      await page.mouse.click(900, 760);
      await key("Control+a");
      await listing("edit");
    } else {
      for (const [i, y] of [596, 564, 532, 564, 500, 468, 500, 532].entries()) await drag(612 + i * 96, y, 700 + i * 96, y);
      await listing("melody");
      await page.getByText("+ Drums", { exact: true }).click();
      await wait(1500);
      await page.getByText("Drums", { exact: true }).last().click();
      await wait(800);
      for (let i = 0; i < 8; i += 1) await drag(612 + i * 96, i % 2 ? 532 : 596, 650 + i * 96, i % 2 ? 532 : 596);
      await listing("drums");
      await page.getByText("Select", { exact: true }).click();
      await drag(606, 200, 1420, 780);
      await listing("select");
    }
    results.plugins[id].after = await body();
  }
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
