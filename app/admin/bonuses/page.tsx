import { RuleSearch } from "./RuleSearch";
import { redirect } from "next/navigation";
import { owner, accountAdmin } from "@/app/access";
import { StaffHeader } from "@/app/account/StaffHeader";
import Sidebar from "@/app/account/Sidebar";
import { db } from "@/lib/orders";
import { catalog, read } from "@/lib/store";
import { policy } from "@/app/account/_points/data";
import { packLabel } from "@/components/packLabel";
import { termsFor } from "@/components/points";
import "../../account/cabinet.css";
export const metadata = {
  title: "Бонусная система · SCENTORY",
  robots: { index: false, follow: false },
};

async function save(form: FormData) {
  "use server";
  if (!(await owner())) redirect("/admin");
  const current = await policy();
  const data = read();
  const products = data.products.map((p) => p.product_id);
  const packs = data.products.flatMap((p) => p.variants);
  const ids = packs.map((v) => v.variant_id);
  function selected(field: string, valid: string[]) {
    return [
      ...new Set(
        form
          .getAll(field)
          .map(String)
          .filter((x) => valid.includes(x)),
      ),
    ];
  }
  const old: Record<string, number> = {};
  for (const v of packs) {
    const value = String(form.get("old-" + v.variant_id) || "").trim();
    if (!value) continue;
    if (!/^\d{1,8}([.,]\d{1,2})?$/.test(value))
      redirect("/admin/bonuses?error=price");
    old[v.variant_id] = Math.round(Number(value.replace(",", ".")) * 100);
  }
  const rules = {
    products: selected("product", products),
    sections: selected(
      "section",
      data.sections.map((s) => s.id),
    ),
    variants: selected("variant", ids),
    old,
  };
  const author = (await accountAdmin())?.id || "owner";
  const sql = db();
  const ok = await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(930491)`;
    const [r] =
      await t`select version from shop.reward_rules order by version desc limit 1`;
    if (
      r.version !== current.version ||
      r.version !== form.get("version") ||
      String(data.revision) !== form.get("catalog")
    )
      return false;
    await t`insert into shop.reward_rules(author,rules) values(${author},${t.json(rules)})`;
    return true;
  });
  redirect("/admin/bonuses?" + (ok ? "saved=1" : "error=version"));
}
export default async function Bonuses({
  searchParams,
}: PageProps<"/admin/bonuses">) {
  if (!(await owner())) redirect("/admin");
  const { version, rules } = await policy(),
    data = await catalog(),
    q = await searchParams;
  const issues =
    await db()`select number,id from shop.orders where reward is not null and tochka->>'state' in ('partial','review','refunded') order by number desc limit 50`;
  return (
    <>
      <StaffHeader />
      <main className="cab staff">
        <Sidebar
          staff
          active="bonuses"
          adminEmail={(await accountAdmin())?.email}
        />
        <section className="acbody">
          <h1>Бонусная система</h1>
          {q.saved && <p role="status">Правила сохранены · версия {version}</p>}
          {q.error && (
            <p role="alert">
              {q.error === "price"
                ? "Проверьте старую цену."
                : "Данные изменились. Проверьте правила повторно."}
            </p>
          )}
          {issues.length > 0 && (
            <div className="sheet">
              <h2>Сверка с Точкой</h2>
              {issues.map((o) => (
                <a key={o.id} href={"/admin/orders?id=" + o.id}>
                  Заказ №{o.number} ·{" "}
                </a>
              ))}
            </div>
          )}
          <form className="sheet rules" action={save}>
            <input type="hidden" name="version" value={version} />
            <input type="hidden" name="catalog" value={data.revision} />
            <h2>Исключения · 1% вместо 2%</h2>
            <p>
              Отметьте раздел, товар или отдельную фасовку. Чтобы включить
              акцию, укажите старую цену выше текущей. Условия оформленных
              заказов сохраняются.
            </p>
            <details>
              <summary>Разделы и бренды</summary>
              {data.sections.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    name="section"
                    value={s.id}
                    defaultChecked={rules.sections.includes(s.id)}
                  />
                  {s.name}
                </label>
              ))}
            </details>
            <RuleSearch
              rows={data.products.map((p) => ({
                id: p.product_id,
                text: [p.name, ...p.variants.map((v) => v.sku)].join(" "),
                fields: (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        name="product"
                        value={p.product_id}
                        defaultChecked={rules.products.includes(p.product_id)}
                      />
                      {p.name}
                      {!p.visible ? " · скрыт" : ""}
                    </label>
                    <details>
                      <summary>Фасовки и акции</summary>
                      {p.variants.map((v) => (
                        <div key={v.variant_id} className="sEntry">
                          <label>
                            <input
                              type="checkbox"
                              name="variant"
                              value={v.variant_id}
                              defaultChecked={rules.variants.includes(
                                v.variant_id,
                              )}
                            />
                            {packLabel(v)} · {v.price / 100} ₽ ·{" "}
                            {termsFor(rules, p, v).rate / 100}%
                          </label>
                          <label>
                            Старая цена, ₽
                            <input
                              type="number"
                              step=".01"
                              min="0"
                              name={"old-" + v.variant_id}
                              defaultValue={
                                rules.old[v.variant_id]
                                  ? rules.old[v.variant_id] / 100
                                  : ""
                              }
                            />
                          </label>
                        </div>
                      ))}
                    </details>
                  </>
                ),
              }))}
            />
            <button>Сохранить правила</button>
          </form>
        </section>
      </main>
    </>
  );
}
