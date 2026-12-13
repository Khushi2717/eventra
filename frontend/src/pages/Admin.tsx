import { Armchair, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ConfirmDialog, Dialog } from "../components/Dialog";
import { useToast } from "../components/Toast";
import { Button, ErrorState, Field, Select, Skeleton } from "../components/ui";
import { formatDateTime, formatPrice, toLocalInput } from "../lib/format";
import { useAddSeats, useAdminEvents, useAdminStats, useCreateEvent, useDeleteEvent, useUpdateEvent } from "../lib/queries";
import { CATEGORIES, type Category, type EventInput, type EventItem } from "../lib/types";

const BLANK = { code: "", name: "", venue: "", category: "concert" as Category, starts_at: "", ticket_price: "", seats_available: "", description: "", image_url: "" };
type FormState = typeof BLANK;
type Errors = Partial<Record<keyof FormState, string>>;

export function validateEventForm(f: FormState): Errors {
  const e: Errors = {};
  if (!/^[A-Za-z0-9_-]+$/.test(f.code)) e.code = "Use letters, numbers, hyphens or underscores only.";
  if (!f.name.trim()) e.name = "Enter an event name.";
  if (!f.venue.trim()) e.venue = "Enter a venue.";
  if (!f.starts_at) e.starts_at = "Choose a start date and time.";
  if (f.ticket_price === "" || Number(f.ticket_price) < 0 || Number.isNaN(Number(f.ticket_price))) e.ticket_price = "Enter a price of 0 or more.";
  if (!/^\d+$/.test(f.seats_available)) e.seats_available = "Enter a whole number of seats (0 or more).";
  return e;
}

function EventFormDialog({ event, open, onClose }: { event: EventItem | null; open: boolean; onClose: () => void }) {
  const create = useCreateEvent(), update = useUpdateEvent(), toast = useToast();
  const [form, setForm] = useState<FormState>(() => event ? { code: event.code, name: event.name, venue: event.venue, category: event.category, starts_at: toLocalInput(event.starts_at), ticket_price: event.ticket_price, seats_available: String(event.seats_available), description: event.description ?? "", image_url: event.image_url ?? "" } : BLANK);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState("");
  const set = (k: keyof FormState) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const busy = create.isPending || update.isPending;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validateEventForm(form);
    setErrors(errs); setServerError("");
    if (Object.keys(errs).length) return;
    const data: EventInput = { code: form.code.trim(), name: form.name.trim(), venue: form.venue.trim(), category: form.category,
      starts_at: new Date(form.starts_at).toISOString(), ticket_price: String(Number(form.ticket_price)), seats_available: Number(form.seats_available),
      description: form.description.trim() || null, image_url: form.image_url.trim() || null };
    try {
      if (event) await update.mutateAsync({ id: event.id, data }); else await create.mutateAsync(data);
      toast.success(event ? `Updated “${data.name}”.` : `Created “${data.name}”.`);
      onClose();
    } catch (err) { setServerError((err as Error).message); }
  };

  return (
    <Dialog open={open} onClose={onClose} title={event ? "Edit event" : "Create event"} wide>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {serverError && <p role="alert" className="rounded-lg bg-coral/15 px-3 py-2 text-sm text-coral sm:col-span-2">{serverError}</p>}
        <Field label="Event name" value={form.name} onChange={set("name")} error={errors.name} className="sm:col-span-2" />
        <Field label="Event code" value={form.code} onChange={set("code")} error={errors.code} hint="Must be unique, e.g. JAZZ-BLR." />
        <Select label="Category" value={form.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
        <Field label="Venue" value={form.venue} onChange={set("venue")} error={errors.venue} className="sm:col-span-2" />
        <Field label="Starts at" type="datetime-local" value={form.starts_at} onChange={set("starts_at")} error={errors.starts_at} />
        <Field label="Ticket price (₹)" type="number" min={0} step="0.01" value={form.ticket_price} onChange={set("ticket_price")} error={errors.ticket_price} />
        <Field label="Seats available" type="number" min={0} step={1} value={form.seats_available} onChange={set("seats_available")} error={errors.seats_available} />
        <Field label="Image URL (optional)" value={form.image_url} onChange={set("image_url")} hint="Leave blank to use generated artwork." />
        <div className="sm:col-span-2">
          <label htmlFor="ev-desc" className="mb-1.5 block text-sm font-medium">Description (optional)</label>
          <textarea id="ev-desc" rows={3} value={form.description} onChange={set("description")} className="w-full rounded-xl border border-edge bg-night px-3.5 py-2.5 text-sm text-ivory focus-visible:ring-2 focus-visible:ring-amber" />
        </div>
        <div className="flex justify-end gap-3 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="accent" loading={busy}>{event ? "Save changes" : "Create event"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function AddSeatsDialog({ event, onClose }: { event: EventItem | null; onClose: () => void }) {
  const add = useAddSeats(), toast = useToast();
  const [value, setValue] = useState("10");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    if (!/^\d+$/.test(value) || Number(value) < 1) { setError("Enter a whole number of seats, 1 or more."); return; }
    try { const res = await add.mutateAsync({ id: event.id, seats: Number(value) }); toast.success(`Added ${value} seats. ${res.seats_available} now available.`); setError(""); onClose(); }
    catch (err) { setError((err as Error).message); }
  };
  return (
    <Dialog open={event !== null} onClose={onClose} title="Add seats">
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-mist">{event?.name} currently has <strong className="text-ivory">{event?.seats_available}</strong> seats available.</p>
        <Field label="Seats to add" type="number" min={1} step={1} value={value} onChange={(e) => setValue(e.target.value)} error={error} />
        <div className="flex justify-end gap-3"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="accent" loading={add.isPending}>Add seats</Button></div>
      </form>
    </Dialog>
  );
}

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <div className="rounded-2xl border border-edge bg-night/60 p-5"><p className="text-sm text-mist">{label}</p><p className="mt-1 font-display text-3xl font-bold">{value}</p></div>
);

