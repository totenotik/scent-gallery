import OilSearch from "./OilSearch";
import { Tags } from "./Tags";
import Link from "next/link";
import {
  File,
  FileText,
  ShieldCheck,
  ArrowUpRight,
  Droplet,
} from "lucide-react";
import { cover } from "./Listing";
import { type Product, money } from "@/lib/catalog";
import { keys, levels, labels, applications, files, range } from "@/lib/oil";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/700.css";
import "./oil.css";
export function OilCard({
  p,
  preview = false,
}: {
  p: Product;
  preview?: boolean;
}) {
  const docs = keys(files).filter((k) => p.docs?.[k]);
  const notes = keys(levels).filter((k) => p[k]?.length);
  const doses = p.uses?.filter((x) => x.kind !== "Diffuser Base");
  const diffuser = p.uses?.find((x) => x.kind === "Diffuser Base");
  const limit = p.ifra10a;
  return (
    <main className="oil">
      <OilSearch />
      <nav>
        {preview ? (
          <Link href="/admin">Кабинет · Предпросмотр</Link>
        ) : (
          <Link href="/">Главная</Link>
        )}
        {p.sections.includes("cs") && (
          <>
            {" "}
            / <Link href="/candlescience">CandleScience</Link>
          </>
        )}{" "}
        / <span aria-current="page">{p.name || "Без названия"}</span>
      </nav>
      <div className="intro">
        <div className="oilPhoto">
          {cover(p.cover, p.alt || p.name) || (
            <Droplet size={72} strokeWidth={1} />
          )}
        </div>
        <div>
          <h1>{p.name || "Без названия"}</h1>
          {!!(p.family?.length || p.facet?.length) ? (
            <details className="oilTraits">
              <summary>Семейства и оттенки</summary>
              <Tags p={p} />
            </details>
          ) : p.season?.length ? <Tags p={p} /> : null}
          <h2>Фасовки</h2>
          <div className="weights">
            {p.variants.map((v) => (
              <div key={v.variant_id}>
                <strong>{v.mg ? v.mg / 1000 + " г" : "Вес не задан"}</strong>
                <b>{v.price ? money(v.price) : "Цена не задана"}</b>
                {v.mg > 0 && v.price > 0 && (
                  <small className="unitPrice">
                    {money(Math.round((v.price * 1000) / v.mg))}/г
                  </small>
                )}
                {v.stock !== null && (
                  <small>{v.stock ? "В наличии" : "Нет в наличии"}</small>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="oilGrid">
        <div>
          {p.description && (
            <section>
              <h2>Описание</h2>
              <p>{p.description}</p>
            </section>
          )}
        </div>
        <div className="oilData">
          {notes.length > 0 && (
            <section>
              <h2>Пирамида нот</h2>
              {notes.map((k) => (
                <div className="pairLine" key={k}>
                  <b>{levels[k]}</b>
                  <span>{labels(p, k).join(", ")}</span>
                </div>
              ))}
            </section>
          )}
          {doses?.length || limit != null || p.reedWarning || diffuser ? (
            <section>
              <h2>Рекомендуемые концентрации</h2>
              {doses?.map((u) => (
                <div className="pairLine" key={u.kind}>
                  <span>{applications[u.kind]}</span>
                  <b>{range(u)}</b>
                </div>
              ))}
              {(limit != null || p.reedWarning || diffuser) && (
                <div className="reed">
                  <h3>Диффузоры с палочками</h3>
                  {p.reedWarning ? (
                    <p>
                      <b>{p.reedWarning}</b>{" "}
                      {limit != null && `Предел IFRA 10A — ${limit.toLocaleString("ru-RU")}%. Это ограничение, а не разрешение на применение.`}
                    </p>
                  ) : limit != null && (
                    <p>
                      {limit === 0 ? (
                        "Применение не допускается."
                      ) : (
                        <>
                          <b>Рекомендуемая концентрация</b> — до 25% в
                          зависимости от базы
                          {limit < 25 && (
                            <>
                              , но{" "}
                              <b>
                                не более {limit.toLocaleString("ru-RU")}% для
                                этого аромата
                              </b>
                            </>
                          )}
                          .
                        </>
                      )}{" "}
                      {limit >= 25
                        ? "Предел IFRA 10A — " +
                          limit.toLocaleString("ru-RU") +
                          "%."
                        : "(IFRA 10A)"}
                    </p>
                  )}
                  {diffuser && !p.reedWarning && (
                    <details>
                      <summary>Для фирменной базы CandleScience</summary>
                      {diffuser.high === null
                        ? "Производитель не одобряет применение с этой базой."
                        : limit != null && diffuser.high > limit
                          ? "Требуется сверка с сертификатом IFRA."
                          : "Для этой базы — " + range(diffuser) + "."}
                    </details>
                  )}
                </div>
              )}
              <small>
                Проверьте совместимость с выбранной базой и актуальный
                сертификат IFRA
                {p.ifraDate
                  ? " от " + p.ifraDate.split("-").reverse().join(".")
                  : ""}
                .{" "}
                {p.manufacturer && (
                  <a target="_blank" rel="noreferrer" href={p.manufacturer}>
                    Рекомендации производителя ↗
                  </a>
                )}
              </small>
            </section>
          ) : null}
        </div>
        <div className="oilDocs">
          {docs.length > 0 && (
            <section>
              <h2>Документы</h2>
              {docs.map((k) => {
                const Icon = {
                  SDS: File,
                  IFRA: ShieldCheck,
                  Allergen: FileText,
                }[k];
                return (
                  <a
                    className={"pdf " + k}
                    key={k}
                    href={p.docs?.[k]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <i>
                      <Icon />
                    </i>
                    {files[k]}
                    <ArrowUpRight size={17} />
                  </a>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
