import { CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDateTime, formatPrice, seatsLabel } from "../lib/format";
import type { EventItem } from "../lib/types";
import { EventArt } from "./EventArt";

/** Status shown on a card/detail: started beats sold-out beats low stock. */
export function availability(e: EventItem): { label: string; tone: "bad" | "warn" | "ok" } {
  if (e.has_started) return { label: "Event started", tone: "bad" };
  if (e.is_sold_out) return { label: "Sold out", tone: "bad" };
  if (e.seats_available <= 10) return { label: seatsLabel(e.seats_available), tone: "warn" };
  return { label: seatsLabel(e.seats_available), tone: "ok" };
}

const TONE = { bad: "bg-coral text-ink", warn: "bg-amber text-ink", ok: "bg-ink/10 text-ink" } as const;

export function EventCover({ event, className = "" }: { event: EventItem; className?: string }) {
  return event.image_url
    ? <img src={event.image_url} alt={`${event.name} cover`} className={`object-cover ${className}`} />
    : <EventArt category={event.category} seed={event.code} className={className} />;
}

export function TicketCard({ event }: { event: EventItem }) {
  const status = availability(event);
  return (
    <Link to={`/events/${event.id}`} aria-label={`${event.name}, ${status.label}`}
      className="ticket group block shadow-xl shadow-black/30 transition-transform hover:-translate-y-1" style={{ ["--perf" as string]: "calc(100% - 64px)" }}>
      <div className="overflow-hidden rounded-t-[18px]"><EventCover event={event} className="h-40 w-full" /></div>
      <div className="px-5 pb-4 pt-4">
        <p className="text-xs font-semibold capitalize text-violet">{event.category}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[3.25rem] text-xl font-semibold leading-snug">{event.name}</h3>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-graphite"><MapPin className="size-4 shrink-0" aria-hidden /><span className="truncate">{event.venue}</span></p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-graphite"><CalendarDays className="size-4 shrink-0" aria-hidden />{formatDateTime(event.starts_at)}</p>
      </div>
      <div className="perforation" />
      <div className="flex h-16 items-center justify-between px-5">
        <span className="font-display text-2xl font-bold">{formatPrice(event.ticket_price)}</span>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TONE[status.tone]}`}>{status.label}</span>
      </div>
    </Link>
  );
}
