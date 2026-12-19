import Editor from "./Editor";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const statuses = ["Open", "In Progress", "Resolved"];
const levels = ["Critical", "High", "Medium", "Low"];
async function request(path = "", method = "GET", data) {
  const res = await fetch("/api/incidents" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Check your API connection.");
  const body = await res.json();
  if (!res.ok) throw Error(body.error);
  return body;
}
function Options({ items }) {
  return items.map((x) => <option key={x}>{x}</option>);
}
function App() {
  const [rows, setRows] = useState([]);
  const [query, search] = useState("");
  const [level, filter] = useState("");
  const [status, select] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(true);
  async function refresh() {
    wait(true);
    fail("");
    try {
      setRows(await request());
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  const [editing, edit] = useState(null);
  async function save(data) {
    await request(
      editing._id ? "/" + editing._id : "",
      editing._id ? "PATCH" : "POST",
      data,
    );
    edit(null);
    await refresh();
  }
  async function remove(row) {
    if (!confirm("Delete " + row.title + "?")) return;
    wait(true);
    try {
      await request("/" + row._id, "DELETE");
      await refresh();
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  }
  const visible = rows.filter(
    (r) =>
      (!level || r.severity === level) &&
      (!status || r.status === status) &&
      [r.title, r.service, r.assignedTo]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <main>
      <header>
        <strong>◈ CloudOps</strong>
        <button disabled={busy} onClick={refresh}>
          Refresh
        </button>
      </header>
      <section>
        <h1>Incident log</h1>
        <button className="primary" disabled={busy} onClick={() => edit({})}>
          + New incident
        </button>
      </section>
      {editing && (
        <Editor
          row={editing}
          close={() => edit(null)}
          save={save}
          statuses={statuses}
          levels={levels}
        />
      )}
      <aside>
        {["Total", ...statuses].map((s) => (
          <article key={s}>
            {s}
            <b>
              {busy
                ? "…"
                : rows.filter((r) => s === "Total" || r.status === s).length}
            </b>
          </article>
        ))}
      </aside>
      <nav>
        <input
          placeholder="Search title, service or owner"
          aria-label="Search"
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Severity filter"
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All severities</option>
          <Options items={levels} />
        </select>
        <select
          aria-label="Status filter"
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All statuses</option>
          <Options items={statuses} />
        </select>
      </nav>
      {error && <p role="alert">{error}</p>}
      {!busy && !error && !visible.length && (
        <p>
          {rows.length
            ? "No matching incidents."
            : "No incidents reported yet."}
        </p>
      )}
      {visible.map((r) => (
        <details key={r._id}>
          <summary>
            <span className={r.severity}>{r.severity}</span>
            <strong>{r.title}</strong>
            <small>{r.service}</small>
            {r.status}
          </summary>
          <p>{r.description}</p>
          <p>
            {r.assignedTo || "Unassigned"} · Reported{" "}
            {new Date(r.createdAt).toLocaleString()}
          </p>
          <footer>
            <button disabled={busy} onClick={() => edit(r)}>
              Edit
            </button>
            <button disabled={busy} onClick={() => remove(r)}>
              Delete
            </button>
          </footer>
        </details>
      ))}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
