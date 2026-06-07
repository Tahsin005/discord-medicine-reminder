// src/db.js
import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DB_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
});

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reminders (
      id               TEXT PRIMARY KEY,
      label            TEXT NOT NULL,
      type             TEXT NOT NULL CHECK(type IN ('once', 'daily', 'interval')),

      -- 'once'     → full datetime e.g. '2025-06-10T08:00'
      -- 'daily'    → time only e.g. '08:00'
      -- 'interval' → start time e.g. '08:00'
      scheduled_time   TEXT NOT NULL,

      -- interval only
      interval_hours   NUMERIC,
      last_triggered_at TIMESTAMPTZ,
      next_trigger_at  TIMESTAMPTZ,

      is_active        BOOLEAN NOT NULL DEFAULT TRUE,
      created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  console.log("✅ Database initialized");
}