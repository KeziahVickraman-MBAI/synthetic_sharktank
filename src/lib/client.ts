// Browser-side helper for calling our own API routes.
export async function api<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  // Read as text first: a crashed server route can return an empty or HTML body.
  const raw = await res.text();
  let data: { error?: string } | null = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    throw new Error(`Server error (${res.status}). Check the server logs.`);
  }
  if (data === null) throw new Error(`Empty response from the server (${res.status}). Check the server logs.`);
  if (!res.ok || (data && typeof data === "object" && "error" in data)) {
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}
