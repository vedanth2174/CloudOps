import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { app } from "./server.js";

const base = "/api/incidents";
const data = {
  title: "Queue outage",
  service: "Workers",
  severity: "High",
  description: "Jobs stalled",
};

async function isolatedApi(t) {
  t.after(async () => {
    try {
      if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });
  await mongoose.connect(`mongodb://127.0.0.1:27017/test_${randomUUID()}`);
  return { api: request(app), Incident: mongoose.model("Incident") };
}

test("incident creation rejects invalid input without writing records", async (t) => {
  const { api, Incident } = await isolatedApi(t);
  const assertRejectedCreate = async (payload) => {
    await api.post(base).send(payload).expect(400);
    assert.equal(await Incident.countDocuments(), 0);
  };
  await assertRejectedCreate({ ...data, title: " " });
  await assertRejectedCreate({ ...data, service: " \t " });
  await assertRejectedCreate({ ...data, title: "Tiny" });
  await assertRejectedCreate({ ...data, title: "x".repeat(101) });
  await assertRejectedCreate({ ...data, description: "x".repeat(2001) });
  await assertRejectedCreate({ ...data, severity: "Urgent" });
  await assertRejectedCreate({ ...data, status: "Closed" });
  await assertRejectedCreate({ ...data, title: 10 });
  await assertRejectedCreate({ ...data, extra: "unexpected" });
  await assertRejectedCreate({ ...data, severity: ["High"] });
  await api
    .post(base)
    .set("Content-Type", "application/json")
    .send('{"title":')
    .expect(400)
    .expect(({ body }) => {
      assert.equal(body.error, "Invalid incident input.");
      assert.equal(body.details[0].message, "Malformed JSON request.");
    });
  assert.equal(await Incident.countDocuments(), 0);
});

test("incident patch validation preserves data and CRUD regressions", async (t) => {
  const { api, Incident } = await isolatedApi(t);
  const { body } = await api.post(base).send(data).expect(201);
  const url = `${base}/${body._id}`;
  assert.equal(body.status, "Open");
  const savedBeforeInvalidPatches = await Incident.findById(body._id).lean();
  const assertRejectedPatchUnchanged = async (payload) => {
    await api.patch(url).send(payload).expect(400);
    assert.deepEqual(
      await Incident.findById(body._id).lean(),
      savedBeforeInvalidPatches,
    );
  };
  await assertRejectedPatchUnchanged({ severity: "Bogus" });
  await assertRejectedPatchUnchanged({ status: "Closed" });
  await assertRejectedPatchUnchanged({ description: "x".repeat(2001) });
  await assertRejectedPatchUnchanged({ title: " " });
  await assertRejectedPatchUnchanged({ service: " \t " });
  await assertRejectedPatchUnchanged({ description: " " });
  await assertRejectedPatchUnchanged({ severity: " " });
  await assertRejectedPatchUnchanged({ title: false });
  await assertRejectedPatchUnchanged({ unknown: "field" });
  await api.patch(url).send({}).expect(400);
  assert.deepEqual(
    await Incident.findById(body._id).lean(),
    savedBeforeInvalidPatches,
  );
  await api.patch(`${base}/bad`).send({ status: "Resolved" }).expect(400);
  await api
    .patch(`${base}/0123456789abcdef01234567`)
    .send({ status: "Resolved" })
    .expect(404);
  const { body: updated } = await api
    .patch(url)
    .send({ status: "Resolved" })
    .expect(200);
  assert.equal(updated._id, body._id);
  assert.equal(updated.status, "Resolved");
  assert.equal((await api.get(url)).body.status, "Resolved");
  await api.get(`${base}?status=Open`).expect(200, []);
  await api.delete(url).expect(200);
  await api.get(url).expect(404);
  await api.get(`${base}/bad`).expect(400);
});

test("GET /api/incidents filters and orders an isolated incident dataset", async (t) => {
  const { api, Incident } = await isolatedApi(t);
  const fixtures = [
    {
      title: "Payment API latency",
      service: "Payments",
      severity: "High",
      status: "Open",
      description: "Elevated payment latency",
    },
    {
      title: "Worker queue backlog",
      service: "Workers",
      severity: "Critical",
      status: "In Progress",
      description: "Queued jobs are delayed",
    },
    {
      title: "Payment retries recovered",
      service: "Payments",
      severity: "High",
      status: "Resolved",
      description: "Retries returned to normal",
    },
    {
      title: "Login errors",
      service: "Identity",
      severity: "Medium",
      status: "Open",
      description: "Some users cannot sign in",
    },
    {
      title: "Worker memory pressure",
      service: "Workers",
      severity: "Low",
      status: "In Progress",
      description: "Memory usage is elevated",
    },
    {
      title: "Payment processing outage",
      service: "Payments",
      severity: "Critical",
      status: "Resolved",
      description: "Payment processing was interrupted",
    },
  ].map((fixture, index) => {
    const timestamp = new Date(Date.UTC(2025, 0, index + 1));
    return {
      _id: new mongoose.Types.ObjectId(),
      ...fixture,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });
  await Incident.collection.insertMany(fixtures);
  const ids = Object.fromEntries(fixtures.map((fixture) => [fixture.title, String(fixture._id)]));
  const newestFirst = fixtures.slice().reverse().map(({ _id }) => String(_id));
  const assertIncidentIds = (response, expectedIds) => {
    assert.equal(response.status, 200);
    assert.equal(response.body.length, expectedIds.length);
    assert.deepEqual(
      response.body.map(({ _id }) => _id),
      expectedIds,
    );
  };

  await t.test("fetches every incident", async () => {
    const response = await api.get(base);
    assertIncidentIds(response, newestFirst);
  });

  await t.test("filters by severity", async () => {
    const response = await api.get(`${base}?severity=High`);
    assertIncidentIds(response, [ids["Payment retries recovered"], ids["Payment API latency"]]);
  });

  await t.test("filters by status", async () => {
    const response = await api.get(`${base}?status=Open`);
    assertIncidentIds(response, [ids["Login errors"], ids["Payment API latency"]]);
  });

  await t.test("combines severity and status filters", async () => {
    const response = await api.get(`${base}?severity=High&status=Resolved`);
    assertIncidentIds(response, [ids["Payment retries recovered"]]);
  });

  await t.test("valid filters with no matches return an empty list", async () => {
    const response = await api.get(`${base}?severity=Medium&status=Resolved`);
    assertIncidentIds(response, []);
  });

  await t.test("rejects invalid severity and status filters", async () => {
    const invalidSeverity = await api.get(`${base}?severity=Urgent`);
    assert.equal(invalidSeverity.status, 400);
    assert.equal(invalidSeverity.body.details[0].field, "severity");

    const invalidStatus = await api.get(`${base}?status=Closed`);
    assert.equal(invalidStatus.status, 400);
    assert.equal(invalidStatus.body.details[0].field, "status");
  });

  await t.test("rejects repeated severity and status parameters", async () => {
    const repeatedSeverity = await api.get(`${base}?severity=High&severity=Low`);
    assert.equal(repeatedSeverity.status, 400);
    assert.equal(repeatedSeverity.body.details[0].field, "severity");

    const repeatedStatus = await api.get(`${base}?status=Open&status=Resolved`);
    assert.equal(repeatedStatus.status, 400);
    assert.equal(repeatedStatus.body.details[0].field, "status");
  });

  await t.test("returns incidents in newest-first order by default", async () => {
    const response = await api.get(base);
    assertIncidentIds(response, newestFirst);
  });
});
