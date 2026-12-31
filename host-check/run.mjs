// Installs Music Control on a released Amble host and captures only the plugin's own panel.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, openSync, writeFileSync } from "node:fs";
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
const amble = (...args) => execFileSync(process.execPath, [cli, ...args], { env, encoding: "utf8", timeout: 900000 });

const git = (...args) => execFileSync("git", ["-C", project, "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", ...args]);
git("init", "-q", "-b", "main");
writeFileSync(join(project, "README.md"), "# Demo\n");
git("add", "-A");
git("commit", "-q", "-m", "Add readme");

const log = openSync(join(out, "daemon.log"), "a");
const daemon = spawn(process.execPath, [cli, "daemon", "run", "--home", home], { env, stdio: ["ignore", log, log] });
for (let i = 0; i < 120; i += 1) {
  await new Promise((done) => setTimeout(done, 2000));
  if (await fetch("http://127.0.0.1:6837/").then(() => true, () => false)) break;
}
for (const id of ["music-control", "excalidraw"]) console.log(amble("plugin", "install", `amble/${id}`, "--yes"));
await new Promise((done) => setTimeout(done, 15000));
console.log(amble("plugin", "ls"));
const serverId = /srv_[A-Za-z0-9_-]+/u.exec(amble("daemon", "status", "--home", home, "--json"))[0];
const workspaceId = /wks_[A-Za-z0-9_-]+/u.exec(amble("workspace", "create", "--isolation", "local", "--path", project, "--json"))[0];