export function AdminPage() {
  const events = useAdminEvents(), stats = useAdminStats(), del = useDeleteEvent(), toast = useToast();
  const [editing, setEditing] = useState<EventItem | "new" | null>(null);
  const [seatsFor, setSeatsFor] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState<EventItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const byId = new Map((stats.data?.events ?? []).map((s) => [s.id, s]));

  const confirmDelete = async () => {
    if (!deleting) return;
    try { await del.mutateAsync(deleting.id); toast.success(`Deleted “${deleting.name}”.`); setDeleting(null); }
    catch (err) { setDeleteError((err as Error).message); }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl font-bold sm:text-5xl">Admin dashboard</h1><p className="mt-2 text-mist">Manage events, seats and see how sales are going.</p></div>
        <Button variant="accent" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden />New event</Button>
      </div>

      <section aria-label="Overview" className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.isLoading ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />) : stats.data && (
          <>
            <Stat label="Events" value={stats.data.total_events} />
            <Stat label="Registered users" value={stats.data.total_users} />
            <Stat label="Confirmed bookings" value={stats.data.confirmed_bookings} />
            <Stat label="Tickets sold" value={stats.data.tickets_sold} />
            <Stat label="Revenue" value={formatPrice(stats.data.revenue)} />
          </>
        )}
      </section>
      {stats.isError && <div className="mt-4"><ErrorState message={(stats.error as Error).message} onRetry={() => stats.refetch()} /></div>}

      <section aria-label="All events" className="mt-10">
        <h2 className="mb-4 text-2xl font-semibold">All events</h2>
        {events.isLoading ? <Skeleton className="h-64" /> : events.isError ? <ErrorState message={(events.error as Error).message} onRetry={() => events.refetch()} /> : (
          <div className="overflow-x-auto rounded-2xl border border-edge">
            <table className="w-full min-w-[820px] text-left text-sm">
              <caption className="sr-only">Events with availability and sales</caption>
              <thead className="bg-night text-mist"><tr>{["Event", "Starts", "Price", "Seats left", "Sold", "Revenue", "Actions"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-edge">
                {(events.data ?? []).map((e) => {
                  const s = byId.get(e.id);
                  return (
                    <tr key={e.id}>
                      <td className="px-4 py-3"><p className="font-semibold">{e.name}</p><p className="text-xs text-mist">{e.code} · {e.category}</p></td>
                      <td className="px-4 py-3">{formatDateTime(e.starts_at)}{e.has_started && <span className="ml-2 rounded-full bg-edge px-2 py-0.5 text-xs">Started</span>}</td>
                      <td className="px-4 py-3">{formatPrice(e.ticket_price)}</td>
                      <td className="px-4 py-3">{e.is_sold_out ? <span className="rounded-full bg-coral px-2 py-0.5 text-xs font-semibold text-ink">Sold out</span> : e.seats_available}</td>
                      <td className="px-4 py-3">{s?.tickets_sold ?? 0}</td>
                      <td className="px-4 py-3">{formatPrice(s?.revenue ?? 0)}</td>
                      <td className="px-4 py-3"><div className="flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Edit ${e.name}`} title="Edit event" onClick={() => setEditing(e)}><Pencil className="size-4" aria-hidden /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Add seats to ${e.name}`} title="Add seats" onClick={() => setSeatsFor(e)}><Armchair className="size-4" aria-hidden /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete ${e.name}`} title="Delete event" onClick={() => { setDeleteError(""); setDeleting(e); }}><Trash2 className="size-4" aria-hidden /></Button>
                      </div></td>
                    </tr>
                  );
                })}
                {(events.data ?? []).length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-mist">No events yet. Create the first one.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && <EventFormDialog key={editing === "new" ? "new" : editing.id} event={editing === "new" ? null : editing} open onClose={() => setEditing(null)} />}
      <AddSeatsDialog key={seatsFor?.id ?? "none"} event={seatsFor} onClose={() => setSeatsFor(null)} />
      <ConfirmDialog open={deleting !== null} title="Delete this event?" confirmLabel="Delete event" danger onConfirm={confirmDelete} onClose={() => setDeleting(null)} loading={del.isPending} error={deleteError}>
        <p><strong className="text-ivory">{deleting?.name}</strong> will be removed permanently. Events that already have bookings can't be deleted.</p>
      </ConfirmDialog>
    </div>
  );
}
