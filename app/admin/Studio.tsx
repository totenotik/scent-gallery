"use client";
import { productOrigin } from "@/lib/product-origin";
import { FaqEditor } from "./FaqEditor";
import { packLabel } from "@/components/packLabel";
import Link from "next/link";
import { basesSection, withBases } from "@/components/Bases";
import { useState, useRef } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Flame,
  FolderPlus,
  House,
  Layers,
  LogOut,
  Package,
  PenLine,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import {
  type Catalog,
  type Product,
  type PageData,
  seo,
  pathOf,
  money,
} from "@/lib/catalog";
import { matchesOil, hasNote, terms } from "@/lib/oil";
import { withSeasons, winterId } from "@/components/ScentSeasons";
import { tags } from "@/components/CollectionLabels";
import { OilFields } from "./OilFields";
import { logout, save, importOils } from "./actions";
type Row = Product | PageData;
function variant() {
  const id = crypto.randomUUID();
  return {
    variant_id: id,
    mg: 0,
    price: 0,
    stock: null,
    sku: "SC-" + id.slice(0, 8).toUpperCase(),
  };
}
function blank(section: string): Product {
  return {
    product_id: crypto.randomUUID(),
    name: "",
    description: "",
    sections: [section || "cs"],
    title: "",
    summary: "",
    keywords: "",
    cover: "",
    visible: false,
    variants: [variant()],
  };
}
function thumb(r: Row, url = "") {
  return (
    <span className="thumb">
      {url || r.cover ? (
        <Image
          unoptimized
          width={64}
          height={64}
          src={url || "/media/" + r.cover + "?w=144"}
          alt=""
        />
      ) : "product_id" in r ? (
        <Package />
      ) : r.path === "/" ? (
        <House />
      ) : (
        <Flame />
      )}
    </span>
  );
}
export default function Studio({
  initial,
  note,
  showProducts,
}: {
  initial: Catalog;
  note: string;
  showProducts: boolean;
}) {
  const [db, setDb] = useState(() => withBases(initial)),
    [products, setProducts] = useState(showProducts || Boolean(note)),
    [query, setQuery] = useState(""),
    [section, setSection] = useState(""),
    [edit, setEdit] = useState<Row | null>(null),
    [removed, setRemoved] = useState<string[]>([]),
    [tab, setTab] = useState(""),
    [message, msg] = useState(""),
    [busy, wait] = useState(false),
    [photo, setPhoto] = useState<File>(),
    [url, preview] = useState(""),
    [related, setRelated] = useState(initial.related),
    [groups, setGroups] = useState(initial.sections);
  const dialog = useRef<HTMLDialogElement>(null);
  const winter = winterId(db.sections);
  const product = edit && "product_id" in edit ? edit : null;
  const original = db.products.find(
    (x) => x.product_id === product?.product_id,
  );
  function open(row: Row | null, t = "Основное") {
    msg("");
    setPhoto(undefined);
    if (url) URL.revokeObjectURL(url);
    preview("");
    setEdit(row && "product_id" in row ? withSeasons(row, winter) : row);
    setRemoved([]);
    setTab(t);
    setGroups(db.sections);
    setRelated(db.related);
    dialog.current?.showModal();
  }
  function change(patch: Partial<Row>) {
    if (product && "season" in patch) {
      const season = patch.season?.length ? patch.season : undefined;
      const sections = winter && !season?.includes("winter")
        ? product.sections.filter(id => id !== winter) : product.sections;
      setEdit({ ...product, ...patch, season, sections });
    } else if (edit) setEdit({ ...edit, ...patch } as Row);
    msg("");
  }
  function update(i: number, patch: Partial<Product["variants"][number]>) {
    if (product)
      change({
        variants: product.variants.map((v, j) =>
          j === i ? { ...v, ...patch } : v,
        ),
      });
  }
  async function persist(data: Catalog, close = true) {
    wait(true);
    msg("");
    try {
      const r = await save(
        data,
        dialog.current?.open ? photo : undefined,
        edit ? ("path" in edit ? edit.path : edit.product_id) : undefined,
        original,
        dialog.current?.open ? removed : [],
      );
      if (r.error || !r.data) {
        msg(r.error);
        return;
      }
      setRemoved([]);
      setDb(withBases(r.data));
      if (close) {
        dialog.current?.close();
        setEdit(null);
        if (!r.data.sections.some((s) => s.id === section)) setSection("");
      } else if (edit) {
        const saved = [...r.data.pages, ...r.data.products].find(
          (x) => pathOf(x) === pathOf(edit),
        );
        if (saved) setEdit("product_id" in saved ? withSeasons(saved, winter) : saved);
        setPhoto(undefined);
      }
      msg("Сохранено");
    } catch {
      msg("Сбой соединения. Проверьте изменения перед повтором.");
    } finally {
      wait(false);
    }
  }
  function submit(close: boolean) {
    if (!edit) {
      const remaining = (keys: string[]) => keys.filter(key =>
        !key.startsWith("section:") || groups.some(s => "section:" + s.id === key));
      return persist({ ...db, sections: groups, related: related && {
        oils: remaining(related.oils), bases: remaining(related.bases),
      } }, true);
    }
    if ("path" in edit)
      return persist(
        {
          ...db,
          pages: db.pages.map((p) => (p.path === edit.path ? edit : p)),
        },
        close,
      );
    return persist(
      {
        ...db,
        products: original
          ? db.products.map((p) =>
              p.product_id === edit.product_id ? edit : p,
            )
          : [edit, ...db.products],
      },
      close,
    );
  }
  const q = query.trim().toLowerCase();
  const matches = db.products.map(p => withSeasons(p, winter)).filter(
    (p) =>
      (!note || hasNote(p, note)) &&
      matchesOil(p, q, true),
  );
  const counts = new Map<string, number>();
  for (const p of matches) {
    for (const id of new Set([...p.sections, ...(p.season ?? []).map(
      season => season === "winter" && winter ? winter : season
    )])) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const sections = [
    { id: "", name: "Все товары" },
    ...db.sections,
    ...Object.entries(tags)
      .filter(([id]) => !["new","hit"].includes(id) && !(id === "winter" && winter) && !db.sections.some(s => s.id === id))
      .map(([id, name]) => ({ id, name })),
  ];
  const rows = matches.filter(p => !section || p.sections.includes(section) ||
    p.season?.includes(section === winter ? "winter" : section));
  return (
    <div className="studio">
      <header>
        <div className="bar">
          <b className="logo">SCENTORY</b>
          <nav>
            {["Страницы", "Товары"].map((t, i) => (
              <button
                key={t}
                aria-pressed={products === !!i}
                onClick={() => {
                  setProducts(!!i);
                  setQuery("");
                  msg("");
                }}
              >
                {i ? <Package /> : <FileText />}
                {t}
              </button>
            ))}
          <Link href="/admin/orders" prefetch={false}>Заказы</Link><Link href="/admin/users" prefetch={false}>Пользователи</Link><Link href="/admin/seo" prefetch={false}>SEO · AI-аналитик</Link></nav>
          <a href="/" target="_blank">
            Витрина <ArrowUpRight />
          </a>
          <form action={logout}>
            <button title="Выйти">
              <LogOut />
            </button>
          </form>
        </div>
      </header>
      <main>
        <div className="crumb">
          scentory.ru <ChevronRight /> Кабинет владельца <span>SCENTORY</span>
        </div>
        <div className="line">
          <h1>
            {products ? "Товары" : "Страницы сайта"}{" "}
            <sup>{products ? rows.length : db.pages.length}</sup>
          </h1>
          {!products && (
            <a className="primary" href="/admin/banners">
              Баннеры
            </a>
          )}
          {products && (
            <button className="primary" onClick={() => open(blank(db.sections.find(s => s.id === section)?.id || ""))}>
              <Plus />
              Добавить товар
            </button>
          )}
        </div>
        {!edit && <div role="status">{message}</div>}
        {!products ? (
          <div className="sheet pages">
            {db.pages.map((p) => (
              <article key={p.path}>
                <button className="identity" onClick={() => open(p)}>
                  {thumb(p)}
                  <span>
                    <b>{p.name || "Без названия"}</b>
                    <small>{p.description}</small>
                  </span>
                </button>
                <a target="_blank" href={p.path}>
                  {p.path} <ArrowUpRight />
                </a>
                <button className="bordered" onClick={() => open(p, "SEO")}>
                  <Search />
                  SEO
                </button>
                <button onClick={() => open(p)}>
                  <Settings2 />
                  Настройки
                </button>
              </article>
            ))}
          </div>
        ) : (
          <>
            {db.products.filter(
              (p) =>
                p.source?.startsWith("https://souwers.ru/candlescience/") &&
                p.legacy,
            ).length < 16 && (
              <button
                className="bordered"
                disabled={busy}
                onClick={async () => {
                  wait(true);
                  try {
                    const r = await importOils();
                    if (r.data) setDb(withBases(r.data));
                    msg(r.error || "Масла добавлены в черновики");
                  } catch {
                    msg("Проверьте соединение и обновите список");
                  } finally {
                    wait(false);
                  }
                }}
              >
                Добавить 16 черновиков CandleScience
              </button>
            )}
            <div className="tools">
              {note && (
                <button
                  className="bordered"
                  onClick={() => location.assign("/admin?products=1")}
                >
                  {Object.hasOwn(terms.note, note)
                    ? "Нота «" + terms.note[note] + "»"
                    : "Нота не найдена"}{" "}
                  · {rows.length} ×
                </button>
              )}
              <label className="search">
                <Search />
                <input
                  placeholder="Название, артикул или ID"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                aria-label="Раздел"
                value={section}
                onChange={(e) => setSection(e.target.value)}
              >
                {sections.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id ? counts.get(s.id) ?? 0 : matches.length})
                  </option>
                ))}
              </select>
              <button className="bordered" onClick={() => open(null, "Разделы")}>
                <Layers />
                Разделы
              </button>
            </div>
            <div className="productWorkspace">
              <aside className="sectionRail" aria-label="Разделы товаров">
                <strong>Разделы</strong>
                {sections.map(s => (
                  <button key={s.id} type="button" aria-pressed={section === s.id}
                    onClick={() => setSection(s.id)}>
                    <span>{s.name}</span>
                    <small>{s.id ? counts.get(s.id) ?? 0 : matches.length}</small>
                  </button>
                ))}
              </aside>
            <div className="sheet">
              {!rows.length ? (
                <div className="empty">
                  <Package />
                  <h2>
                    {db.products.length
                      ? "Нет совпадений"
                      : "Добавьте первое масло"}
                  </h2>
                  <p>
                    {db.products.length
                      ? "Измените запрос или раздел."
                      : "Укажите название, обложку и фасовки. Каждая фасовка получит свой ID."}
                  </p>
                </div>
              ) : (
                rows.map((p) => (
                  <article key={p.product_id}>
                    <button className="identity" onClick={() => open(p)}>
                      {thumb(p)}
                      <span>
                        <b>{p.name || "Без названия"}</b>
                        <small>ID {p.product_id}</small>
                        <span className="collectionBadges">
                          {Object.entries(tags).map(([id,label]) =>
                            (p.sections.includes(id) || p.season?.includes(id)) &&
                              <span key={id}>{label}</span>
                          )}
                        </span>
                        <small>
                          {p.variants
                            .map((v) =>
                              packLabel(v),
                            )
                            .join(" · ")}
                        </small>
                      </span>
                    </button>
                    <b>
                      {p.variants.every((v) => v.price)
                        ? "от " +
                          money(Math.min(...p.variants.map((v) => v.price)))
                        : "Укажите цену"}
                    </b>
                    <button
                      className="switch"
                      disabled={busy}
                      aria-pressed={p.visible}
                      onClick={() =>
                        persist({
                          ...db,
                          products: db.products.map((x) =>
                            x.product_id === p.product_id ? { ...x, visible: !x.visible } : x,
                          ),
                        })
                      }
                    >
                      {p.visible ? "На витрине" : "Черновик"}
                    </button>
                    <div className="actions">
                      {!p.visible ? (
                        <a
                          title="Предпросмотр"
                          target="_blank"
                          href={"/admin/preview/" + p.product_id}
                        >
                          <ArrowUpRight />
                        </a>
                      ) : (
                        <a title="На витрине" target="_blank" href={pathOf(p)}>
                          <ArrowUpRight />
                        </a>
                      )}
                      <button
                        title="Дублировать"
                        onClick={() =>
                          open({
                            ...p,
                            legacy: undefined,
                            source: undefined,
                            visible: false,
                            product_id: crypto.randomUUID(),
                            brandName: undefined,
                            originCountry: undefined,
                            faq: undefined,
                            name: p.name + " · копия",
                            variants: p.variants.map((v) => {
                              const n = variant();
                              return {
                                ...v,
                                legacy: undefined,
                                variant_id: n.variant_id,
                                sku: n.sku,
                              };
                            }),
                          })
                        }
                      >
                        <Copy />
                      </button>
                      <button title="Редактировать" onClick={() => open(p)}>
                        <PenLine />
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
            </div>
          </>
        )}
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          setEdit(null);
          if (url) URL.revokeObjectURL(url);
        }}
        aria-label="Редактор"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit((e.nativeEvent as SubmitEvent).submitter?.id === "finish");
          }}
        >
          <div className="top">
            <h2>
              {product
                ? original
                  ? "Карточка товара"
                  : "Новый товар"
                : edit
                  ? "Настройки страницы"
                  : "Разделы каталога"}
            </h2>
            <button
              disabled={busy}
              type="button"
              aria-label="Закрыть"
              onClick={() => {
                msg("");
                dialog.current?.close();
              }}
            >
              <X />
            </button>
          </div>
          {!edit && (
            <nav>
              {["Разделы", "Смотрите также"].map(t => (
                <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>
              ))}
            </nav>
          )}
          {edit && (
            <nav>
              {[
                "Основное",
                ...(product
                  ? [
                      "Фасовки",
                      "Документы",
                      "Пирамида нот",
                      "Концентрации",
                      "Характеристики",
                    ]
                  : []),
                ...(product || ("path" in edit && (edit.path === "/candlescience" || edit.path === "/bases")) ? ["FAQ"] : []),
                "SEO",
              ].map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </nav>
          )}
          <div className="body" key={tab}>
            {!edit && tab === "Смотрите также" ? (
              <RelatedSettings groups={groups} value={related ?? { oils: ["bases"], bases: [] }} change={setRelated} />
            ) : !edit ? (
              <>
                {groups.map((s) => (
                  <div className="group" key={s.id}>
                    <input
                      aria-label="Название раздела"
                      readOnly={s.id === basesSection(db.sections)?.id}
                      value={s.name}
                      onChange={(e) =>
                        setGroups(
                          groups.map((x) =>
                            x === s ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      title="Удалить пустой раздел"
                      disabled={
                        s.id === "cs" || s.id === basesSection(db.sections)?.id ||
                        db.products.some((p) => p.sections.includes(s.id))
                      }
                      onClick={() => setGroups(groups.filter((x) => x !== s))}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="bordered"
                  onClick={() =>
                    setGroups([
                      ...groups,
                      { id: crypto.randomUUID(), name: "" },
                    ])
                  }
                >
                  <FolderPlus />
                  Добавить раздел
                </button>
              </>
            ) : tab === "FAQ" ? (
              <FaqEditor value={edit.faq} products={db.products} change={faq => change({ faq })} />
            ) : product && !["SEO", "Основное", "Фасовки"].includes(tab) ? (
              <OilFields tab={tab} p={product} change={change} />
            ) : tab === "SEO" ? (
              <>
                {edit.previousSEO && (
                  <details className="previous">
                    <summary>
                      До последней правки SEO ·{" "}
                      {new Date(edit.previousSEO.at).toLocaleString("ru-RU")}
                    </summary>
                    <p>{edit.previousSEO.title}</p>
                    <p>{edit.previousSEO.description}</p>
                    <p>{edit.previousSEO.keywords}</p>
                  </details>
                )}
                {product && (
                  <label>
                    ALT обложки
                    <input
                      placeholder="Что изображено на фото"
                      value={product.alt || ""}
                      onChange={(e) => change({ alt: e.target.value })}
                    />
                  </label>
                )}
                <div className="snippet">
                  <small>Предпросмотр поиска</small>
                  <p>{seo(edit).alternates.canonical}</p>
                  <strong>{seo(edit).title}</strong>
                  <div>{seo(edit).description}</div>
                </div>
                <label>
                  SEO Title
                  <textarea
                    rows={2}
                    placeholder={edit.name}
                    value={edit.title}
                    onChange={(e) => change({ title: e.target.value })}
                  />
                </label>
                <label>
                  SEO Description
                  <textarea
                    rows={3}
                    placeholder={edit.description}
                    value={edit.summary}
                    onChange={(e) => change({ summary: e.target.value })}
                  />
                </label>
                <label>
                  SEO Keywords
                  <textarea
                    rows={3}
                    value={edit.keywords}
                    onChange={(e) => change({ keywords: e.target.value })}
                  />
                </label>
                <label>
                  Канонический адрес
                  <input readOnly value={seo(edit).alternates.canonical} />
                </label>
              </>
            ) : tab === "Основное" ? (
              <>
                <div className="upload">
                  {thumb(edit, url)}
                  <label>
                    Обложка · до 750 КБ
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 750000) {
                          msg("Фото больше 750 КБ");
                          e.target.value = "";
                          return;
                        }
                        if (url) URL.revokeObjectURL(url);
                        setPhoto(f);
                        preview(URL.createObjectURL(f));
                        msg("");
                      }}
                    />
                  </label>
                  {(url || edit.cover) && (
                    <button
                      type="button"
                      aria-label="Убрать фото"
                      onClick={() => {
                        if (url) URL.revokeObjectURL(url);
                        preview("");
                        setPhoto(undefined);
                        change({ cover: "" });
                      }}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
                <label>
                  Название
                  <input
                    value={edit.name}
                    onChange={(e) => change({ name: e.target.value })}
                  />
                </label>
                <label>
                  Описание
                  <textarea
                    rows={4}
                    value={edit.description}
                    onChange={(e) => change({ description: e.target.value })}
                  />
                </label>
                {product ? (
                  <>
                    {!product.sections.includes("cs") && (
                      <>
                        <label>
                          Бренд (необязательно)
                          <input maxLength={100} value={productOrigin(product).brand}
                            onChange={e => change({ brandName: e.target.value })} />
                        </label>
                        <label>
                          Страна происхождения (необязательно)
                          <input maxLength={100} value={productOrigin(product).country}
                            onChange={e => change({ originCountry: e.target.value })} />
                        </label>
                      </>
                    )}
                    {product.source && (
                      <p>
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href={product.source}
                        >
                          Сверить с SOUWERS ↗
                        </a>{" "}
                        · Проверьте цены и остатки перед публикацией.
                      </p>
                    )}
                    <h3>Разделы каталога</h3>
                    <div className="chips">
                      {db.sections.filter(s=>!["new","hit",winter].includes(s.id)).map((s) => (
                        <button
                          type="button"
                          key={s.id}
                          aria-pressed={product.sections.includes(s.id)}
                          onClick={() =>
                            change({
                              sections: product.sections.includes(s.id)
                                ? product.sections.filter((id) => id !== s.id)
                                : [...product.sections, s.id],
                            })
                          }
                        >
                          {product.sections.includes(s.id) && <Check />}
                          {s.name}
                        </button>
                      ))}
                    </div>
                    <h3>Подборки</h3>
                    <div className="chips collectionControls">
                      {Object.entries(tags).map(([id, label]) => {
                        const field = id === "new" || id === "hit" ? "sections" : "season";
                        const values = product[field] ?? [];
                        const active = values.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => change({
                              [field]: active ? values.filter(v => v !== id) : [...values, id],
                            })}
                          >
                            {active && <Check />}{label}
                          </button>
                        );
                      })}
                    </div>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={product.visible}
                        onChange={(e) => change({ visible: e.target.checked })}
                      />
                      Показывать на витрине
                    </label>
                    <button
                      type="button"
                      className="bordered"
                      onClick={() => setTab("Фасовки")}
                    >
                      Указать фасовки и цены <ChevronRight />
                    </button>
                  </>
                ) : (
                  <label>
                    Адрес страницы
                    <input readOnly value={pathOf(edit)} />
                  </label>
                )}
              </>
            ) : (
              product && (
                <>
                  <p>
                    После сохранения вес закрепляется за ID. Для другого веса
                    добавьте фасовку. Удаление вступит в силу после сохранения.
                    В оформленных заказах фасовка останется.
                  </p>
                  <p id="stockHint">
                    ∞ — в наличии без ограничения остатка. Чтобы вернуть ∞, очистите поле.
                    Введите 0, если фасовка закончилась, или укажите количество упаковок.
                  </p>
                  <div className="variantScroll">
                    <table aria-label="Фасовки">
                      <thead>
                        <tr>
                          <th scope="col">Фасовка</th>
                          <th scope="col">Цена, ₽</th>
                          <th scope="col">Остаток, шт.</th>
                          <th scope="col">Артикул</th>
                          <th scope="col">ID</th>
                        </tr>
                      </thead>
                      <tbody>
                        {product.variants.map((v, i) => {
                          const saved = original?.variants.some(
                            (x) => x.variant_id === v.variant_id && (x.mg > 0 || !!x.ml),
                          );
                          return (
                            <tr key={v.variant_id}>
                              <td>
                                <span className="packMeasure">
                                  <input
                                    aria-label={v.ml !== undefined ? "Объём, мл" : "Вес, г"}
                                    type="number"
                                    step=".001"
                                    min=".001"
                                    readOnly={saved}
                                    key={v.ml !== undefined ? "ml" : "g"}
                                    defaultValue={v.ml !== undefined ? v.ml || "" : v.mg / 1000 || ""}
                                    onChange={(e) =>
                                      update(i, v.ml !== undefined ? {ml: +e.target.value} : {
                                        mg: Math.round(+e.target.value * 1000),
                                      })
                                    }
                                  />
                                  {saved ? <span>{v.ml !== undefined ? "мл" : "г"}</span> :
                                    <select aria-label="Единица фасовки" value={v.ml !== undefined ? "ml" : "g"}
                                      onChange={e => update(i, { mg: 0, ml: e.target.value === "ml" ? 0 : undefined })}>
                                      <option value="g">г</option><option value="ml">мл</option>
                                    </select>}
                                </span>
                              </td>
                              <td>
                                <input
                                  aria-label="Цена, ₽"
                                  type="number"
                                  min=".01"
                                  step=".01"
                                  defaultValue={v.price / 100 || ""}
                                  onChange={(e) =>
                                    update(i, {
                                      price: Math.round(+e.target.value * 100),
                                    })
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  aria-label="Остаток, шт."
                                  type="number"
                                  min="0"
                                  defaultValue={v.stock ?? ""}
                                  aria-describedby="stockHint"
                                  placeholder="∞"
                                  onChange={(e) =>
                                    update(i, {
                                      stock:
                                        e.target.value === ""
                                          ? null
                                          : +e.target.value,
                                    })
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  aria-label="Артикул"
                                  value={v.sku}
                                  onChange={(e) =>
                                    update(i, { sku: e.target.value })
                                  }
                                />
                              </td>
                              <td>
                                <details>
                                  <summary aria-label={"ID фасовки " + (i + 1)}>
                                    ID
                                  </summary>
                                  <small>{v.variant_id}</small>
                                </details>
                                <button
                                  className="removePack"
                                  type="button"
                                  title={product.variants.length === 1 ? "Оставьте хотя бы одну фасовку" : "Удалить фасовку"}
                                  aria-label={"Удалить фасовку " + packLabel(v)}
                                  disabled={busy || product.variants.length === 1}
                                  onClick={() => {
                                    if (original?.variants.some(x => x.variant_id === v.variant_id)) {
                                      if (!window.confirm(
                                        `Удалить фасовку «${packLabel(v)}» (${v.sku})? После сохранения она исчезнет с витрины. Оформленные заказы сохранятся.`,
                                      )) return;
                                      setRemoved(ids => [...ids, v.variant_id]);
                                    }
                                    change({ variants: product.variants.filter(x => x !== v) });
                                  }}
                                >
                                  <Trash2 />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>{" "}
                  <button
                    className="bordered"
                    type="button"
                    onClick={() =>
                      change({
                        variants: [
                          ...product.variants,
                          { ...variant(), mg: 0 },
                        ],
                      })
                    }
                  >
                    <Plus />
                    Добавить фасовку
                  </button>
                </>
              )
            )}
          </div>
          <footer>
            {product && <small>Product ID · {product.product_id}</small>}
            <div role="status">{message}</div>
            <div className="line">
              {edit && (
                <button className="bordered" disabled={busy}>
                  Сохранить
                </button>
              )}
              <button id="finish" className="primary" disabled={busy}>
                {busy ? "Сохранение…" : "Сохранить и закрыть"}
              </button>
            </div>
          </footer>
        </form>
      </dialog>
    </div>
  );
}


function RelatedSettings({ groups, value, change }: {
  groups: Catalog["sections"];
  value: NonNullable<Catalog["related"]>;
  change: (next: NonNullable<Catalog["related"]>) => void;
}) {
  const sources = { oils: "Ароматические масла", bases: "Основы и добавки" };
  const winter = winterId(groups);
  const options = [
    ...Object.entries(sources),
    ...groups.filter(s => s.id !== basesSection(groups)?.id && s.id !== winter && s.name.trim())
      .map(s => ["section:" + s.id, tags[s.id] ?? s.name]),
    ...Object.entries(tags).filter(([id]) => !["new", "hit"].includes(id))
      .map(([id, label]) => ["season:" + id, label]),
  ];
  return (
    <div className="relatedSettings">
      <p>Выберите подборки для блока «Покупают вместе» внизу карточек каждого раздела. Чтобы скрыть блок, снимите все отметки.</p>
      {(["oils", "bases"] as const).map(source => (
        <div key={source}>
          <h3>{sources[source]}</h3>
          <div className="chips">
            {options.map(([id, label]) => {
              const selected = value[source].includes(id);
              return (
                <button key={id} type="button" aria-pressed={selected} onClick={() => change({
                  ...value, [source]: selected ? value[source].filter(key => key !== id) : [...value[source], id],
                })}>
                  {selected && <Check />}{label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
