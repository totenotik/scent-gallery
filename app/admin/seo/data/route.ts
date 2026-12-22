import { owner } from "@/app/access";
import { db } from "@/lib/orders";
import { domainName, empty, parse, merge, type Report } from "../model";
import type { NextRequest } from "next/server";

function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
const denied = () => reply({ error: "Доступ закрыт" }, 403);
const unavailable = () => reply({ error: "Хранилище SEO недоступно" }, 503);

export async function GET(req: NextRequest) {
  if (!(await owner())) return denied();
  try {
    const sql = db();
    const projects =
      await sql`select domain from shop.seo_projects order by domain`;
    const domain =
      req.nextUrl.searchParams.get("domain") ?? projects[0]?.domain;
    if (!domain)
      return reply({ domains: [], domain: "", revision: 0, report: empty });
    if (!projects.some((p) => p.domain === domain))
      return reply({ error: "Нет проекта" }, 404);
    const [row] =
      await sql`select revision,report from shop.seo_reports where domain=${domain} order by revision desc limit 1`;
    return reply({
      domains: projects.map((p) => p.domain),
      domain,
      revision: row?.revision ?? 0,
      report: row?.report ?? empty,
    });
  } catch {
    return unavailable();
  }
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (
    !(await owner()) ||
    !host ||
    (origin !== "https://" + host && origin !== "http://" + host) ||
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("x-seo") !== "1"
  )
    return denied();
  const size = Number(req.headers.get("content-length"));
  if (!size || size > 4000000)
    return reply({ error: "Файл слишком большой" }, 413);
  let payload;
  try {
    payload = await req.json();
    if (typeof payload.domain !== "string") throw Error();
    payload.domain = domainName(payload.domain);
  } catch {
    return reply({ error: "Проверьте домен" }, 400);
  }
  const { domain, action, revision, input } = payload;
  try {
    const sql = db();
    if (action === "create") {
      const result =
        await sql`insert into shop.seo_projects(domain) values(${domain}) on conflict do nothing returning domain`;
      return result.length
        ? reply({ domain })
        : reply({ error: "Домен уже существует" }, 409);
    }
    if (action !== "import" || typeof input !== "string")
      return reply({ error: "Неверный формат" }, 400);
    return await sql.begin(async (t) => {
      await t`select pg_advisory_xact_lock(hashtext(${domain}))`;
      const [project] =
        await t`select domain from shop.seo_projects where domain=${domain}`;
      if (!project) return reply({ error: "Нет проекта" }, 404);
      const [row] =
        await t`select revision,report from shop.seo_reports where domain=${domain} order by revision desc limit 1`;
      if (revision !== (row?.revision ?? 0))
        return reply(
          { error: "Данные изменились. Обновите страницу перед импортом." },
          409,
        );
      let result;
      try {
        result = merge((row?.report as Report) ?? empty, parse(input, domain));
      } catch {
        return reply({ error: "Проверьте формат файла" }, 400);
      }
      if (result.changed)
        await t`insert into shop.seo_reports(domain,revision,report) values(${domain},${revision + 1},${t.json(JSON.parse(JSON.stringify(result.report)))})`;
      return reply({
        domain,
        added: result.added,
        filled: result.filled,
        matched: result.matched,
        conflicts: result.conflicts,
      });
    });
  } catch {
    return unavailable();
  }
}
