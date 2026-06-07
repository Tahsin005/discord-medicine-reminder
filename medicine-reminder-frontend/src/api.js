const BASE = "https://discord-medicine-reminder.onrender.com";

export async function getReminders() {
    const res = await fetch(`${BASE}/reminders`);
    if (!res.ok) throw new Error("Failed to fetch reminders");
    return res.json();
}

export async function createReminder(data) {
    const res = await fetch(`${BASE}/reminders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create reminder");
    }
    return res.json();
}

export async function toggleReminder(id) {
    const res = await fetch(`${BASE}/reminders/${id}/toggle`, { method: "PATCH" });
    if (!res.ok) throw new Error("Failed to toggle reminder");
    return res.json();
}

export async function deleteReminder(id) {
    const res = await fetch(`${BASE}/reminders/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Failed to delete reminder");
    return res.json();
}