import { randomBytes } from "node:crypto";
import { startStudio } from "./run-studio.mjs";
const password = randomBytes(18).toString("base64url");
console.log(
  "Кабинет http://127.0.0.1:3100/admin\nПароль до остановки сервера:",
  password,
);
const child = startStudio(3100, ".studio", password);
child.on("exit", (code) => (process.exitCode = code ?? 1));
