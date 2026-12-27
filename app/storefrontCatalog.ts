import { statSync } from "node:fs";
import { join } from "node:path";
import { cache } from "react";
import { dir, read } from "@/lib/store";

// Only the read-only storefront shares a snapshot. Editors and checkout still
// read their own fresh, mutable copies. Never cache sessions or order data.
const filename = join(dir, "catalog.json");
let snapshot: { version: string; data: ReturnType<typeof read> } | undefined;

function fileVersion() {
  const stat = statSync(filename, { bigint: true, throwIfNoEntry: false });
  return stat && [stat.dev, stat.ino, stat.ctimeNs, stat.size].join(":");
}

function freeze(value: unknown) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return;
  for (const child of Object.values(value)) freeze(child);
  Object.freeze(value);
}

function currentCatalog() {
  const version = fileVersion();
  if (snapshot && snapshot.version === version) return snapshot.data;
  snapshot = undefined;
  const data = read();
  // A concurrent atomic rename must never associate old data with a new file.
  if (version && version === fileVersion()) {
    freeze(data);
    snapshot = { version, data };
  }
  return data;
}

export const catalog = cache(currentCatalog);
