import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { app } from "./server.js";

test("incident lifecycle in an isolated local database", async (t) => {
  await mongoose.connect("mongodb://127.0.0.1:27017/test_" + randomUUID());
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const api = request(app),
    base = "/api/incidents";
  const data = {
    title: "Queue outage",
    service: "Workers",
    severity: "High",
    description: "Jobs stalled",
  };
  const assertRejectedCreate = async (payload) => {
    await api.post(base).send(payload).expect(400);
    assert.equal(await mongoose.model("Incident").countDocuments(), 0);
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
  assert.equal(await mongoose.model("Incident").countDocuments(), 0);

  const { body } = await api.post(base).send(data).expect(201);
  const url = base + "/" + body._id;
  assert.equal(body.status, "Open");
  const savedBeforeInvalidPatches = await mongoose.model("Incident").findById(body._id).lean();
  const assertRejectedPatchUnchanged = async (payload) => {
    await api.patch(url).send(payload).expect(400);
    assert.deepEqual(
      await mongoose.model("Incident").findById(body._id).lean(),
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
    await mongoose.model("Incident").findById(body._id).lean(),
    savedBeforeInvalidPatches,
  );
  await api.patch(base + "/bad").send({ status: "Resolved" }).expect(400);
  await api.patch(base + "/0123456789abcdef01234567").send({ status: "Resolved" }).expect(404);
  const { body: updated } = await api
    .patch(url)
    .send({ status: "Resolved" })
    .expect(200);
  assert.equal(updated._id, body._id);
  assert.equal(updated.status, "Resolved");
  assert.equal((await api.get(url)).body.status, "Resolved");
  await api.get(base + "?status=Open").expect(200, []);
  await api.delete(url).expect(200);
  await api.get(url).expect(404);
  await api.get(base + "/bad").expect(400);
});
