import { useState, useEffect, useRef } from "react";
import { getReminders, createReminder, toggleReminder, deleteReminder } from "./api";
import { localTimeToUTC, localDateTimeToUTC, utcTimeToLocal, formatNextTrigger } from "./utils";
import "./index.css";

const TYPES = ["once", "daily", "interval"];

const TYPE_META = {
  once: { label: "Once", icon: "◎", desc: "Fire once at a specific date & time" },
  daily: { label: "Daily", icon: "↻", desc: "Fire every day at the same time" },
  interval: { label: "Interval", icon: "⟳", desc: "Fire repeatedly on a set interval" },
};

function ReminderCard({ reminder, onToggle, onDelete }) {
  const [deleting, setDeleting] = useState(false);
  const [toggling, setToggling] = useState(false);

  async function handleToggle() {
    setToggling(true);
    await onToggle(reminder.id);
    setToggling(false);
  }

  async function handleDelete() {
    setDeleting(true);
    await onDelete(reminder.id);
    setDeleting(false);
  }

  const displayTime = () => {
    if (reminder.type === "once") {
      const d = new Date(reminder.scheduled_time);
      return d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
    }
    if (reminder.type === "daily") return utcTimeToLocal(reminder.scheduled_time);
    if (reminder.type === "interval") {
      const next = formatNextTrigger(reminder.next_trigger_at);
      return next ? `Next: ${next}` : "—";
    }
  };

  return (
    <div className={`reminder-card ${!reminder.is_active ? "inactive" : ""}`}>
      <div className="card-left">
        <span className="type-badge">{TYPE_META[reminder.type].icon} {TYPE_META[reminder.type].label}</span>
        <h3 className="card-label">{reminder.label}</h3>
        <p className="card-time">{displayTime()}</p>
        {reminder.type === "interval" && (
          <p className="card-interval">Every {reminder.interval_hours}h</p>
        )}
      </div>
      <div className="card-right">
        <button
          className={`toggle-btn ${reminder.is_active ? "active" : ""}`}
          onClick={handleToggle}
          disabled={toggling}
        >
          {toggling ? "..." : reminder.is_active ? "ON" : "OFF"}
        </button>
        <button className="delete-btn" onClick={handleDelete} disabled={deleting}>
          {deleting ? "..." : "✕"}
        </button>
      </div>
    </div>
  );
}

function AddForm({ onAdd, onClose }) {
  const [type, setType] = useState("daily");
  const [label, setLabel] = useState("");
  const [time, setTime] = useState("");
  const [datetime, setDatetime] = useState("");
  const [intervalHours, setIntervalHours] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!label.trim()) return setError("Please enter a label");
    setError("");
    setLoading(true);

    try {
      let payload = { label: label.trim(), type };

      if (type === "once") {
        if (!datetime) { setError("Please pick a date and time"); setLoading(false); return; }
        payload.scheduled_time = localDateTimeToUTC(datetime);
      } else if (type === "daily") {
        if (!time) { setError("Please pick a time"); setLoading(false); return; }
        payload.scheduled_time = localTimeToUTC(time);
      } else if (type === "interval") {
        if (!time) { setError("Please pick a start time"); setLoading(false); return; }
        if (!intervalHours || intervalHours <= 0) { setError("Enter a valid interval"); setLoading(false); return; }
        payload.scheduled_time = localTimeToUTC(time);
        payload.interval_hours = parseFloat(intervalHours);
      }

      await onAdd(payload);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>New Reminder</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="field">
          <label>Medicine / Label</label>
          <input
            type="text"
            placeholder="e.g. Blood pressure pill"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Type</label>
          <div className="type-selector">
            {TYPES.map((t) => (
              <button
                key={t}
                className={`type-opt ${type === t ? "selected" : ""}`}
                onClick={() => setType(t)}
              >
                <span className="type-icon">{TYPE_META[t].icon}</span>
                <span>{TYPE_META[t].label}</span>
              </button>
            ))}
          </div>
          <p className="type-desc">{TYPE_META[type].desc}</p>
        </div>

        {type === "once" && (
          <div className="field">
            <label>Date & Time</label>
            <input
              type="datetime-local"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
            />
          </div>
        )}

        {(type === "daily" || type === "interval") && (
          <div className="field">
            <label>{type === "interval" ? "Start Time" : "Time"}</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
        )}

        {type === "interval" && (
          <div className="field">
            <label>Interval (hours)</label>
            <input
              type="number"
              placeholder="e.g. 6"
              min="0.1"
              step="0.5"
              value={intervalHours}
              onChange={(e) => setIntervalHours(e.target.value)}
            />
          </div>
        )}

        {error && <p className="error-msg">{error}</p>}

        <button className="submit-btn" onClick={handleSubmit} disabled={loading}>
          {loading ? "Saving..." : "Save Reminder"}
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const installPromptRef = useRef(null);
  const [showInstall, setShowInstall] = useState(false);

  useEffect(() => {
    // Don't show the install banner if already running as an installed PWA
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      window.navigator.standalone === true;
    if (isStandalone) return;

    function handleBeforeInstallPrompt(e) {
      e.preventDefault();
      installPromptRef.current = e;
      setShowInstall(true);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  async function handleInstall() {
    const prompt = installPromptRef.current;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") {
      setShowInstall(false);
      installPromptRef.current = null;
    }
  }
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    try {
      const data = await getReminders();
      setReminders(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 30_000);
    return () => clearInterval(interval);
  }, []);

  async function handleAdd(payload) {
    await createReminder(payload);
    await load();
  }

  async function handleToggle(id) {
    await toggleReminder(id);
    await load();
  }

  async function handleDelete(id) {
    await deleteReminder(id);
    await load();
  }

  const active = reminders.filter((r) => r.is_active);
  const inactive = reminders.filter((r) => !r.is_active);

  return (
    <div className="app">
      <header className="header">
        <div className="header-top">
          <div>
            <p className="header-sub">medicine</p>
            <h1 className="header-title">Reminders</h1>
          </div>
          <div className="header-pill">{active.length} active</div>
        </div>
      </header>

      {showInstall && (
        <div className="install-banner">
          <div className="install-left">
            <span className="install-icon">💊</span>
            <div>
              <p className="install-title">Add to Home Screen</p>
              <p className="install-sub">Get quick access from your phone</p>
            </div>
          </div>
          <div className="install-actions">
            <button className="install-dismiss" onClick={() => setShowInstall(false)}>✕</button>
            <button className="install-btn" onClick={handleInstall}>Install</button>
          </div>
        </div>
      )}

      <main className="main">
        {loading ? (
          <div className="loading">Loading...</div>
        ) : reminders.length === 0 ? (
          <div className="empty">
            <p className="empty-icon">💊</p>
            <p className="empty-text">No reminders yet.</p>
            <p className="empty-sub">Tap + to add your first reminder.</p>
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <section>
                <p className="section-label">Active</p>
                {active.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    onToggle={handleToggle}
                    onDelete={handleDelete}
                  />
                ))}
              </section>
            )}
            {inactive.length > 0 && (
              <section>
                <p className="section-label">Inactive</p>
                {inactive.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    onToggle={handleToggle}
                    onDelete={handleDelete}
                  />
                ))}
              </section>
            )}
          </>
        )}
      </main>

      <button className="fab" onClick={() => setShowForm(true)}>+</button>

      {showForm && (
        <AddForm onAdd={handleAdd} onClose={() => setShowForm(false)} />
      )}
    </div>
  );
}