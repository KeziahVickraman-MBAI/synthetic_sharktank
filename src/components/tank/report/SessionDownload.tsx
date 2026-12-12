"use client";
// A download link for a file built from the session (/api/tank/export, /api/tank/plan).
// The link fetches the file with POST, carrying this browser's copy of the session, so it works on a
// host whose server instances do not share storage (Vercel without Redis), where a plain GET can
// land on an instance that has never seen the session. The href stays a working GET as a fallback
// (no script yet, or the POST failed), so the link still behaves as a link.
import { useState } from "react";
import { saveFile, tankFile } from "@/lib/tank/clientSession";
import type { TankSession } from "@/lib/tank/types";

type Props = Omit<React.ComponentProps<"a">, "href" | "download" | "onClick"> & {
  session: TankSession;
  /** "export" with {kind}, or "plan" with {view}. */
  endpoint: "export" | "plan";
  params: Record<string, string>;
  /** Used when the server does not name the file. */
  filename: string;
};

export const sessionFileUrl = (endpoint: "export" | "plan", id: string, params: Record<string, string>) =>
  `/api/tank/${endpoint}?${new URLSearchParams({ id, ...params, ...(endpoint === "plan" ? { download: "1" } : {}) }).toString()}`;

export default function SessionDownload({ session, endpoint, params, filename, children, ...rest }: Props) {
  const [busy, setBusy] = useState(false);
  const href = sessionFileUrl(endpoint, session.id, params);
  return (
    <a
      {...rest}
      href={href}
      download
      aria-busy={busy || undefined}
      onClick={async (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let the browser handle modified clicks
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
          saveFile(await tankFile(`/api/tank/${endpoint}`, { id: session.id, ...params, ...(endpoint === "plan" ? { download: true } : {}) }, session), filename);
        } catch {
          window.location.href = href; // the plain GET, as before
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
    </a>
  );
}
