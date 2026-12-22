// Run against a standalone production build, including inside the app container.
import assert from "node:assert/strict";

const base = new URL(process.argv[2] || "http://127.0.0.1:3000");
for (const [path, method, status] of [
  ["/", "GET", 200],
  ["/", "HEAD", 200],
  ["/missing-scentory-check", "GET", 404],
]) {
  const response = await fetch(new URL(path, base), {
    method, redirect: "error", signal: AbortSignal.timeout(5000),
  });
  const headers = response.headers;
  assert.equal(response.status, status);
  assert.equal(headers.has("x-powered-by"), false);
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.match(headers.get("permissions-policy"), /camera=\(\)/);
  assert.match(headers.get("strict-transport-security"), /max-age=[1-9]\d*/);
  const csp = headers.get("content-security-policy")?.split(/;\s*/);
  for (const directive of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'self'"]) {
    assert.ok(csp?.includes(directive), directive);
  }
  if (path === "/") assert.ok(csp?.some(d => d.startsWith("img-src ") && d.split(" ").includes("https://tile.openstreetmap.org")));
  if (method === "GET" && status === 200) assert.match(await response.text(), /<main\b/);
  console.log(method, path, status, "OK");
}

// Redirects to the login page also carry the policy for the requested path.
for (const path of ["/admin", "/admin/orders", "/admin/bonuses", "/admin/users"]) {
  const response = await fetch(new URL(path, base), {
    method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000),
  });
  const policy = response.headers.get("content-security-policy") || "";
  assert.ok(policy.split(/;\s*/).includes("frame-src https://yandex.ru/map-widget/v1/"), path);
  assert.ok(policy.split(/;\s*/).some(d => d.startsWith("img-src ") && d.split(" ").includes("https://tile.openstreetmap.org")), path);
  assert.doesNotMatch(policy, /api-maps\.yandex|mc\.yandex/);
  console.log("Pickup widget CSP", path, "OK");
}
