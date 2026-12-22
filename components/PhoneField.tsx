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
    <span className="ruPhone">
      <span className="ruPhoneFlag" aria-hidden="true" />
      <input
        className="ym-disable-keys"
        type="tel"
        title="Введите 10 цифр после +7"
        name="phone"
        autoComplete="tel"
        required
        pattern={String.raw`\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}`}
        value={phone || "+7"}
        onSelect={({currentTarget: input}) => {
          if (input.selectionStart === input.selectionEnd && (input.selectionStart ?? 0) < 2)
            input.setSelectionRange(2, 2);
        }}
        onChange={({currentTarget: input}) => {
          const value = input.value;
          const digits = value.replace(/\D/g, "");
          // Pasting a complete number after the existing country code.
          const full = value.startsWith("+7") && /^7[78]\d{10}$/.test(digits);
          setPhone(maskPhone(full ? digits.slice(1) : value));
        }}
      />
    </span>
  );
}

export function ProfilePhone({initial}: {initial: string}) {
  const [phone, setPhone] = useState(() => maskPhone(initial));
  return <PhoneField phone={phone} setPhone={setPhone} />;
}
