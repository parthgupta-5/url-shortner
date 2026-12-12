import { useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Link2,
  SlidersHorizontal,
} from "lucide-react";
import { newKey, request, type Owned } from "../links";

export function CreateForm({ onCreate }: { onCreate: (item: Owned) => void }) {
  const [advanced, setAdvanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const key = newKey();
    const days = Number(data.get("days"));
    setBusy(true);
    setError("");
    try {
      const info = await request("/api/urls", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        body: JSON.stringify({
          originalUrl: String(data.get("url")).trim(),
          alias: data.get("alias") || undefined,
          expiresAt: days
            ? new Date(Date.now() + days * 86400000).toISOString()
            : undefined,
        }),
      });
      onCreate({ ...info, key });
      form.reset();
      setAdvanced(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="composer">
      <label htmlFor="destination" className="field-label">
        Destination URL
      </label>
      <div className="input-row">
        <div className="input-wrap">
          <Link2 size={19} />
          <input
            id="destination"
            name="url"
            type="url"
            required
            maxLength={4096}
            placeholder="Paste your long URL here"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>
        <button className="primary" disabled={busy}>
          {busy ? "Shortening…" : "Shorten URL"}
          <ArrowUpRight size={17} />
        </button>
      </div>
      <button
        type="button"
        className="options"
        aria-expanded={advanced}
        onClick={() => setAdvanced(!advanced)}
      >
        <SlidersHorizontal size={14} /> Link options{" "}
        <ChevronDown
          size={13}
          style={{ transform: advanced ? "rotate(180deg)" : undefined }}
        />
      </button>
      {advanced && (
        <div className="extra">
          <label>
            Custom alias
            <input
              name="alias"
              placeholder="my-project"
              pattern="[A-Za-z0-9_\-]{3,40}"
              maxLength={40}
              title="3–40 letters, digits, underscores or hyphens"
            />
          </label>
          <label>
            Expiration
            <select name="days">
              <option value="0">Never expires</option>
              <option value="1">After 1 day</option>
              <option value="7">After 7 days</option>
              <option value="30">After 30 days</option>
            </select>
          </label>
        </div>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
    </form>
  );
}
