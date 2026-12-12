import { useEffect, useState } from "react";
import {
  Github,
  ArrowUpRight,
  Sun,
  Moon,
  Link2,
  Trash2,
  MousePointer2,
  RefreshCw,
} from "lucide-react";
import { CreateForm } from "./components/CreateForm";
import { CopyButton, Result } from "./components/LinkActions";
import { historyKey, readHistory, request, type Owned } from "./links";

const github = "https://github.com/parthgupta-5/url-shortner";
export default function App() {
  const [theme, setTheme] = useState(
    document.documentElement.dataset.theme || "light",
  );
  const [links, setLinks] = useState(readHistory);
  const [result, setResult] = useState<Owned | null>(null);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  function save(items: Owned[]) {
    try {
      localStorage.setItem(historyKey, JSON.stringify(items));
    } catch {
      setNotice(
        "Browser storage is unavailable. Keep this tab open to manage these links.",
      );
    }
    setLinks(items);
  }
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === historyKey) setLinks(readHistory());
    };
    const focus = () => setRefresh((v) => v + 1);
    window.addEventListener("storage", sync);
    window.addEventListener("focus", focus);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", focus);
    };
  }, []);
  useEffect(() => {
    let active = true;
    async function update() {
      const items = readHistory();
      if (!items.length) return;
      setLoading(true);
      let failed = false;
      const refreshed = new Map<string, Owned | null>();
      for (let i = 0; i < items.length && active; i += 5) {
        await Promise.all(
          items.slice(i, i + 5).map(async (item) => {
            try {
              refreshed.set(item.key, {
                ...(await request(
                  "/api/urls/" + encodeURIComponent(item.shortCode) + "/stats",
                )),
                key: item.key,
              });
            } catch (err) {
              if ((err as { status?: number }).status === 404)
                refreshed.set(item.key, null);
              else failed = true;
            }
          }),
        );
      }
      if (active) {
        save(
          readHistory().flatMap((item) =>
            refreshed.has(item.key) ? refreshed.get(item.key) || [] : item,
          ),
        );
        setLoading(false);
        if (failed) setNotice("Some statistics could not be refreshed.");
      }
    }
    void update();
    return () => {
      active = false;
    };
  }, [refresh]);
  async function remove(item: Owned) {
    try {
      await request("/api/urls/" + item.shortCode, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + item.key },
      });
      save(
        (readHistory().length ? readHistory() : links).filter(
          (x) => x.key !== item.key,
        ),
      );
      if (result?.key === item.key) setResult(null);
      setConfirm("");
      setNotice("Link deleted.");
    } catch (err) {
      setNotice((err as Error).message);
    }
  }
  function toggle() {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem("shorten.theme", next);
    } catch {
      /* The theme still applies to this tab. */
    }
  }
  return (
    <>
      <header>
        <nav className="shell flex items-center justify-between">
          <a href="#main" className="brand">
            Shorten.
          </a>
          <div className="nav-actions">
            <a href={github} target="_blank" rel="noreferrer">
              <Github size={16} /> GitHub <ArrowUpRight size={12} />
            </a>
            <span className="divider" />
            <button
              onClick={toggle}
              aria-label={
                "Switch to " + (theme === "light" ? "dark" : "light") + " mode"
              }
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </nav>
      </header>
      <main id="main" className="shell">
        <section className="hero">
          <div>
            <h1>
              Long links.
              <br />
              <span>Made short.</span>
            </h1>
            <p>
              Turn long URLs into simple, shareable links.
              <br className="desktop-break" /> Customize, track, and manage them
              in one place.
            </p>
          </div>
          <img
            src="/links.png"
            alt=""
            className="art"
            width="820"
            height="520"
          />
        </section>
        <CreateForm
          onCreate={(item) => {
            setNotice("");
            save([item, ...(readHistory().length ? readHistory() : links)]);
            setResult(item);
          }}
        />
        {result && <Result key={result.key} link={result} />}
        <section className="history">
          <div className="section-head">
            <h2>
              Recent links <span>{links.length}</span>
            </h2>
            {links.length > 0 && (
              <button
                className="action"
                onClick={() => setRefresh((v) => v + 1)}
                disabled={loading}
              >
                <RefreshCw size={14} />
                {loading ? "Refreshing…" : "Refresh"}
              </button>
            )}
          </div>
          {links.length === 0 ? (
            <div className="empty">
              <div className="icon-box">
                <Link2 size={24} />
              </div>
              <div>
                <strong>No links yet</strong>
                <p>Your shortened links will appear here.</p>
              </div>
            </div>
          ) : (
            <ul>
              {links.map((item) => (
                <li key={item.key}>
                  <div className="link-detail">
                    <a href={item.shortUrl} target="_blank" rel="noreferrer">
                      {item.shortUrl.replace(/^https?:\/\//, "")}{" "}
                      <ArrowUpRight size={13} />
                    </a>
                    <p title={item.originalUrl}>{item.originalUrl}</p>
                    <small>
                      {new Date(item.createdAt).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                      {item.expiresAt &&
                        " · " +
                          (Date.parse(item.expiresAt) <= Date.now()
                            ? "Expired"
                            : "Expires " +
                              new Date(item.expiresAt).toLocaleDateString())}
                    </small>
                  </div>
                  <span className="clicks">
                    <MousePointer2 size={13} />
                    {item.clicks} clicks
                  </span>
                  <div className="row-actions">
                    <CopyButton url={item.shortUrl} />
                    {confirm === item.key ? (
                      <>
                        <button className="action" onClick={() => remove(item)}>
                          Delete link
                        </button>
                        <button
                          className="action"
                          onClick={() => setConfirm("")}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        className="action"
                        aria-label={"Delete " + item.shortCode}
                        onClick={() => setConfirm(item.key)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
        </section>
      </main>
      <footer className="shell">
        <span>© {new Date().getFullYear()} Shorten.</span>
        <a href={github} target="_blank" rel="noreferrer">
          Source code <ArrowUpRight size={13} />
        </a>
      </footer>
    </>
  );
}
