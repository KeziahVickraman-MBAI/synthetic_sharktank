// Browser-side helper for calling our own API routes.
export async function api<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok || (data && typeof data === "object" && "error" in data)) {
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}
