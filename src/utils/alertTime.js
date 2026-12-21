// All alert timestamps are UTC on the server; they are shown in Indian Standard Time.
const FMT = { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true };

export function formatIST(iso, lang = 'en') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleString(lang === 'te' ? 'te-IN' : 'en-IN', FMT)} IST`;
}

/** Value for <input type="datetime-local"> in IST from a Date. */
export function toISTInput(date) {
  const ist = new Date(date.getTime() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 16);
}

/** Convert an IST datetime-local string ("2026-12-21T18:30") to a UTC ISO string with offset. */
export function istInputToISO(value) {
  if (!value) return null;
  return `${value}:00+05:30`;
}
