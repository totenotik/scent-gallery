import { ProductPager } from "./ProductPager";
import { productOrigin } from "./product-origin";
import { Questions } from "./Guides";
import { RelatedProducts } from "./RelatedProducts";
import { OilIcon } from "./OilIcon";
import { OilPairs } from "./OilPairs";
import { OilDocument } from "./OilDocument";
import { ReviewTopics } from "./ReviewTopics";
import { CatalogBack } from "./CatalogBack";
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
import OilWeights from "./OilWeights";
import { type Product } from "@/lib/catalog";
import { keys, levels, terms, applications, files, range } from "@/lib/oil";
import "./oil.css";
export function OilCard({
  p,
  preview = false,
  variant,
}: {
  p: Product;
  preview?: boolean;
  variant?: string;
}) {
  const { brand, country } = productOrigin(p);
  const docs = keys(files).filter((k) => p.docs?.[k]);
  const notes = keys(levels).filter((k) => p[k]?.length);
  const showWarning = preview || p.reedWarning?.trim() !== "Палочковые диффузоры. CandleScience не одобряет использование этого масла в новых рецептурах с 30 октября 2025 года.";
  const doses = p.uses?.filter((x) => x.kind !== "Diffuser Base");
  const diffuser = p.uses?.find((x) => x.kind === "Diffuser Base");
  const limit = p.ifra10a;
  return (
    <main className="oil">
      {preview && <OilSearch />}
      <div className="oilNavigation">
        <nav aria-label="Хлебные крошки">
          {!preview && <CatalogBack fallback={p.sections.includes("cs") ? "/candlescience" : p.sections.includes("bases-additives") ? "/bases" : "/?catalog=1"} />}
          {preview ? (
            <Link href="/admin">Кабинет · Предпросмотр</Link>
          ) : (
            <Link href="/">Главная</Link>
          )}
          {!preview && <> / <Link href="/?catalog=1">Каталог</Link></>}
          {p.sections.includes("cs") && (
            <>
              {" "}
              / <Link href="/candlescience">CandleScience</Link>
            </>
          )}
          {!p.sections.includes("cs") && p.sections.includes("bases-additives") && <> / <Link href="/bases">Основы и добавки</Link></>}
          <span className="currentOil"> / <span aria-current="page">{p.name || "Без названия"}</span></span>
        </nav>
        {!preview && <ProductPager product={p} />}
      </div>
      <div className="intro">
        <div className="oilPhoto">
          {cover(p.cover, p.alt || p.name, "detail") || (
            <Droplet size={72} strokeWidth={1} />
          )}
        </div>
        <div>
          <h1>{p.name || "Без названия"}</h1>
          <OilWeights material={p.sections.includes("bases-additives")} variant={variant} key={p.product_id + (variant ?? "")} rows={p.variants.map(({variant_id, mg, ml, price, stock}) =>
            ({variant_id, mg, ml, price, stock}))} />
          {!!(p.family?.length || p.facet?.length) ? (
            <details className="oilTraits">
              <summary>Семейства и оттенки</summary>
              <Tags p={p} />
            </details>
          ) : p.season?.length ? <Tags p={p} /> : null}
        </div>
      </div>
      <div className="oilGrid">
        <div className="oilDocs">
          {(p.description || brand || country) && (
            <section>
              <h2><OilIcon name="description" />Описание</h2>
              {p.description && <p>{p.description}</p>}
              {(brand || country) && (
                <small className="oilSource">
                  {[brand, country].filter(Boolean).join(" · ")}
                  {p.sections.includes("cs") && p.checked && <> · Проверено <time dateTime={p.checked}>{p.checked.split("-").reverse().join(".")}</time></>}
                </small>
              )}
            </section>
          )}
          <ReviewTopics product={p} />
        </div>
        <div className="oilData">
          {notes.length > 0 && (
            <section className="oilNotes">
              <h2 className="notesTitle">
                <OilIcon name="pyramid" />
                Пирамида нот
              </h2>
              {notes.map((k) => (
                <div className="pairLine" key={k}>
                  <h3>{levels[k]}</h3>
                  <span>
                    {p[k]?.map((id, i) => (
                      <span key={id}>
                        {i > 0 && ", "}
                        <Link className="noteLink" prefetch={false}
                          href={(preview ? "/admin" : "/") + "?note=" + encodeURIComponent(id)}>
                          {terms.note[id]}
                        </Link>
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </section>
          )}
          <OilPairs product={p} />
          {doses?.length || limit != null || p.reedWarning || diffuser ? (
            <section className="oilUses">
              <h2><OilIcon name="doses" />Рекомендуемые концентрации</h2>
              {doses?.map((u) => (
                <div className="pairLine" key={u.kind}>
                  <span>{applications[u.kind]}</span>
                  <b>{range(u)}</b>
                </div>
              ))}
              {showWarning && p.reedWarning && <p className="oilWarning">{p.reedWarning}</p>}
              {(limit != null || p.reedWarning || diffuser) && (
                <details className="reed">
                  <summary>Диффузоры с палочками</summary>
                  {p.reedWarning ? (
                    <p>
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
                  {diffuser && (!p.reedWarning || diffuser.high === null) && (
                    <p>
                      <b>Для фирменной базы CandleScience</b><br />
                      {diffuser.high === null
                        ? "Производитель не одобряет применение с этой базой."
                        : limit != null && diffuser.high > limit
                          ? "Требуется сверка с сертификатом IFRA."
                          : "Для этой базы — " + range(diffuser) + "."}
                    </p>
                  )}
                </details>
              )}
              <small>
                Проверьте совместимость с выбранной базой и актуальный
                сертификат IFRA
                {p.ifraDate
                  ? " от " + p.ifraDate.split("-").reverse().join(".")
                  : ""}.
                {p.manufacturer && " Учитывайте рекомендации производителя."}
              </small>
            </section>
          ) : null}
        </div>
        {docs.length > 0 && (
          <section className="oilDocuments">
            <h2><OilIcon name="documents" />Документы</h2>
            {docs.map((k) => {
              const Icon = {
                SDS: File,
                IFRA: ShieldCheck,
                Allergen: FileText,
              }[k];
              return (
                <OilDocument
                  kind={k}
                  key={k}
                  href={preview ? p.docs![k]! : `/oils/document?id=${p.product_id}&type=${k}`}
                >
                  <i>
                    <Icon />
                  </i>
                  {files[k]}
                  <ArrowUpRight size={17} />
                </OilDocument>
              );
            })}
          </section>
        )}
      </div>
      <Questions faq={p.faq} />
      <RelatedProducts product={p} />
    </main>
  );
}
