let tokenCache: { until: number; value: string } | undefined;
let authenticating: Promise<string> | undefined;
export function client() {
  const root =
    process.env.CDEK_MODE === "live"
      ? "https://api.cdek.ru/v2"
      : "https://api.edu.cdek.ru/v2";

  async function call(path: string, options: RequestInit) {
    const response = await fetch(root + path, {
      ...options,
      signal: AbortSignal.timeout(18000),
      redirect: "error",
      cache: "no-store",
    });
    if (response.status === 401) tokenCache = undefined;
    if (!response.ok) throw Error();
    return {
      rows: await response.json(),
      total: Number(response.headers.get("x-total-elements")),
    };
  }
  async function authenticate() {
    const { rows: token } = await call("/oauth/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: process.env.CDEK_CLIENT_ID!,
        client_secret: process.env.CDEK_CLIENT_SECRET!,
      }),
    });
    if (!token.access_token) throw Error();

    tokenCache = {
      until:
        Date.now() + Math.max(0, Number(token.expires_in || 300) - 60) * 1000,
      value: token.access_token,
    };
    return tokenCache.value;
  }
  return async (path: string, payload?: object) => {
    const bearer =
      tokenCache && tokenCache.until > Date.now()
        ? tokenCache.value
        : await (authenticating ??= authenticate().finally(() => {
            authenticating = undefined;
          }));
    return call(path, {
      method: payload ? "POST" : "GET",
      body: payload ? JSON.stringify(payload) : undefined,
      headers: {
        Authorization: "Bearer " + bearer,
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
    });
  };
}
