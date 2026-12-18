import { cpSync } from "node:fs";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
export function startStudio(port, dir, password) {
  for (const path of ["public", ".next/static"])
    cpSync(path, ".next/standalone/" + path, { recursive: true });
  return spawn(process.execPath, [".next/standalone/server.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      SCENT_STUDIO_DIR: resolve(dir),
      SCENT_STUDIO_PASSWORD: password,
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
    },
  });
}
