import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import "./not-found.css";

export default function NotFound() {
  return (
    <main className="lost-page">
      <section className="lost-banner">
        <Link prefetch={false} href="/" className="lost-logo">
          SCENTORY
        </Link>
        <div>
          <p className="lost-code">404</p>
          <h1>Страница не найдена</h1>
          <p className="lost-note">
            Возможно, ссылка устарела или в адресе есть ошибка.
          </p>
          <Link prefetch={false} className="lost-back" href="/">
            <ArrowLeft size={20} aria-hidden="true" />
            Вернуться на главную
          </Link>
        </div>
      </section>
    </main>
  );
}
