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
function validate(req, res, next) {
  const fields = [
    "title",
    "service",
    "description",
    "assignedTo",
    "severity",
    "status",
  ];
  if (
    !req.body ||
    typeof req.body !== "object" ||
    !Object.keys(req.body).length ||
    Object.entries(req.body).some(
      ([k, v]) => !fields.includes(k) || typeof v !== "string",
    )
  ) {
    return res.status(400).json({ error: "Provide valid incident fields." });
  }
  next();
}
app.get(base, async (req, res) => {
  const filter = {};
  for (const key of ["severity", "status"]) {
    if (req.query[key] !== undefined) {
      if (!schema.path(key).enumValues.includes(req.query[key]))
        return res.status(400).json({ error: "Invalid filter" });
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
  const invalid =
    ["ValidationError", "CastError"].includes(err.name) || err.status === 400;
  res
    .status(invalid ? 400 : err.status === 413 ? 413 : 500)
    .json({
      error: invalid
        ? "Check required fields, lengths, ID and allowed values."
        : "Request failed.",
    });
});
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(3000, "127.0.0.1", () => console.log("http://127.0.0.1:3000"));
}
