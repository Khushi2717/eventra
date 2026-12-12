const inr0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export const formatPrice = (value: string | number): string => {
  const n = Number(value);
  return Number.isInteger(n) ? inr0.format(n) : inr2.format(n);
};
export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
export const formatDay = (iso: string): { day: string; month: string } => {
  const d = new Date(iso);
  return { day: String(d.getDate()), month: d.toLocaleString("en-IN", { month: "short" }) };
};
/** Value for <input type="datetime-local"> in the viewer's local time. */
export const toLocalInput = (iso: string): string => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const seatsLabel = (n: number): string => (n <= 0 ? "Sold out" : n <= 10 ? `Only ${n} left` : `${n} seats left`);
