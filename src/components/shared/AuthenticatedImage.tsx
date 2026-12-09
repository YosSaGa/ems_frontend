import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { authHeaders } from "@/api/client.ts";
import { cn } from "@/lib/utils.ts";

// [Technician report photo bug, root cause] GET /storage/files/* is
// (correctly) behind JwtAuthGuard -- it verifies an `Authorization: Bearer
// <token>` header, nothing else (see jwt-auth.guard.ts: reads
// request.headers['authorization'], no query-param/cookie fallback). A
// plain `<img src={photoUrl(key)}>` can never satisfy that: browsers do
// not attach custom headers to image requests, so every such request was
// arriving with no Authorization header at all and 401-ing -- not a stale
// URL, not a per-viewer permission gap (it failed for every viewer,
// including the technician who just uploaded the photo), and not a
// save-time bug (confirmed live: the storage key and DB row were both
// correct, `curl` with a real Bearer token returns the image fine).
//
// Fix: fetch the file through the same authenticated client every other
// request already uses (`authHeaders()`, exported from api/client.ts for
// this purpose), turn the response into a blob: URL, and point a plain
// <img> at THAT instead -- the guard stays exactly as strict as it is
// today, only the retrieval path changes.
//
// The exact same root cause affects every other `photoUrl(...)` consumer
// rendered as a plain <img src> (AttendancePage.tsx's clock-evidence
// thumbnail, MyWorkPage.tsx's check-in/check-out selfies) -- out of scope
// for this fix (scoped to technician report photos), flagged in
// PROGRESS_LOG.md rather than silently left broken elsewhere too.
export function AuthenticatedImage({
  src,
  alt,
  className,
  // A plain `<a href={photoUrl(key)} target="_blank">` around the
  // thumbnail has the exact same problem as the <img> itself -- the new
  // tab's navigation request carries no Authorization header either, so
  // "open full size" would 401 just as dead as the thumbnail did. When
  // true, clicking the image opens the SAME already-fetched blob: URL in a
  // new tab instead (valid only for this page's lifetime, which is fine --
  // it's a "view it now" affordance, not a shareable link).
  openFullSizeOnClick = false,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  openFullSizeOnClick?: boolean;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setObjectUrl(null);
    if (!src) return;

    let cancelled = false;
    let localUrl: string | null = null;

    fetch(src, { headers: authHeaders() })
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        localUrl = URL.createObjectURL(blob);
        setObjectUrl(localUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [src]);

  if (!src || failed) {
    return (
      <div className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}>
        <ImageOff className="w-4 h-4" />
      </div>
    );
  }

  if (!objectUrl) {
    return <div className={cn("bg-muted animate-pulse", className)} />;
  }

  if (openFullSizeOnClick) {
    return (
      <a href={objectUrl} target="_blank" rel="noreferrer" className="block">
        <img src={objectUrl} alt={alt} className={className} />
      </a>
    );
  }

  return <img src={objectUrl} alt={alt} className={className} />;
}
