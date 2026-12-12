import { useState } from "react";
import { Link } from "react-router-dom";
import { ConfirmDialog } from "../components/Dialog";
import { EventCover } from "../components/TicketCard";
import { useToast } from "../components/Toast";
import { Button, EmptyState, ErrorState, Skeleton } from "../components/ui";
import { formatDateTime, formatPrice } from "../lib/format";
import { useCancelBooking, useMyBookings } from "../lib/queries";
import type { Booking } from "../lib/types";

/** The server is the source of truth, but we also check the clock so a stale page doesn't offer a doomed Cancel. */
const canCancel = (b: Booking): boolean => b.status === "confirmed" && new Date(b.event.starts_at) > new Date();

function BookingCard({ b, onCancel }: { b: Booking; onCancel: (b: Booking) => void }) {
  const cancelled = b.status === "cancelled";
  const started = new Date(b.event.starts_at) <= new Date();
  return (
    <li className={`ticket grid overflow-hidden shadow-xl shadow-black/30 sm:grid-cols-[220px_1fr_auto] ${cancelled ? "opacity-70" : ""}`} style={{ ["--perf" as string]: "0%" }}>
      <EventCover event={b.event} className="h-36 w-full sm:h-full" />
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${cancelled ? "bg-coral text-ink" : "bg-violet text-white"}`}>{cancelled ? "Cancelled" : "Confirmed"}</span>
          <span className="text-xs text-graphite">Ref {b.reference}</span>
        </div>
        <h3 className="mt-2 text-xl font-semibold"><Link to={`/events/${b.event.id}`} className="hover:underline">{b.event.name}</Link></h3>
        <p className="text-sm text-graphite">{b.event.venue} · {formatDateTime(b.event.starts_at)}</p>
        <p className="mt-3 text-sm">{b.tickets} {b.tickets === 1 ? "ticket" : "tickets"} × {formatPrice(b.unit_price)} = <strong>{formatPrice(b.total_price)}</strong></p>
        <p className="mt-1 text-xs text-graphite">Booked {formatDateTime(b.booked_at)}{b.cancelled_at ? ` · Cancelled ${formatDateTime(b.cancelled_at)}` : ""}</p>
      </div>
      <div className="flex items-center border-t border-dashed border-ink/25 p-5 sm:border-l sm:border-t-0">
        {canCancel(b) ? <Button variant="outline" onClick={() => onCancel(b)}>Cancel booking</Button>
          : <p className="max-w-[10rem] text-sm text-graphite">{cancelled ? "Seats returned to sale." : started ? "Event started; can't be cancelled." : ""}</p>}
      </div>
    </li>
  );
}

export function MyBookingsPage() {
  const { data, isLoading, isError, error, refetch } = useMyBookings();
  const cancel = useCancelBooking();
  const toast = useToast();
  const [target, setTarget] = useState<Booking | null>(null);
  const [cancelError, setCancelError] = useState("");

  const confirm = async () => {
    if (!target) return;
    setCancelError("");
    try {
      await cancel.mutateAsync(target.id);
      toast.success(`Booking ${target.reference} cancelled. Your ${target.tickets === 1 ? "seat has" : "seats have"} been released.`);
      setTarget(null);
    } catch (err) { setCancelError((err as Error).message); }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-bold sm:text-5xl">My bookings</h1>
      <p className="mt-2 text-mist">Your tickets, newest first. You can cancel until an event starts.</p>
      <div className="mt-8">
        {isLoading ? <div className="space-y-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>
          : isError ? <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
          : !data || data.length === 0 ? (
            <EmptyState title="No bookings yet" action={<Link to="/events" className="rounded-xl bg-amber px-5 py-2.5 font-semibold text-ink">Browse events</Link>}>
              When you book tickets they'll show up here with a reference number.
            </EmptyState>
          ) : <ul className="space-y-5">{data.map((b) => <BookingCard key={b.id} b={b} onCancel={(x) => { setCancelError(""); setTarget(x); }} />)}</ul>}
      </div>
      <ConfirmDialog open={target !== null} title="Cancel this booking?" confirmLabel="Cancel booking" danger onConfirm={confirm} onClose={() => setTarget(null)} loading={cancel.isPending} error={cancelError}>
        {target && <p>{target.tickets} {target.tickets === 1 ? "ticket" : "tickets"} for <strong className="text-ivory">{target.event.name}</strong> will be cancelled and the seats returned to sale. This can't be undone.</p>}
      </ConfirmDialog>
    </div>
  );
}
