// Production start: apply database migrations, then run `next start`.
//
// Next.js exits with code 143 when told to stop (SIGTERM), which hosts like
// Railway report as a crash every time a redeploy replaces the old copy. This
// wrapper passes the stop signal on and exits cleanly when the stop was asked
// for. Any other exit (a real crash) keeps its error code.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

await import("./migrate.mjs");

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "start", ...process.argv.slice(2)], { stdio: "inherit" });

let stopping = false;
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    stopping = true;
    child.kill(signal);
  });
}

child.on("exit", (code, signal) => {
  if (stopping) process.exit(0);
  if (signal) console.error(`next start was stopped by ${signal}.`);
  process.exit(code ?? 1);
});
