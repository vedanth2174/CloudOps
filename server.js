import express from "express";
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";

const requiredText = (maxlength) => ({
  type: String,
  trim: true,
  required: true,
  maxlength,
});
const schema = new mongoose.Schema(
  {
    title: { ...requiredText(100), minlength: 5 },
    service: requiredText(80),
    description: requiredText(2000),
    assignedTo: { type: String, trim: true, maxlength: 80 },
    severity: {
      type: String,
      required: true,
      enum: ["Low", "Medium", "High", "Critical"],
    },
    status: {
      type: String,
      required: true,
      default: "Open",
      enum: ["Open", "In Progress", "Resolved"],
    },
  },
  { timestamps: true },
);
const Incident = mongoose.model("Incident", schema);
export const app = express();
app.use(express.json({ limit: "20kb" }));
const base = "/api/incidents";
const item = base + "/:id";
const fields = [
  "title",
  "service",
  "description",
  "assignedTo",
  "severity",
  "status",
];
const createRequiredFields = fields.filter((field) => {
  const path = schema.path(field);
  return path.isRequired && path.defaultValue === undefined;
});
function invalidInput(res, details) {
  return res.status(400).json({ error: "Invalid incident input.", details });
}
function validate(req, res, next) {
  if (
    !req.body ||
    typeof req.body !== "object" ||
    Array.isArray(req.body) ||
    !Object.keys(req.body).length
  ) {
    return invalidInput(res, [
      { field: "body", message: "Provide at least one incident field." },
    ]);
  }
  const details = [];
  for (const [field, rawValue] of Object.entries(req.body)) {
    if (!fields.includes(field)) {
      details.push({ field, message: "Unexpected field." });
      continue;
    }
    if (typeof rawValue !== "string") {
      details.push({ field, message: "Must be a string." });
      continue;
    }
    const path = schema.path(field);
    const value = rawValue.trim();
    req.body[field] = value;
    if (path.isRequired && !value) {
      details.push({ field, message: "Is required." });
    }
    const minlength = path.options.minlength;
    const maxlength = path.options.maxlength;
    if (minlength !== undefined && value.length < minlength) {
      details.push({ field, message: `Must be at least ${minlength} characters.` });
    }
    if (maxlength !== undefined && value.length > maxlength) {
      details.push({ field, message: `Must be at most ${maxlength} characters.` });
    }
    if (path.enumValues?.length && !path.enumValues.includes(value)) {
      details.push({
        field,
        message: `Must be one of: ${path.enumValues.join(", ")}.`,
      });
    }
  }
  if (req.method === "POST") {
    for (const field of createRequiredFields) {
      if (!Object.hasOwn(req.body, field)) {
        details.push({ field, message: "Is required." });
      }
    }
  }
  if (details.length) {
    return invalidInput(res, details);
  }
  next();
}
app.get(base, async (req, res) => {
  const filter = {};
  for (const key of ["severity", "status"]) {
    if (req.query[key] !== undefined) {
      if (!schema.path(key).enumValues.includes(req.query[key]))
        return invalidInput(res, [
          { field: key, message: "Must be an allowed filter value." },
        ]);
      filter[key] = req.query[key];
    }
  }
  res.json(await Incident.find(filter).sort({ createdAt: -1 }));
});
app.post(base, validate, async (req, res) =>
  res.status(201).json(await Incident.create(req.body)),
);
function respond(res, doc) {
  return doc
    ? res.json(doc)
    : res.status(404).json({ error: "Incident not found" });
}
app.get(item, async (req, res) =>
  respond(res, await Incident.findById(req.params.id)),
);
app.patch(item, validate, async (req, res) =>
  respond(
    res,
    await Incident.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: "after", runValidators: true },
    ),
  ),
);
app.delete(item, async (req, res) =>
  respond(res, await Incident.findByIdAndDelete(req.params.id)),
);
app.use(express.static("dist"));
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return invalidInput(res, [
      { field: "body", message: "Malformed JSON request." },
    ]);
  }
  if (err.name === "ValidationError") {
    return invalidInput(
      res,
      Object.entries(err.errors).map(([field, issue]) => ({
        field,
        message: issue.kind === "required" ? "Is required." : "Is invalid.",
      })),
    );
  }
  if (err.name === "CastError") {
    return invalidInput(res, [
      {
        field: err.path === "_id" ? "id" : err.path,
        message: err.path === "_id" ? "Invalid MongoDB ObjectId." : "Is invalid.",
      },
    ]);
  }
  if (err.status === 400) {
    return invalidInput(res, [
      { field: "body", message: "Invalid request body." },
    ]);
  }
  res
    .status(err.status === 413 ? 413 : 500)
    .json({ error: err.status === 413 ? "Request body is too large." : "Request failed." });
});
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(3000, "127.0.0.1", () => console.log("http://127.0.0.1:3000"));
}
