import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
const modes = ["Ask", "Summary", "Compare", "Gaps"];
const pages = ["Workspace", "Library", "History", "Evaluation"];
const icons = ["◫", "▤", "◷", "▥"];
function landscape() {
  return (
    <svg viewBox="0 0 420 180" aria-hidden="true">
      <circle cx="265" cy="67" r="44" fill="#df9565" />
      {Array.from({ length: 57 }, (_, i) => (
        <path
          key={i}
          fill="none"
          stroke="#276054"
          strokeWidth=".9"
          d={
            "M0 180 " +
            Array.from({ length: 211 }, (_, j) => {
              let x = 2 * j;
              return (
                "L" +
                x +
                " " +
                (142 +
                  1.62 * i -
                  75 * Math.exp(-(((x - 130 - i * 0.45) / 78) ** 2)) -
                  63 * Math.exp(-(((x - 360 + i * 0.9) / 64) ** 2)) +
                  6 * Math.sin(x / 30 + i * 0.12) +
                  1.4 * Math.sin(x / 6 + i * 0.15))
              );
            }).join(" ")
          }
        />
      ))}
    </svg>
  );
}
function App() {
  const [session, set] = state(
      JSON.parse(sessionStorage.getItem("session") || "null"),
    ),
    [email, E] = state(""),
    [pw, P] = state(""),
    [reg, R] = state(true);
  const [page, go] = state(0),
    [papers, lib] = state<any[]>([]),
    [ids, select] = state<string[]>([]),
    [mode, M] = state("Ask"),
    [q, Q] = state(""),
    [history, H] = state<any[]>([]),
    [entry, A] = state<any>(null),
    [error, err] = state(""),
    [busy, B] = state(""),
    [health, S] = state<any>({}),
    [ref, F] = state<any>(null);
  async function api(path: string, body?: any, method?: string) {
    const form = body instanceof FormData;
    const r = await fetch("/api/" + path, {
      method: method || (body ? "POST" : "GET"),
      headers: {
        Authorization: "Bearer " + session?.token,
        ...(form ? {} : { "Content-Type": "application/json" }),
      },
      body: form ? body : JSON.stringify(body),
    });
    const v = await r.json();
    if (!r.ok) throw Error(v.message || "Request failed");
    return v;
  }
  async function run(label: string, fn: () => Promise<any>) {
    err("");
    B(label);
    try {
      await fn();
    } catch (e: any) {
      err(e.message);
    } finally {
      B("");
    }
  }
  async function refresh() {
    lib(await api("papers"));
    H(await api("history"));
    S(await api("health"));
  }
  useEffect(() => {
    if (session) run("Loading workspace", refresh);
  }, [session]);
  function logout() {
    sessionStorage.clear();
    location.reload();
  }
  async function upload(files: File[]) {
    await run("Indexing papers", async () => {
      for (const file of files) {
        let body = new FormData();
        body.append("file", file);
        const result = await api("papers", body);
        select((old) => [result.id, ...old].slice(0, 5));
        lib(await api("papers"));
      }
      A(null);
    });
  }
  function toggle(id: string) {
    select(
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-5),
    );
  }
  const uploadButton = (
    <label className="primary">
      ＋ Upload PDF
      <input
        hidden
        type="file"
        multiple
        accept=".pdf"
        disabled={!!busy}
        onChange={(e) => {
          upload(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
    </label>
  );
  const brand = (
    <div className="brand">
      <b>✳</b> ResearchMind
    </div>
  );
  const status = <div role="status">{busy || error}</div>;
  if (!session)
    return (
      <div className="login">
        <div className="cover">
          {brand}
          <h1>
            Read closely.
            <br />
            <i>Ask better questions.</i>
          </h1>
          <p>
            Explore research papers with the source passages always in view.
          </p>
          {landscape()}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run("Opening workspace", async () => {
              const s = await api("session", {
                email,
                password: pw,
                register: reg,
              });
              sessionStorage.setItem("session", JSON.stringify(s));
              set(s);
            });
          }}
        >
          <h2>{reg ? "Create your workspace" : "Welcome back"}</h2>
          <p>Use an email and password for this installation.</p>
          <label>
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => E(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              value={pw}
              onChange={(e) => P(e.target.value)}
            />
          </label>
          <button className="primary" disabled={!!busy}>
            {reg ? "Create account" : "Sign in"} →
          </button>
          {status}
          <button type="button" onClick={() => R(!reg)}>
            {reg ? "Already registered? Sign in" : "Create an account"}
          </button>
        </form>
      </div>
    );
  const collection = (
    <section>
      <header>
        <h3>Sources · {papers.length}</h3>
        {uploadButton}
      </header>
      {papers.length === 0 ? (
        <p>Upload searchable PDFs up to 10 MB each.</p>
      ) : (
        papers.map((p) => (
          <div className="paper" key={p.id}>
            <label>
              <input
                type="checkbox"
                checked={ids.includes(p.id)}
                onChange={() => toggle(p.id)}
              />
              {p.name}
            </label>
            <small>{p.pages} pp.</small>
            {page === 1 && (
              <button
                onClick={() =>
                  confirm("Delete paper and related chats?") &&
                  run("Removing", async () => {
                    await api("papers/" + p.id, undefined, "DELETE");
                    select(ids.filter((x) => x !== p.id));
                    A(null);
                    await refresh();
                  })
                }
              >
                Delete
              </button>
            )}
          </div>
        ))
      )}
    </section>
  );
  return (
    <div className="shell">
      <aside>
        {brand}
        {pages.map((x, i) => (
          <button
            key={x}
            className={page === i ? "active" : ""}
            onClick={() => go(i)}
          >
            {icons[i]}　{x}
          </button>
        ))}
        <footer>
          {session.email}
          <button onClick={logout}>Sign out ↗</button>
        </footer>
      </aside>
      <main>
        <header>
          <h2>{pages[page]}</h2>
          <small className="pill">
            {health.local ? "Local · SmolLM2" : health.llm
              ? "OpenAI · passages sent for generation"
              : "Local · exact excerpts"}{" "}
            / {health.dense ? "Hybrid" : "Keyword"}
          </small>
        </header>
        {status}
        {page === 0 && (
          <>
            <div
              className="hero"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                upload(Array.from(e.dataTransfer.files));
              }}
            >
              <div>
                <small>RESEARCH DESK</small>
                <h1>
                  {papers.length ? "Explore your papers" : "Start with a paper"}
                </h1>
                <p>
                  {papers.length
                    ? "Select up to five sources for your next question."
                    : "Drop PDFs here or upload them below."}
                </p>
              </div>
              {landscape()}
            </div>
            {collection}
            <section>
              <nav>
                {modes.map((x) => (
                  <button
                    key={x}
                    className={mode === x ? "on" : ""}
                    onClick={() => M(x)}
                  >
                    {x}
                  </button>
                ))}
              </nav>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run("Retrieving evidence…", async () => {
                    const a = await api("ask", { ids, mode, query: q.trim() });
                    A(a);
                    H([a, ...history]);
                    Q("");
                  });
                }}
              >
                <textarea
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                  maxLength={1500}
                  placeholder={
                    mode === "Ask"
                      ? "What methods did the authors use?"
                      : "Optional focus, e.g. dataset size"
                  }
                />
                <header>
                  <small>
                    {ids.length} selected ·{" "}
                    {health.llm
                      ? "Check claims against sources"
                      : "Excerpts only. Enable a model for synthesis."}
                  </small>
                  <button
                    className="primary"
                    disabled={
                      !!busy ||
                      ids.length < (mode === "Compare" ? 2 : 1) ||
                      (mode === "Ask" && !q.trim())
                    }
                  >
                    {mode === "Ask"
                      ? "Ask"
                      : mode === "Gaps"
                        ? "Explore gaps"
                        : mode}{" "}
                    ↑
                  </button>
                </header>
              </form>
            </section>
            {entry && (
              <section>
                <header>
                  <h3>{entry.query || entry.mode}</h3>
                  <button
                    onClick={() =>
                      navigator.clipboard.writeText(
                        entry.lines
                          .map(
                            (l: any) =>
                              l.text +
                              " (" +
                              entry.refs[l.source - 1].doc +
                              ", p. " +
                              entry.refs[l.source - 1].page +
                              ")",
                          )
                          .join("\n"),
                      )
                    }
                  >
                    Copy
                  </button>
                </header>
                <small>
                  {entry.llm ? "Generated · verify claims" : "Source excerpts"}{" "}
                  · {entry.ms} ms
                </small>
                {!entry.lines.length && (
                  <p>Insufficient evidence in the selected papers.</p>
                )}
                {entry.lines.map((l: any, i: number) => {
                  const r = entry.refs[l.source - 1];
                  return (
                    <article key={i}>
                      {l.text}{entry.local && <details><summary>Check source text</summary>{l.quote}</details>}
                      <button className="cite" onClick={() => F(r)}>
                        {r.doc} · p. {r.page} ↗
                      </button>
                    </article>
                  );
                })}
                <details>
                  <summary>Retrieved passages and workflow</summary>
                  <p>{entry.trace.join(" → ")}</p>
                  {entry.refs.map((r: any, i: number) => (
                    <button key={i} onClick={() => F(r)}>
                      {r.doc} · p. {r.page}
                    </button>
                  ))}
                </details>
              </section>
            )}
          </>
        )}
        {page === 1 && collection}
        {page === 2 && (
          <section>
            <h3>Recent questions</h3>
            {history.map((a) => (
              <button
                className="row"
                key={a.id}
                onClick={() => {
                  A(a);
                  go(0);
                  select(a.ids);
                  M(a.mode);
                }}
              >
                {a.mode} · {a.query || "All topics"} ↗
              </button>
            ))}
            {!history.length && <p>Ask your first question in Workspace.</p>}
          </section>
        )}
        {page === 3 && (
          <section>
            <h3>Latest runs</h3>
            <p>
              Source counts track linked passages. Review each claim
              for meaning.
            </p>
            <table>
              <thead>
                <tr>
                  {["Task", "Latency", "Sources linked", "Tokens"].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((a) => (
                  <tr key={a.id}>
                    <td>{a.mode}</td>
                    <td>{a.ms} ms</td>
                    <td>{a.lines.length}</td>
                    <td>{a.tokens || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!history.length && <p>No runs recorded yet.</p>}
          </section>
        )}
        {ref && (
          <div className="shade" onClick={() => F(null)}>
            <section onClick={(e) => e.stopPropagation()}>
              <header>
                <h3>
                  {ref.doc} · page {ref.page}
                </h3>
                <button onClick={() => F(null)}>Close ×</button>
              </header>
              <article>{ref.text}</article>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
