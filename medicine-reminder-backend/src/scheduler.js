// src/scheduler.js
import cron from "node-cron";
import { pool } from "./db.js";
import { sendVoiceReminder } from "./bot.js";

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function nowMinutePrecision() {
  return new Date().toISOString().slice(0, 16); // "YYYY-MM-DDTHH:MM"
}

async function processReminders() {
  const { rows } = await pool.query(
    "SELECT * FROM reminders WHERE is_active = TRUE"
  );

  const now = new Date();
  const currentTime = nowTimeStr();
  const currentMinute = nowMinutePrecision();

  for (const reminder of rows) {
    try {
      if (reminder.type === "once") {
        const scheduledMinute = reminder.scheduled_time.slice(0, 16);
        if (scheduledMinute === currentMinute) {
          console.log(`⏰ [once] Triggering: ${reminder.label}`);
          await sendVoiceReminder(reminder.label);
          await pool.query(
            "UPDATE reminders SET is_active = FALSE WHERE id = $1",
            [reminder.id]
          );
        }
      } else if (reminder.type === "daily") {
        if (reminder.scheduled_time === currentTime) {
          console.log(`⏰ [daily] Triggering: ${reminder.label}`);
          await sendVoiceReminder(reminder.label);
          // stays active — fires again tomorrow
        }
      } else if (reminder.type === "interval") {
        if (!reminder.next_trigger_at) continue;

        const nextTrigger = new Date(reminder.next_trigger_at)
          .toISOString()
          .slice(0, 16);

        if (nextTrigger === currentMinute) {
          console.log(`⏰ [interval] Triggering: ${reminder.label}`);
          await sendVoiceReminder(reminder.label);

          const nextTime = new Date(
            now.getTime() + reminder.interval_hours * 60 * 60 * 1000
          );

          await pool.query(
            `UPDATE reminders
             SET last_triggered_at = $1, next_trigger_at = $2
             WHERE id = $3`,
            [now.toISOString(), nextTime.toISOString(), reminder.id]
          );
        }
      }
    } catch (err) {
      console.error(`❌ Error processing reminder ${reminder.id}:`, err.message);
    }
  }
}

export function startScheduler() {
  cron.schedule("* * * * *", async () => {
    await processReminders();
  });
  console.log("✅ Scheduler started — checking every minute");
}