// Run from the installed timer with bank.mjs prepended on stdin inside scentory-app.
import postgres from "postgres";
const sql = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 5 });
try {
  const config = await credentials();
  const rows =
    await sql`select id,tochka from shop.orders where (tochka->>'state'='open' and not paid)
    or (reward is not null and tochka->>'state'='partial' and checked_at<now()-interval '12 hours')
    or (reward is not null and paid and tochka->>'state'='paid' and (
      checked_at is null or checked_at<now()-interval '12 hours'
      or (completed_at<=now()-interval '14 days' and checked_at<completed_at+interval '14 days')))
    order by checked_at nulls first,number limit 100`;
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
