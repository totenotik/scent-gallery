"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authenticate } from "./actions";
import "./login.css";

export default function LoginDialog({
  initial = false,
  error = "",
  close,
  logo,
}: {
  initial?: boolean;
  error?: string;
  close?: () => void;
  logo?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [register, toggle] = useState(initial);
  const [visible, reveal] = useState(false);
  const [help, explain] = useState(false);
  const router = useRouter();
  const dismiss = () => (close ? close() : router.replace("/?catalog=1"));
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const view = (
    <dialog
      ref={ref}
      className="auth scLogin ym-hide-content ym-disable-keys"
      aria-labelledby="accessTitle"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="loginInner">
        <header>
          <span>
            <Link href="/" onClick={close}>
              Главная
            </Link>{" "}
            /{" "}
            <Link href="/?catalog=1" onClick={close}>
              Каталог
            </Link>{" "}
            / {register ? "Регистрация" : "Авторизация"}
          </span>
          <button aria-label="Закрыть" type="button" onClick={dismiss}>
            <X size={20} />
          </button>
        </header>
        <section>
          <div
            className="loginBrand"
            role="img"
            aria-label="SCENTORY"
            style={logo ? { backgroundImage: "url(" + logo + ")" } : undefined}
          >
            {!logo && "SCENTORY"}
          </div>
          <small>Личный кабинет</small>
          <h1 id="accessTitle">{register ? "Регистрация" : "Авторизация"}</h1>
          <form action={authenticate}>
            <input className="ym-disable-keys"
              type="hidden"
              name="mode"
              value={register ? "register" : "login"}
            />
            <label>
              Эл. почта
              <input className="ym-disable-keys"
                type="email"
                name="email"
                required
                autoComplete="email"
                maxLength={254}
                placeholder="name@example.ru"
              />
            </label>
            <div className="passField">
              <label>
                Пароль
                <input className="ym-disable-keys"
                  key={String(register)}
                  type={visible ? "text" : "password"}
                  name="password"
                  minLength={10}
                  maxLength={128}
                  required
                  placeholder={
                    register ? "Не менее 10 символов" : "Введите пароль"
                  }
                  autoComplete={register ? "new-password" : "current-password"}
                />
              </label>
              <button
                type="button"
                aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
                onClick={() => reveal(!visible)}
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            {register && (
              <label className="agreement">
                <input type="checkbox" name="privacy" required />
                <span>
                  Я ознакомился с{" "}
                  <Link href="/privacy" target="_blank">
                    политикой конфиденциальности
                  </Link>
                </span>
              </label>
            )}
            {error && register === initial && <p role="alert">{error}</p>}
            <button type="submit">
              {register ? "Создать аккаунт" : "Войти"}
            </button>
          </form>
          <div className="loginOptions">
            <button
              type="button"
              onClick={() => {
                toggle(!register);
                reveal(false);
                explain(false);
              }}
            >
              {register ? "Уже есть аккаунт · Войти" : "Зарегистрироваться"}
            </button>
            {!register && (
              <button
                type="button"
                aria-expanded={help}
                onClick={() => explain(!help)}
              >
                Восстановить пароль
              </button>
            )}
          </div>
          {help && (
            <p className="loginHelp">
              Для восстановления доступа напишите с почты аккаунта на{" "}
              <a href="mailto:souwers.ru@yandex.ru?subject=Восстановление%20доступа%20SCENTORY">
                souwers.ru@yandex.ru
              </a>
              . Пароль отправлять не нужно.
            </p>
          )}
        </section>
        <footer>
          <Link href="/?catalog=1" onClick={close}>
            Смотреть каталог без входа →
          </Link>
        </footer>
      </div>
    </dialog>
  );
  return close ? createPortal(view, document.body) : view;
}
