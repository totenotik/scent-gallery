"use client";
import { useState } from "react";

export function maskPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  const d = (
    (/^[78]/.test(digits) && digits.length !== 10) || value.startsWith("+7")
      ? digits.slice(1)
      : digits
  ).slice(0, 10);
  if (!d) return "";
  return (
    "+7 (" +
    d.slice(0, 3) +
    (d.length > 3 ? ") " + d.slice(3, 6) : "") +
    (d.length > 6 ? "-" + d.slice(6, 8) : "") +
    (d.length > 8 ? "-" + d.slice(8) : "")
  );
}

export function PhoneField({phone, setPhone}: {phone: string; setPhone: (value: string) => void}) {
  return (
    <input
      className="ym-disable-keys"
      type="tel"
      title="Укажите номер телефона из 11 цифр с кодом +7"
      name="phone"
      autoComplete="tel"
      required
      placeholder="+7 (___) ___-__-__"
      pattern={String.raw`\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}`}
      value={phone}
      onChange={(e) => setPhone(maskPhone(e.target.value))}
    />
  );
}

export function ProfilePhone({initial}: {initial: string}) {
  const [phone, setPhone] = useState(() => maskPhone(initial));
  return <PhoneField phone={phone} setPhone={setPhone} />;
}
