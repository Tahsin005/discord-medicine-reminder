// Convert local "HH:MM" to UTC "HH:MM"
export function localTimeToUTC(timeStr) {
    const [hours, minutes] = timeStr.split(":").map(Number);
    const d = new Date();
    d.setHours(hours, minutes, 0, 0);
    const utcH = String(d.getUTCHours()).padStart(2, "0");
    const utcM = String(d.getUTCMinutes()).padStart(2, "0");
    return `${utcH}:${utcM}`;
}

// Convert local datetime-local input to UTC ISO string "YYYY-MM-DDTHH:MM"
export function localDateTimeToUTC(localStr) {
    const d = new Date(localStr);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const min = String(d.getUTCMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

// Display UTC time as local time string
export function utcTimeToLocal(utcTimeStr) {
    const [h, m] = utcTimeStr.split(":").map(Number);
    const d = new Date();
    d.setUTCHours(h, m, 0, 0);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatNextTrigger(isoStr) {
    if (!isoStr) return null;
    const d = new Date(isoStr);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}