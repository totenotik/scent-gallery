"use client";
import { useState } from "react";

// Derive a one-time decryption key locally. Never send the source archive.
async function unlock(file: File, archive: File) {
  if (
    !file.size ||
    file.size > 500000 ||
    !archive.size ||
    archive.size > 32000000
  )
    throw Error();
  const encrypted = new Uint8Array(await file.arrayBuffer());
  const material = await crypto.subtle.importKey(
    "raw",
    await archive.arrayBuffer(),
    "HKDF",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: encrypted.slice(0, 16),
      info: new TextEncoder().encode("sc-seo-v1"),
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: encrypted.slice(16, 28) },
    key,
    encrypted.slice(28),
  );
  return btoa(
    Array.from(new Uint8Array(bytes), (n) => String.fromCharCode(n)).join(""),
  );
}

export default function Transfer({
  restore,
}: {
  restore: (input: string) => Promise<void>;
}) {
  const [busy, lock] = useState(false),
    [error, fail] = useState("");
  return (
    <form
      className="seoImport"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        lock(true);
        fail("");
        try {
          const input = await unlock(
            form.get("bundle") as File,
            form.get("archive") as File,
          );
          await restore(input).catch((err) =>
            fail(err.message || "Не удалось сохранить проекты"),
          );
        } catch {
          fail("Проверьте оба файла. Нужен исходный ZIP без изменений.");
        } finally {
          lock(false);
        }
      }}
    >
      <strong>Перенести проекты и историю</strong>
      <p>
        Выберите два файла. ZIP используется только в браузере для расшифровки.
      </p>
      <label>
        Файл переноса <input name="bundle" required type="file" accept=".enc" />
      </label>{" "}
      <label>
        Исходный архив{" "}
        <input name="archive" required type="file" accept=".zip" />
      </label>{" "}
      <button className="solid" disabled={busy}>
        {busy ? "Загрузка…" : "Перенести проекты"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
