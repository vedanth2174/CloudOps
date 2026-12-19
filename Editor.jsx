import React, { useEffect, useRef, useState } from "react";

export default function Editor({ row, close, save, statuses, levels }) {
  const dialog = useRef();
  const [error, fail] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await save(Object.fromEntries(new FormData(e.currentTarget)));
    } catch (err) {
      fail(err.message);
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => (saving ? e.preventDefault() : close())}
    >
      <form onSubmit={submit}>
        <h2>{row._id ? "Edit incident" : "New incident"}</h2>
        <label>
          Title
          <input
            name="title"
            required
            minLength={5}
            maxLength={100}
            defaultValue={row.title}
          />
        </label>
        <label>
          Service
          <input
            name="service"
            required
            maxLength={80}
            defaultValue={row.service}
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            required
            maxLength={2000}
            defaultValue={row.description}
          />
        </label>
        <label>
          Owner (optional)
          <input
            name="assignedTo"
            maxLength={80}
            defaultValue={row.assignedTo}
          />
        </label>
        <label>
          Severity
          <select name="severity" defaultValue={row.severity || "Medium"}>
            {levels.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={row.status}>
            {statuses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={saving} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={saving}>
            Save incident
          </button>
        </footer>
      </form>
    </dialog>
  );
}
