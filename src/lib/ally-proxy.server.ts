const PREFIX = "/api/public/ally/";
const UPSTREAM = "https://dlulgizhsfebyatnwfim.supabase.co/functions/v1/ally-api/";

function proxyError(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message, retryable: status >= 500 } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

// The fixed destination delegates demo-token verification to ALLY. This proxy
// never adds credentials or grants access that the upstream would reject.
export async function forwardAllyRequest(request: Request): Promise<Response> {
  const incoming = new URL(request.url);
  if (!incoming.pathname.startsWith(PREFIX)) {
    return proxyError(400, "INVALID_PATH", "Invalid family-plan API path.");
  }
  const target = new URL(UPSTREAM + incoming.pathname.slice(PREFIX.length));
  if (!target.href.startsWith(UPSTREAM)) {
    return proxyError(400, "INVALID_PATH", "Invalid family-plan API path.");
  }
  target.search = incoming.search;
  const headers = new Headers();
  for (const name of ["Content-Type", "X-Demo-Session"]) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("ALLY_TIMEOUT"));
    }, 30_000);
  });
  try {
    return await Promise.race([
      (async () => {
        const body = request.method === "POST" ? await request.arrayBuffer() : undefined;
        const upstream = await fetch(target, {
          method: request.method,
          headers,
          ...(body === undefined ? {} : { body }),
          signal: controller.signal,
          redirect: "manual",
        });
        const responseBody = await upstream.arrayBuffer();
        const responseHeaders = new Headers({ "Cache-Control": "no-store" });
        const contentType = upstream.headers.get("Content-Type");
        if (contentType !== null) responseHeaders.set("Content-Type", contentType);
        return new Response([204, 205, 304].includes(upstream.status) ? null : responseBody, {
          status: upstream.status,
          headers: responseHeaders,
        });
      })(),
      timeout,
    ]);
  } catch {
    return controller.signal.aborted
      ? proxyError(504, "UPSTREAM_TIMEOUT", "Family-plan service took too long. Please try again.")
      : proxyError(
          502,
          "UPSTREAM_UNAVAILABLE",
          "Family-plan service is unavailable. Please try again.",
        );
  } finally {
    clearTimeout(timer);
  }
}
