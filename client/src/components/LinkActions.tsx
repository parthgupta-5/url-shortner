import { useEffect, useState } from "react";
import { Copy, Check, ArrowUpRight, QrCode, Download } from "lucide-react";
import type { Owned } from "../links";
export function CopyButton({ url }: { url: string }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (status) {
      const timer = setTimeout(() => setStatus(""), 2200);
      return () => clearTimeout(timer);
    }
  }, [status]);
  return (
    <button
      type="button"
      className="action"
      aria-label={"Copy " + url}
      title="Copy short URL"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setStatus("Copied");
        } catch {
          setStatus("Copy manually");
        }
      }}
    >
      {status === "Copied" ? <Check size={15} /> : <Copy size={15} />}
      <span aria-live="polite">{status}</span>
    </button>
  );
}
export function Result({ link }: { link: Owned }) {
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  return (
    <section className="result">
      <small role="status">
        <Check size={14} /> Link created
      </small>
      <a
        className="result-url"
        href={link.shortUrl}
        target="_blank"
        rel="noreferrer"
      >
        {link.shortUrl}
        <ArrowUpRight size={18} />
      </a>
      <div className="flex items-center gap-3">
        <CopyButton url={link.shortUrl} />
        <button
          className="action"
          onClick={async () => {
            try {
              if (qr) setQr("");
              else
                setQr(
                  await (
                    await import("qrcode")
                  ).toDataURL(link.shortUrl, { width: 480, margin: 4 }),
                );
            } catch {
              setError("Could not generate QR code.");
            }
          }}
        >
          <QrCode size={16} /> QR code
        </button>
      </div>
      {qr && (
        <div className="qr">
          <img
            src={qr}
            width="132"
            height="132"
            alt="QR code for your short URL"
          />
          <a download={link.shortCode + ".png"} href={qr}>
            <Download size={15} /> Download PNG
          </a>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
