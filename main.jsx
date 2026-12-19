import Editor from "./Editor";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const statuses = ["Open", "In Progress", "Resolved"];
const levels = ["Critical", "High", "Medium", "Low"];

function Icon({ name, size = 18 }) {
  const paths = {
    cloud: (
      <path d="M7.5 18h9a4.5 4.5 0 0 0 .4-9A6 6 0 0 0 5.4 8.4 4.8 4.8 0 0 0 7.5 18Z" />
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5" />
        <path d="M4.8 9A7 7 0 0 1 17 6l3 6M4 17v-5h5" />
        <path d="M19.2 15A7 7 0 0 1 7 18l-3-6" />
      </>
    ),
    plus: <path d="M12 5v14m-7-7h14" />,
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4 4" />
      </>
    ),
    total: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M8 9h8M8 13h8M8 17h4" />
      </>
    ),
    open: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 8v4l2.5 1.5" />
      </>
    ),
    progress: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5a8.5 8.5 0 0 1 0 17" />
      </>
    ),
    resolved: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m8 12 2.5 2.5L16 9" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

async function request(path = "", method = "GET", data) {
  const res = await fetch("/api/incidents" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Check your API connection.");
  const body = await res.json();
  if (!res.ok) {
    const error = new Error(body.error || "Request failed.");
    error.details = body.details || [];
    throw error;
  }
  return body;
}

function Options({ items }) {
  return items.map((item) => (
    <option key={item} value={item}>
      {item}
    </option>
  ));
}

function App() {
  const [rows, setRows] = useState([]);
  const [query, search] = useState("");
  const [level, filter] = useState("");
  const [status, select] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(true);
  const [editing, edit] = useState(null);

  async function refresh() {
    wait(true);
    fail("");
    try {
      setRows(await request());
    } catch (requestError) {
      fail(requestError.message);
    } finally {
      wait(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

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
    } catch (requestError) {
      fail(requestError.message);
      wait(false);
    }
  }

  const visible = rows.filter(
    (row) =>
      (!level || row.severity === level) &&
      (!status || row.status === status) &&
      [row.title, row.service, row.assignedTo]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const clearFilters = () => {
    search("");
    filter("");
    select("");
  };

  const metrics = [
    { label: "Total incidents", icon: "total", count: rows.length },
    {
      label: "Open",
      icon: "open",
      count: rows.filter((row) => row.status === "Open").length,
    },
    {
      label: "In progress",
      icon: "progress",
      count: rows.filter((row) => row.status === "In Progress").length,
    },
    {
      label: "Resolved",
      icon: "resolved",
      count: rows.filter((row) => row.status === "Resolved").length,
    },
  ];

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="CloudOps home">
          <span className="brand-mark">
            <Icon name="cloud" size={23} />
          </span>
          <span className="brand-copy">
            <strong>CloudOps</strong>
            <span>Infrastructure Incident Management</span>
          </span>
        </a>
        <button className="button button-secondary refresh-button" disabled={busy} onClick={refresh}>
          <Icon name="refresh" />
          Refresh
        </button>
      </header>

      <section className="page-heading" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">OPERATIONS</p>
          <h1 id="page-title">Incident log</h1>
          <p className="page-description">
            Monitor and manage service incidents across your infrastructure.
          </p>
        </div>
        <button
          className="button button-primary"
          disabled={busy}
          onClick={() => edit({})}
        >
          <Icon name="plus" />
          New incident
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

      <section className="metrics" aria-label="Incident statistics">
        {metrics.map((metric, index) => (
          <article className={`metric-card metric-${index}`} key={metric.label}>
            <div className="metric-topline">
              <span>{metric.label}</span>
              <span className="metric-icon">
                <Icon name={metric.icon} size={19} />
              </span>
            </div>
            <strong className="metric-value">
              {busy ? "—" : metric.count}
            </strong>
          </article>
        ))}
      </section>

      <section className="incident-panel" aria-labelledby="list-title">
        <div className="panel-heading">
          <div>
            <h2 id="list-title">All incidents</h2>
            <p>Review and update reported incidents.</p>
          </div>
          <span className="match-count" aria-live="polite">
            {busy ? "Loading incidents…" : `${visible.length} matching incidents`}
          </span>
        </div>

        <div className="filter-bar">
          <label className="search-field">
            <Icon name="search" />
            <input
              value={query}
              placeholder="Search title, service or owner"
              aria-label="Search incidents by title, service or owner"
              onChange={(event) => search(event.target.value)}
            />
          </label>
          <label className="select-field">
            <span className="visually-hidden">Filter by severity</span>
            <select
              aria-label="Severity filter"
              value={level}
              onChange={(event) => filter(event.target.value)}
            >
              <option value="">All severities</option>
              <Options items={levels} />
            </select>
          </label>
          <label className="select-field">
            <span className="visually-hidden">Filter by status</span>
            <select
              aria-label="Status filter"
              value={status}
              onChange={(event) => select(event.target.value)}
            >
              <option value="">All statuses</option>
              <Options items={statuses} />
            </select>
          </label>
          <button className="button button-clear" onClick={clearFilters}>
            Clear filters
          </button>
        </div>

        {error && <p className="page-error" role="alert">{error}</p>}

        <div className="table-scroll">
          <table className="incident-table">
            <thead>
              <tr>
                <th scope="col">Severity</th>
                <th scope="col">Incident</th>
                <th scope="col">Service</th>
                <th scope="col">Assigned to</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {!busy && !error && !visible.length ? (
                <tr>
                  <td className="empty-state" colSpan="6">
                    {rows.length
                      ? "No matching incidents. Try adjusting or clearing your filters."
                      : "No incidents reported yet."}
                  </td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row._id}>
                    <td data-label="Severity">
                      <span className={`severity-badge severity-${row.severity.toLowerCase()}`}>
                        {row.severity}
                      </span>
                    </td>
                    <td data-label="Incident" className="incident-title-cell">
                      <details className="incident-disclosure">
                        <summary>
                          <span className="chevron"><Icon name="chevron" size={16} /></span>
                          <span className="incident-title-content">
                            <strong>{row.title}</strong>
                            <time dateTime={row.createdAt}>
                              Created {new Date(row.createdAt).toLocaleString()}
                            </time>
                          </span>
                        </summary>
                        <div className="incident-description">
                          {row.description}
                        </div>
                      </details>
                    </td>
                    <td data-label="Service">{row.service}</td>
                    <td data-label="Assigned to">{row.assignedTo || "Unassigned"}</td>
                    <td data-label="Status">
                      <span className={`status-badge status-${row.status.toLowerCase().replaceAll(" ", "-")}`}>
                        <span className="status-dot" />
                        {row.status}
                      </span>
                    </td>
                    <td data-label="Actions" className="actions-cell">
                      <button className="button button-row" disabled={busy} onClick={() => edit(row)}>
                        Edit
                      </button>
                      <button className="button button-row button-danger" disabled={busy} onClick={() => remove(row)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      <footer className="app-footer">CloudOps incident management</footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
