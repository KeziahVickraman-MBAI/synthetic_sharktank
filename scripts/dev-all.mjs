// `npm run dev:all` — runs the web app (next dev) and the Python backend (backend/) together.
// Each line of output is prefixed with [web] or [py]. Ctrl+C stops both, and if either one
// stops on its own the other is stopped too. Anything after `--` goes to next dev, for
// example: npm run dev:all -- --port 3001
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKEND_HOST = "127.0.0.1";
const BACKEND_PORT = "8787"; // the default the app looks for (TANK_BACKEND_URL overrides it on the app's side)
const WEB_PORT = "3000"; // next dev's default
const UV_INSTALL = "curl -LsSf https://astral.sh/uv/install.sh | sh";
const isWindows = process.platform === "win32";
const colour = process.stdout.isTTY && !process.env.NO_COLOR;
const tags = {
  web: colour ? "\x1b[36m[web]\x1b[0m" : "[web]",
  py: colour ? "\x1b[35m[py]\x1b[0m" : "[py]",
};
const say = (tag, line) => process.stdout.write(`${tags[tag]} ${line}\n`);

/** Where uv is: on the PATH, or in one of the folders its installer uses. */
function findUv() {
  const name = isWindows ? "uv.exe" : "uv";
  const dirs = [...(process.env.PATH ?? "").split(path.delimiter), path.join(os.homedir(), ".local", "bin"), path.join(os.homedir(), ".cargo", "bin")];
  return dirs.filter(Boolean).map((dir) => path.join(dir, name)).find((file) => existsSync(file)) ?? null;
}

async function backendAlreadyRunning() {
  try {
    const res = await fetch(`http://${BACKEND_HOST}:${BACKEND_PORT}/health`, { signal: AbortSignal.timeout(800) });
    return res.ok && (await res.json()).ok === true;
  } catch {
    return false;
  }
}

/** This app already answering on the default port (a `next dev` started earlier). Next refuses to start a second one. */
async function webAlreadyRunning() {
  try {
    const res = await fetch(`http://localhost:${WEB_PORT}/api/tank/status`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

const running = new Map(); // tag -> child process
let stopping = false;
let exitCode = 0;
/** Leave, after a moment for the last lines of output to arrive. */
const leave = () => setTimeout(() => process.exit(exitCode), 150);

function start(tag, command, args, env = {}) {
  // Each service gets its own process group, so that stopping it also stops whatever it started.
  const child = spawn(command, args, { cwd: root, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"], detached: !isWindows });
  running.set(tag, child);
  for (const [stream, out] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    readline.createInterface({ input: stream }).on("line", (line) => out.write(`${tags[tag]} ${line}\n`));
  }
  child.on("error", (err) => {
    say(tag, `could not start: ${err.message}`);
    finished(tag, 1);
  });
  child.on("exit", (code, signal) => finished(tag, code ?? (signal ? 1 : 0), signal));
}

function finished(tag, code, signal) {
  if (!running.delete(tag)) return;
  if (!stopping) {
    say(tag, `stopped${signal ? ` (${signal})` : ` (exit code ${code})`}${running.size ? "; stopping the other one too" : ""}`);
    exitCode = code;
    stopAll("SIGTERM");
  }
  if (running.size === 0) leave();
}

function signalGroup(child, signal) {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
  try {
    if (isWindows) spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    else process.kill(-child.pid, signal); // the whole group
  } catch {
    child.kill(signal);
  }
}

function stopAll(signal) {
  if (stopping) return;
  stopping = true;
  for (const child of running.values()) signalGroup(child, signal);
  // Anything still alive after a few seconds is stopped the hard way.
  setTimeout(() => {
    for (const child of running.values()) signalGroup(child, "SIGKILL");
    leave();
  }, 6000).unref();
  if (running.size === 0) leave();
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => stopAll(signal === "SIGHUP" ? "SIGTERM" : signal));

// ---------- the Python backend ----------

const uv = findUv();
if (await backendAlreadyRunning()) {
  say("py", `already running on http://${BACKEND_HOST}:${BACKEND_PORT}; using that one`);
} else if (!uv) {
  say("py", `uv is not installed, so the Python backend (3D models and embeddings) is off. Install it with "${UV_INSTALL}", then run "npm run dev:all" again.`);
} else {
  // The same command as `npm run backend`.
  start("py", uv, ["run", "--project", "backend", "uvicorn", "app.main:app", "--app-dir", "backend", "--host", BACKEND_HOST, "--port", BACKEND_PORT], { PYTHONUNBUFFERED: "1" });
}

// ---------- the web app ----------

const next = path.join(root, "node_modules", "next", "dist", "bin", "next");
const nextArgs = process.argv.slice(2);
if (!nextArgs.length && (await webAlreadyRunning())) {
  // Not an error: the app from an earlier `npm run dev` / `dev:all` is still up, so use it.
  say("web", `already running on http://localhost:${WEB_PORT}; using that one. Reload the page in your browser.`);
  if (running.size) say("py", "this window now runs the 3D engine only: leave it open (Ctrl+C stops it).");
  else leave();
} else if (!existsSync(next)) {
  say("web", 'Next.js is not installed. Run "npm install" first.');
  exitCode = 1;
  stopAll("SIGTERM");
} else {
  start("web", process.execPath, [next, "dev", ...nextArgs], colour && !process.env.FORCE_COLOR ? { FORCE_COLOR: "1" } : {});
}
