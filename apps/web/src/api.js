export async function request(
  path,
  method = "GET",
  body,
  timeoutMs = 15000,
  extraHeaders = {},
) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(method === "GET" ? {} : { "Content-Type": "application/json" }),
      ...extraHeaders,
    },
    body: method === "GET" ? undefined : JSON.stringify(body || {}),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Request failed");
  return data;
}
