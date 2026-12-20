"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { changePhoto } from "./photo";

async function crop(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const side = Math.min(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error();
    ctx.drawImage(bitmap, (bitmap.width-side)/2, (bitmap.height-side)/2, side, side, 0, 0, 512, 512);
    return await new Promise<Blob>((resolve,reject) =>
      canvas.toBlob(b => b ? resolve(b) : reject(), "image/webp", .9));
  } finally {
    bitmap.close();
  }
}

export default function Avatar({initial, name, email}: {initial:string; name:string; email:string}) {
  const [photo, setPhoto] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const initials = (name.trim() || email).split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase();
  async function apply(file: File | null) {
    if (busy) return;
    if (file && (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>12*1024*1024)) {
      setMessage("Выберите JPG, PNG или WebP до 12 МБ.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      setPhoto(await changePhoto(file ? await crop(file) : null));
      setMessage(file ? "Фото обновлено" : "Фото удалено");
    } catch {
      setMessage("Не удалось изменить фото. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="avatarPanel" aria-label="Фото профиля">
    <div className="avatarCircle">{photo ? <Image unoptimized src={photo} width={92} height={92} alt="Фото профиля"/> : initials}</div>
    <div>
      <h2>{name || "Ваш профиль"}</h2>
      <div>{email}</div>
      <input hidden ref={input} type="file" aria-label="Файл фотографии" accept="image/jpeg,image/png,image/webp"
        onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void apply(file);
        }}/>
      <div className="profileButtons">
        <button type="button" disabled={busy} onClick={()=>input.current?.click()}>{photo ? "Заменить фото" : "Загрузить фото"}</button>
        {photo && <button className="secondary" type="button" disabled={busy} onClick={()=>void apply(null)}>Удалить фото</button>}
      </div>
      <small>JPG, PNG или WebP до 12 МБ. Фото обрежется по центру.</small>
      <div role="status">{busy ? "Обновляем фото…" : message}</div>
    </div>
  </section>;
}
