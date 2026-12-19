# CloudOps
A local incident tracker for recording outages, assigning owners and following resolution. Counts cover the full log. Filter by status or severity and search by title, service or owner. Expand a record to edit, resolve or delete it.

![Sample incidents in CloudOps](dashboard.png)

## Run locally
Use Node.js 24 with npm and a local MongoDB server running on port 27017. In the project root, duplicate .env.example as .env. For a hosted database, change MONGODB_URI in .env only. Keep credentials private.

```sh
npm ci
npm run build
npm run api
```

Open http://127.0.0.1:3000 after the connection succeeds. During development, keep the API running and start npm run dev in another terminal. Open the Vite URL for hot reload.

## Design
React in main.jsx fetches the list and computes counts and filters. Editor.jsx sends form fields as JSON. Express in server.js validates field names and types. Mongoose validates lengths and enums before writing to MongoDB. Successful mutations trigger a fresh read.

- GET /api/incidents supports optional status and severity query parameters.
- POST /api/incidents accepts title (5–100 characters), service, description, severity (Low, Medium, High or Critical), optional assignedTo and status (Open, In Progress or Resolved).
- GET, PATCH and DELETE /api/incidents/:id read, partially update or remove a record.

## Verification
Run npm test with local MongoDB running. Node and Supertest create and drop a unique test database on localhost. The test covers validation, creation, status changes, filtering, deletion and missing IDs. A separate Chromium smoke check verified creation, reload, editing and deletion with sample records.

## Limits
Single-user local demo with no authentication. Keep it off the public internet. All records load at once. No automatic cloud monitoring or simultaneous edit protection.

## AI development
Codex implemented and tested the initial application. Code0 has not yet been used. Replace the following suggestions with 3–5 actual records before submission. For each, explain the task, Code0 suggestion, decision, independent check and outcome.

1. Ask Code0 to review whitespace validation. Try a five-space title and verify that no record is stored.
2. Ask for a combined filter test. Seed two incidents of different severity, query both severity and status, and inspect the returned IDs.
3. Ask for help improving network error handling. Stop the API while Vite runs, try Refresh, restart the API and confirm recovery.
