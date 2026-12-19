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
  await api
    .post(base)
    .send({ ...data, title: " " })
    .expect(400);
  const { body } = await api.post(base).send(data).expect(201);
  const url = base + "/" + body._id;
  assert.equal(body.status, "Open");
  await api.patch(url).send({ severity: "Bogus" }).expect(400);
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
