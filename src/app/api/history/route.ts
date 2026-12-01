// Process history: sketches, whiteboard photos and earlier prompts, in date order.
import type { NextRequest } from "next/server";
import { deleteHistory, listHistory, newId, saveHistory, type HistoryEntry } from "@/lib/store";
import { handle } from "@/lib/api";

export async function GET() {
  return handle(() => listHistory());
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const b = await req.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? "")) throw new Error("Pick a date");
    if (!String(b.title ?? "").trim()) throw new Error("Add a title");
    const images: string[] = Array.isArray(b.images) ? b.images.filter((x: unknown) => typeof x === "string" && x.startsWith("data:image/")) : [];
    if (images.reduce((n, x) => n + x.length, 0) > 900_000) throw new Error("Images are too large together; add fewer per entry.");
    const e: HistoryEntry = {
      id: b.id || newId("h"),
      date: b.date,
      title: String(b.title).trim(),
      type: ["sketch", "whiteboard", "prompt", "note"].includes(b.type) ? b.type : "note",
      text: String(b.text ?? ""),
      images,
      created_at: b.created_at || new Date().toISOString(),
    };
    await saveHistory(e);
    return e;
  });
}

export async function DELETE(req: NextRequest) {
  return handle(async () => {
    await deleteHistory(req.nextUrl.searchParams.get("id") ?? "");
    return { ok: true };
  });
}