// The panel is laid out at about 960x600 and captured at 1.5x, giving a sharp 1440x900 image.
const browser = await chromium.launch();
let page = await browser.newPage({ viewport: { width: 1280, height: 672 }, deviceScaleFactor: 1.5, colorScheme: "dark" });
const wait = (ms) => page.waitForTimeout(ms);
const exact = (text) => page.getByText(text, { exact: true }).filter({ visible: true });
try {
  const base = "http://127.0.0.1:6837";
  await page.goto(base);
  await wait(8000);
  const url = `${base}/h/${serverId}/workspace/${workspaceId}`;
  await page.goto(url);
  await wait(6000);
  const allowAll = async () => {
    for (let i = 0; i < 20; i += 1) {
      const button = page.getByText(/^(Allow|Allow on this device)$/u).filter({ visible: true }).first();
      if (!(await button.isVisible().catch(() => false))) return;
      await button.click();
      await wait(3000);
    }
  };
  await allowAll();
  await page.locator('[data-testid$="-dismiss"]').first().click({ timeout: 2000 }).catch(() => {});
  // Opens a plugin and sizes the window so its panel is exactly width x height.
  const openPanel = async (title, anchor, width, height) => {
    await page.goto(url);
    await wait(6000);
    await allowAll();
    await wait(5000);
    await page.locator('[data-testid$="-dismiss"]').first().click({ timeout: 2000 }).catch(() => {});
    await page.keyboard.press("Control+k");
    await page.getByTestId("command-center-input").fill(title);
    await wait(1500);
    await page.keyboard.press("Enter");
    await wait(10000);
    await allowAll();
    await exact(anchor).first().waitFor({ timeout: 60000 });
    // The panel is the largest ancestor of the anchor that holds no host tab or header text.
    const panel = () => exact(anchor).first().evaluate((el) => {
      let node = el;
      while (node.parentElement && !/Music Control|Whiteboard|demo-project/u.test(node.parentElement.innerText)) node = node.parentElement;
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    let size = await panel();
    const view = page.viewportSize();
    await page.setViewportSize({ width: Math.round(view.width + width - size.width), height: Math.round(view.height + height - size.height) });
    await wait(3000);
    size = await panel();
    console.log(title, "panel", size, page.viewportSize());
    return size;
  };
  let box = await openPanel("Music Control", "+ Drums", 960, 600);
  await page.screenshot({ path: join(out, "00-full.png") });

  const settle = async () => { await wait(1800); };
  const field = async (value, next) => {
    const inputs = page.locator("input:visible");
    for (let i = 0; i < await inputs.count(); i += 1) {
      if ((await inputs.nth(i).inputValue()) !== value) continue;
      await inputs.nth(i).fill(next);
      await inputs.nth(i).press("Enter");
      await inputs.nth(i).evaluate((el) => el.blur());
      return settle();
    }
    throw new Error(`no field ${value}`);
  };
  const shot = async (name) => {
    await page.mouse.move(1, 1);
    await wait(3000);
    await page.screenshot({ path: join(out, `${name}.png`), clip: box });
  };

  // Geometry of the roll, taken from the rendered keyboard: C4 is MIDI pitch 60, rows are 16 px.
  const gridLeft = () => box.x + 220 + 64;
  const c4 = async () => { const r = await exact("C4").boundingBox(); return r.y + r.height / 2; };
  const zoom = 0.75;
  const eighth = 240 * 0.1 * zoom;
  const drag = async (x1, y1, x2, y2) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 8 }); await page.mouse.up(); await wait(350); };
  // notes: [start in eighths, length in eighths, pitch]
  const draw = async (notes) => {
    const y0 = await c4();
    for (const [start, length, pitch] of notes) {
      const y = y0 + (60 - pitch) * 16;
      const x = gridLeft() + start * eighth;
      await drag(x + 2, y, x + length * eighth - 4, y);
    }
    await settle();
  };
  const scroll = async (dy) => { await page.mouse.move(gridLeft() + 200, box.y + 300); await page.mouse.wheel(0, dy); await wait(1000); };
  const pickTrack = async (index) => {
    // Click the blank left edge of a track card; cards are about 113 px tall below the 32 px header.
    await page.mouse.click(box.x + 6, box.y + 44 + 32 + index * 113 + 56);
    await wait(1500);
  };

  await field("Untitled song", "Morning Walk");
  await field("120", "96");
  await exact("-").click();
  await field("Piano", "Melody");

  await exact("+ Track").click();
  await settle();
  await pickTrack(1);
  const names = await page.locator("input:visible").evaluateAll((els) => els.map((el) => el.value));
  await field(names.at(-1), "Bass");
  for (let i = 0; i < 32; i += 1) { await exact(">").nth(1).click(); await wait(250); }
  await settle();
  await draw([[0, 3, 48], [3, 1, 48], [4, 4, 55], [8, 3, 45], [11, 1, 45], [12, 4, 52], [16, 3, 41], [19, 1, 41], [20, 4, 48], [24, 3, 43], [27, 1, 43], [28, 4, 50]]);

  await pickTrack(0);
  await scroll(-48);
  await draw([[0, 2, 64], [2, 1, 67], [3, 1, 69], [4, 4, 67], [8, 2, 64], [10, 1, 62], [11, 1, 60], [12, 4, 64], [16, 2, 65], [18, 2, 69], [20, 2, 72], [22, 2, 69], [24, 3, 67], [27, 1, 65], [28, 2, 64], [30, 2, 62]]);
  await shot("music-control-melody");

  await exact("+ Drums").click();
  await settle();
  await pickTrack(2);
  await scroll(160);
  const drums = [];
  for (let beat = 0; beat < 16; beat += 1) {
    const start = beat * 2;
    drums.push([start, 1, beat % 2 ? 38 : 36], [start, 1, 42], [start + 1, 1, 42]);
  }
  await draw(drums);
  // Accent the beats in the velocity lane.
  for (let i = 1; i < 32; i += 2) {
    const x = gridLeft() + i * eighth + 2;
    await page.mouse.click(x, box.y + box.height - 46);
    await wait(250);
  }
  await settle();
  await shot("music-control-drums");

  await pickTrack(0);
  await scroll(-600);
  await scroll(600);
  await pickTrack(2);
  await pickTrack(0);
  await exact("Select").click();
  await page.keyboard.press("Control+a");
  await page.evaluate(() => globalThis.getSelection().removeAllRanges());
  await shot("music-control-select");
  await page.screenshot({ path: join(out, "99-full.png") });

  // Whiteboard: the same kind of capture at 1200x750, 1.2x.
  const board = await browser.newPage({ viewport: { width: 1520, height: 866 }, deviceScaleFactor: 1.2, colorScheme: "dark" });
  page = board;
  await page.goto(base);
  await wait(8000);
  box = await openPanel("Whiteboard", "Library", 1200, 750);
  const at = (x, y) => [box.x + x, box.y + y];
  const key = async (k) => { await page.keyboard.press(k); await wait(500); };
  const line = async (a, b) => drag(...at(...a), ...at(...b));
  const label = async (x, y, text) => { await page.mouse.dblclick(...at(x, y)); await wait(500); await page.keyboard.type(text); await key("Escape"); };
  await page.mouse.click(...at(600, 600));
  await wait(1500);
  for (const [k, x, text] of [["r", 240, "Idea"], ["d", 520, "Review"], ["o", 800, "Ship"]]) {
    await key(k); await line([x, 220], [x + 200, 340]); await key("Escape"); await label(x + 100, 280, text);
  }
  for (const x of [440, 720]) { await key("a"); await line([x + 8, 280], [x + 72, 280]); await key("Escape"); }
  await shot("excalidraw-board");
  await key("r"); await line([520, 460], [720, 560]); await key("Escape"); await label(620, 510, "Fix");
  await key("a"); await line([620, 348], [620, 452]); await key("Escape");
  await shot("excalidraw-flow");
  await page.mouse.click(...at(1100, 640));
  await key("Control+a");
  await shot("excalidraw-edit");
} catch (error) {
  console.error(error);
  await page.screenshot({ path: join(out, "error.png") }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  daemon.kill();
}
process.exit(process.exitCode ?? 0);
