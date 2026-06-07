// src/index.js
import "dotenv/config";
import express from "express";
import cors from "cors";
import { v4 as uuidv4 } from "uuid";
import { initDb, pool } from "./db.js";
import { initBot } from "./bot.js";
import { startScheduler } from "./scheduler.js";

const app = express();
app.use(cors());
app.use(express.json());

// ── Health check (used by cron-job.org to keep Render alive) ──────────────
app.get("/ping", (req, res) => res.json({ status: "ok" }));

// ── GET all reminders ──────────────────────────────────────────────────────
app.get("/reminders", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM reminders ORDER BY created_at DESC"
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET single reminder ────────────────────────────────────────────────────
app.get("/reminders/:id", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM reminders WHERE id = $1",
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Reminder not found" });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── CREATE reminder ────────────────────────────────────────────────────────
app.post("/reminders", async (req, res) => {
  const { label, type, scheduled_time, interval_hours } = req.body;

  if (!label || !type || !scheduled_time)
    return res.status(400).json({ error: "label, type, and scheduled_time are required" });
  if (!["once", "daily", "interval"].includes(type))
    return res.status(400).json({ error: "type must be once | daily | interval" });
  if (type === "interval" && (!interval_hours || interval_hours <= 0))
    return res.status(400).json({ error: "interval_hours is required and must be > 0" });

  const id = uuidv4();
  let next_trigger_at = null;

  if (type === "interval") {
    const [hours, minutes] = scheduled_time.split(":").map(Number);
    const start = new Date();
    // Use UTC hours/minutes to avoid local timezone issues
    start.setUTCHours(hours, minutes, 0, 0);
    if (start <= new Date())
      start.setTime(start.getTime() + interval_hours * 60 * 60 * 1000);
    next_trigger_at = start.toISOString();
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO reminders
        (id, label, type, scheduled_time, interval_hours, next_trigger_at, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING *`,
      [id, label, type, scheduled_time, interval_hours ?? null, next_trigger_at]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── TOGGLE is_active ───────────────────────────────────────────────────────
app.patch("/reminders/:id/toggle", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM reminders WHERE id = $1",
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Reminder not found" });

    const { rows: updated } = await pool.query(
      "UPDATE reminders SET is_active = $1 WHERE id = $2 RETURNING *",
      [!rows[0].is_active, req.params.id]
    );
    res.json(updated[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE reminder ────────────────────────────────────────────────────────
app.delete("/reminders/:id", async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      "DELETE FROM reminders WHERE id = $1",
      [req.params.id]
    );
    if (!rowCount) return res.status(404).json({ error: "Reminder not found" });
    res.json({ message: "Deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Boot ───────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

async function boot() {
  await initDb();
  await initBot();
  startScheduler();
  app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
}

boot().catch((err) => {
  console.error("❌ Failed to start:", err);
  process.exit(1);
});