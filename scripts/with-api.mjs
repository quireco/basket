#!/usr/bin/env node
// Runs Basket's API and another command together, so one command starts the whole app.
//   node scripts/with-api.mjs [--watch] vite preview --host 127.0.0.1
// Starts the API on $BASKET_API_PORT (8787 by default), waits until it answers, then runs the
// command with BASKET_API_URL pointing at it. When either exits, the other is stopped.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const args = process.argv.slice(2);
const watch = args[0] === "--watch";
const [command, ...commandArgs] = watch ? args.slice(1) : args;
const apiPort = process.env.BASKET_API_PORT ?? "8787";
const apiUrl = `http://127.0.0.1:${apiPort}`;

const children = new Set();
let exiting = false;

function stopAll(code) {
  if (exiting) return;
  exiting = true;
  process.exitCode = code;
  for (const child of children) child.kill("SIGTERM");
}

function run(command, commandArgs, env) {
  const child = spawn(command, commandArgs, {
    stdio: "inherit",
    env: { ...process.env, ...env },
    shell: process.platform === "win32",
  });
  children.add(child);
  child.on("exit", (code, signal) => {
    children.delete(child);
    stopAll(code ?? (signal ? 1 : 0));
  });
  return child;
}

const answers = () => fetch(`${apiUrl}/api/health`).then((r) => r.ok, () => false);

// Under --watch a clash on the port does not stop the API, and the check below would find the
// other process instead, so a second copy of Basket would quietly share the first one's API.
if (await answers()) {
  console.error(`Something already answers on ${apiUrl}, probably another Basket. Stop it, or set BASKET_API_PORT.`);
  process.exit(1);
}

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stopAll(0));

// --watch restarts the API when server/ or a module it imports, such as src/pricing.ts, changes.
run(process.execPath, [...(watch ? ["--watch"] : []), "server/main.ts"], { PORT: apiPort });

for (let attempt = 0; !exiting; attempt++) {
  if (await answers()) break;
  if (attempt === 100) {
    console.error(`Basket API did not answer on ${apiUrl} within 10 seconds.`);
    stopAll(1);
  }
  await sleep(100);
}

if (!exiting) run(command, commandArgs, { BASKET_API_URL: apiUrl });
