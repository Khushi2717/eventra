import { ArrowLeft, CalendarDays, CheckCircle2, Hash, MapPin, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ConfirmDialog } from "../components/Dialog";
import { availability, EventCover } from "../components/TicketCard";
import { useToast } from "../components/Toast";
import { Button, ErrorState, Skeleton } from "../components/ui";
import { formatDateTime, formatPrice } from "../lib/format";
import { useBook, useEvent } from "../lib/queries";
import type { Booking } from "../lib/types";

const MAX_PER_BOOKING = 10;

export function EventDetailPage() {
  const id = Number(useParams().id);
  const { data: event, isLoading, isError, error, refetch } = useEvent(id);
  const book = useBook(id);
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [bookError, setBookError] = useState("");
  const [done, setDone] = useState<Booking | null>(null);

  if (isLoading) return <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6"><Skeleton className="h-80" /><Skeleton className="mt-6 h-40" /></div>;
  if (isError || !event) return <div className="px-4 py-24"><ErrorState message={(error as Error)?.message ?? "Event not found."} onRetry={() => refetch()} /></div>;

  const status = availability(event);
  const bookable = !event.is_sold_out && !event.has_started;
  const max = Math.max(1, Math.min(event.seats_available, MAX_PER_BOOKING));
  const quantity = Math.min(qty, max);
  const total = Number(event.ticket_price) * quantity;

  const confirm = async () => {
    setBookError("");
    try {
      const booking = await book.mutateAsync(quantity);
      setDone(booking); setConfirming(false); setQty(1);
      toast.success(`Booked ${booking.tickets} ${booking.tickets === 1 ? "ticket" : "tickets"}. Reference ${booking.reference}.`);
    } catch (err) { setBookError((err as Error).message); }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/events" className="inline-flex items-center gap-1.5 text-sm text-mist hover:text-amber"><ArrowLeft className="size-4" aria-hidden />All events</Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="overflow-hidden rounded-3xl border border-edge"><EventCover event={event} className="h-64 w-full sm:h-96" /></div>
          <p className="mt-6 text-sm font-semibold capitalize text-amber">{event.category}</p>
          <h1 className="mt-1 text-4xl font-bold sm:text-5xl">{event.name}</h1>
          <dl className="mt-6 grid gap-3 text-mist sm:grid-cols-2">
            <div className="flex items-center gap-2"><MapPin className="size-5 text-amber" aria-hidden /><dt className="sr-only">Venue</dt><dd>{event.venue}</dd></div>
            <div className="flex items-center gap-2"><CalendarDays className="size-5 text-amber" aria-hidden /><dt className="sr-only">Date and time</dt><dd>{formatDateTime(event.starts_at)}</dd></div>
            <div className="flex items-center gap-2"><Hash className="size-5 text-amber" aria-hidden /><dt className="sr-only">Event code</dt><dd>Event code {event.code}</dd></div>
          </dl>
          {event.description && <p className="mt-6 max-w-prose text-lg leading-relaxed text-ivory/90">{event.description}</p>}
        </div>

        <aside aria-label="Book tickets" className="lg:sticky lg:top-24 lg:self-start">
          <div className="ticket shadow-2xl shadow-black/40" style={{ ["--perf" as string]: "calc(100% - 118px)" }}>
            <div className="p-6">
              <p className="text-sm text-graphite">Price per ticket</p>
              <p className="font-display text-4xl font-bold">{formatPrice(event.ticket_price)}</p>
              <p className="mt-1"><span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${status.tone === "bad" ? "bg-coral" : status.tone === "warn" ? "bg-amber" : "bg-ink/10"}`}>{status.label}</span></p>
              {bookable ? (
                <div className="mt-5">
                  <p id="qty-label" className="text-sm font-medium">Tickets</p>
                  <div role="group" aria-labelledby="qty-label" className="mt-2 flex items-center gap-3">
                    <button aria-label="Fewer tickets" disabled={quantity <= 1} onClick={() => setQty(quantity - 1)} className="grid size-11 place-items-center rounded-xl border border-ink/25 hover:bg-ink/5 disabled:opacity-40"><Minus className="size-4" aria-hidden /></button>
                    <output aria-live="polite" aria-label="Ticket quantity" className="w-12 text-center font-display text-3xl font-bold">{quantity}</output>
                    <button aria-label="More tickets" disabled={quantity >= max} onClick={() => setQty(quantity + 1)} className="grid size-11 place-items-center rounded-xl border border-ink/25 hover:bg-ink/5 disabled:opacity-40"><Plus className="size-4" aria-hidden /></button>
                  </div>
                  <p className="mt-2 text-xs text-graphite">Up to {MAX_PER_BOOKING} tickets per booking.</p>
                </div>
              ) : (
                <p className="mt-5 text-sm text-graphite">{event.has_started ? "This event has already started, so tickets can no longer be booked." : "This event is sold out. Check back in case seats are released."}</p>
              )}
            </div>
            <div className="perforation" />
            <div className="flex h-[118px] flex-col justify-center gap-3 px-6">
              <div className="flex items-baseline justify-between"><span className="text-sm text-graphite">Total</span><span aria-live="polite" className="font-display text-3xl font-bold">{bookable ? formatPrice(total) : "—"}</span></div>
              <Button variant="light" size="lg" disabled={!bookable} onClick={() => { setBookError(""); setConfirming(true); }}>
                {bookable ? `Book ${quantity} ${quantity === 1 ? "ticket" : "tickets"}` : event.has_started ? "Event started" : "Sold out"}
              </Button>
            </div>
          </div>
          {done && (
            <div role="status" className="mt-4 flex items-start gap-3 rounded-2xl border border-amber/40 bg-amber/10 p-4 text-sm">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden />
              <p>Booking confirmed. Reference <strong>{done.reference}</strong>. <Link className="font-semibold text-amber underline" to="/bookings">View in My bookings</Link></p>
            </div>
          )}
        </aside>
      </div>

      <ConfirmDialog open={confirming} title="Confirm your booking" confirmLabel={`Confirm booking (${formatPrice(total)})`} onConfirm={confirm} onClose={() => setConfirming(false)} loading={book.isPending} error={bookError}>
        <p><strong className="text-ivory">{quantity} × {event.name}</strong></p>
        <p className="mt-1">{formatDateTime(event.starts_at)} · {event.venue}</p>
        <p className="mt-3">{quantity} × {formatPrice(event.ticket_price)} = <strong className="text-ivory">{formatPrice(total)}</strong></p>
        <p className="mt-3 text-sm">You can cancel from My bookings until the event starts.</p>
      </ConfirmDialog>
    </div>
  );
}
