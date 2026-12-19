import React, { useEffect, useRef, useState } from "react";

export default function Editor({ row, close, save, statuses, levels }) {
  const dialog = useRef();
  const [error, fail] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    fail("");
    setFieldErrors({});
    try {
      await save(Object.fromEntries(new FormData(e.currentTarget)));
    } catch (err) {
      fail(err.message);
      setFieldErrors(
        (err.details || []).reduce((errors, issue) => {
          if (issue.field && issue.field !== "body") {
            errors[issue.field] = [...(errors[issue.field] || []), issue.message];
          }
          return errors;
        }, {}),
      );
      setSaving(false);
    }
  }
  function fieldProps(name) {
    const messages = fieldErrors[name] || [];
    return {
      "aria-invalid": messages.length ? "true" : undefined,
      "aria-describedby": messages.length ? `${name}-error` : undefined,
    };
  }
  function renderFieldError(name) {
    const messages = fieldErrors[name];
    return messages?.length ? (
      <span className="field-error" id={`${name}-error`}>
        {messages.join(" ")}
      </span>
    ) : null;
  }
  return (
    <dialog
      ref={dialog}
      className="incident-dialog"
      onCancel={(e) => (saving ? e.preventDefault() : close())}
    >
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">INCIDENT DETAILS</p>
            <h2>{row._id ? "Edit incident" : "New incident"}</h2>
            <p>Provide the details needed to coordinate a response.</p>
          </div>
          <button type="button" className="dialog-close" disabled={saving} onClick={close} aria-label="Close dialog">
            ×
          </button>
        </div>
        <label htmlFor="title">
          Title <span className="required-indicator">Required</span>
          <input
            id="title"
            name="title"
            required
            minLength={5}
            maxLength={100}
            placeholder="Briefly summarize the incident"
            defaultValue={row.title}
            {...fieldProps("title")}
          />
          {renderFieldError("title")}
        </label>
        <label htmlFor="service">
          Service <span className="required-indicator">Required</span>
          <input
            id="service"
            name="service"
            required
            maxLength={80}
            placeholder="e.g. Payments API"
            defaultValue={row.service}
            {...fieldProps("service")}
          />
          {renderFieldError("service")}
        </label>
        <label htmlFor="description">
          Description <span className="required-indicator">Required</span>
          <textarea
            id="description"
            name="description"
            required
            maxLength={2000}
            placeholder="Describe the impact and what is known so far"
            defaultValue={row.description}
            {...fieldProps("description")}
          />
          {renderFieldError("description")}
        </label>
        <label htmlFor="assignedTo">
          Assigned to <span className="optional-indicator">Optional</span>
          <input
            id="assignedTo"
            name="assignedTo"
            maxLength={80}
            placeholder="Name or team"
            defaultValue={row.assignedTo}
            {...fieldProps("assignedTo")}
          />
          {renderFieldError("assignedTo")}
        </label>
        <div className="form-row">
        <label htmlFor="severity">
          Severity
          <select id="severity" name="severity" defaultValue={row.severity || "Medium"} {...fieldProps("severity")}>
            {levels.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {renderFieldError("severity")}
        </label>
        <label htmlFor="status">
          Status
          <select id="status" name="status" defaultValue={row.status || "Open"} {...fieldProps("status")}>
            {statuses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer className="dialog-actions">
          <button type="button" disabled={saving} onClick={close}>
            Cancel
          </button>
          <button className="button button-primary" disabled={saving}>
            {saving ? "Saving…" : "Save incident"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
