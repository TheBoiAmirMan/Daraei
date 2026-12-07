import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";

// Pick up an existing rustup installation even when the editor inherited an old PATH.
// Only the spawned process is affected; system and user environment settings stay intact.
const env = { ...process.env };
const pathKey =
  Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
const cargoBin = join(env.CARGO_HOME || join(homedir(), ".cargo"), "bin");
if (
  existsSync(
    join(cargoBin, process.platform === "win32" ? "cargo.exe" : "cargo"),
  )
) {
  env[pathKey] = [cargoBin, env[pathKey] || ""].join(delimiter);
}
const root = fileURLToPath(new URL("../", import.meta.url));
const cli = fileURLToPath(
  new URL("../node_modules/@tauri-apps/cli/tauri.js", import.meta.url),
);
const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: root,
  env,
  stdio: "inherit",
});
child.once("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.once("exit", (code) => {
  process.exitCode = code ?? 1;
});
