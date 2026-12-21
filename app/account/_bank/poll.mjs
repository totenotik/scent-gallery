// Run from the installed timer with bank.mjs prepended on stdin inside scentory-app.
import postgres from "postgres";
const sql = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 5 });
try {
  const config = await credentials();
  const rows =
    await sql`select id,tochka from shop.orders where tochka->>'state'='open' and not paid order by number`;
  for (const order of rows) {
    try {
      await reconcile(sql, config, order);
    } catch {
      console.error("Не удалось проверить оплату", order.id);
      process.exitCode = 1;
    }
  }
} finally {
  await sql.end();
}
