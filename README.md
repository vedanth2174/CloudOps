# CloudOps

CloudOps helps a team track infrastructure incidents from the initial report through resolution. Each incident records the affected service, severity, description, status and optional owner. Engineers can search by title, service or owner, combine filters, and expand a report to see its details.

![CloudOps dashboard showing five sample incidents](screenshots/dashboard.png)

## Try it locally

Use Node.js 24 or 26 with npm and a running MongoDB server. The project was built and tested on Windows with Node.js 26.13.1. Run these commands from the repository root in PowerShell after cloning.

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run build
npm run api
```

Open [CloudOps](http://127.0.0.1:3000). Keep the API terminal open. The default configuration uses `MONGODB_URI=mongodb://127.0.0.1:27017/cloudops`. If you use a different database, change only your local `.env`. Keep credentials out of Git.

For frontend development, run `npm run dev` in a second terminal with the API running. Open the URL printed by Vite. The development server proxies API requests to Express. Rebuild with `npm run build` to update the files served by Express. Restart the API after backend edits.

### First incident

A fresh database starts empty. Select **New incident**, enter a title such as “Checkout API returning 503”, choose Critical and Open, enter Payments as the service and describe the failure. Save, filter by Critical and Open, then expand the report. Change its status to Resolved and clear the filters to find it again.

## How it works

- **React and CSS** — `main.jsx` loads incidents and derives dashboard totals and filtered results. `Editor.jsx` handles create and edit forms, including field-level feedback. `style.css` adapts the layout for smaller screens.
- **Node.js and Express** — `server.js` serves the production build and handles JSON requests. It validates submitted fields before passing changes to Mongoose.
- **MongoDB and Mongoose** — The incident schema defines field limits, allowed values and timestamps. Updates return the saved document so the client receives the new state.

## REST API

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/incidents` | List incidents, newest first. Accepts severity and status filters. |
| GET | `/api/incidents/:id` | Fetch one report |
| POST | `/api/incidents` | Create a report and return HTTP 201 |
| PATCH | `/api/incidents/:id` | Update supplied fields and return the updated report |
| DELETE | `/api/incidents/:id` | Remove a report and return the deleted record |

Example query — `GET /api/incidents?severity=Critical&status=Open`

Example POST body

```json
{
  "title": "Checkout API returning 503",
  "service": "Payments",
  "description": "Checkout requests fail during peak traffic.",
  "severity": "Critical",
  "status": "Open",
  "assignedTo": "Demo engineer"
}
```

Title, service, description and severity are required. Severity accepts Low, Medium, High or Critical. Status defaults to Open and also accepts In Progress or Resolved. Invalid input returns HTTP 400 with an error message and field details. A valid ID with no matching record returns HTTP 404.

## Verification

Run `npm test` with MongoDB available at `127.0.0.1:27017`, even if the app uses another database. The Node.js test runner and Supertest use disposable UUID-named databases and clean them up after testing.

The latest local run reported **11 passed, 0 failed**. Coverage includes rejected inputs, unchanged records after failed updates, CRUD, filter combinations, invalid and repeated filters, and newest-first ordering. These are API integration tests. The production build also passed.

### Browser checks

- Create a temporary incident, edit it, reload to check persistence, then delete it.
- Combine filters and search, verify the matching count, then clear the filters.
- Enter a whitespace-only title with otherwise valid values. Check that the form identifies the problem and preserves the remaining inputs.
- At mobile width, check that the incident cards and form fit. Use Tab and Escape to check focus and dialog behavior.

## AI-assisted development

Codex helped implement and test the initial application. I used the Code0 VS Code extension for the four changes below. The commit references identify the implementation and the checks I ran independently.

| Work | Code0 contribution | Independent check and outcome |
| --- | --- | --- |
| Mongoose upgrade follow-up · `9b76a3d` | Replaced the deprecated update option with `returnDocument: "after"` and added response assertions. | I reviewed the diff and ran the test. The warning disappeared. The PATCH response contained the original ID and updated status, and a subsequent GET confirmed persistence. |
| Input validation · `3fa6ac8` | Added field-specific errors and checks for rejected writes. | I reviewed the backend and test changes and ran the lifecycle test. Invalid creates left the collection empty and rejected patches left the saved document unchanged. |
| Query testing · `a44c7a3` | Split the lifecycle test into named cases and added a dataset with distinct timestamps. | I checked the test diff and ran the suite. All 11 tests passed, including ID, count and ordering checks. The existing filtering logic needed no changes. |
| Dashboard redesign · `11f170b` | Updated the incident table, mobile layout, filters and editor feedback. | I checked the changed files, rebuilt the app and reran all 11 API tests. The desktop dashboard displayed five records with two open, one in progress and two resolved. |

## Limits

CloudOps is a local demo without authentication or user roles. Keep it off the public internet. Incidents are entered manually. The dashboard loads the full incident list and does not provide live cloud monitoring, pagination or concurrent-edit protection.
