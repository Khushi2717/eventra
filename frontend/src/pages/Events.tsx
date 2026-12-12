import { Search, SearchX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { TicketCard } from "../components/TicketCard";
import { Button, EmptyState, ErrorState, Field, Select, Skeleton } from "../components/ui";
import { useEvents } from "../lib/queries";
import { CATEGORIES, type EventItem } from "../lib/types";

const SORTS: Record<string, { label: string; fn: (a: EventItem, b: EventItem) => number }> = {
  date: { label: "Soonest first", fn: (a, b) => a.starts_at.localeCompare(b.starts_at) },
  "price-asc": { label: "Price: low to high", fn: (a, b) => Number(a.ticket_price) - Number(b.ticket_price) },
  "price-desc": { label: "Price: high to low", fn: (a, b) => Number(b.ticket_price) - Number(a.ticket_price) },
  seats: { label: "Most seats available", fn: (a, b) => b.seats_available - a.seats_available },
};

// Date inputs give a calendar day; the API needs an absolute instant, so use the viewer's local day boundaries.
const dayStart = (d: string) => (d ? new Date(`${d}T00:00:00`).toISOString() : undefined);
const dayEnd = (d: string) => (d ? new Date(`${d}T23:59:59`).toISOString() : undefined);

export function EventsPage() {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  // The search box updates the URL after a short delay. That delayed call must read the *latest* URL, not the one
  // from when the timer started, or it would wipe out a filter the user clicked in the meantime.
  const latest = useRef({ params, setParams });
  latest.current = { params, setParams };
  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(latest.current.params);
    if ((next.get(k) ?? "") === v) return; // nothing changed
    if (v) next.set(k, v); else next.delete(k);
    latest.current.params = next; // so two quick updates build on each other
    latest.current.setParams(next, { replace: true });
  };

  const [search, setSearch] = useState(get("q"));
  useEffect(() => { const t = setTimeout(() => setParam("q", search.trim()), 300); return () => clearTimeout(t); }, [search]);

  const minP = get("min_price"), maxP = get("max_price"), from = get("date_from"), to = get("date_to");
  const rangeError = minP && maxP && Number(minP) > Number(maxP) ? "Minimum price can't be higher than the maximum."
    : from && to && from > to ? "The start date can't be after the end date." : "";

  const filters = useMemo(() => rangeError ? {} : ({
    q: get("q"), category: get("category"), min_price: minP, max_price: maxP, date_from: dayStart(from), date_to: dayEnd(to),
  }), [params, rangeError]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, isLoading, isError, error, refetch } = useEvents(filters);
  const sort = SORTS[get("sort")] ?? SORTS.date;
  const events = useMemo(() => [...(data ?? [])].sort(sort.fn), [data, sort]);
  const active = ["q", "category", "date_from", "date_to", "min_price", "max_price"].some((k) => get(k));
  const clear = () => { setSearch(""); setParams({}, { replace: true }); };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-bold sm:text-5xl">Events</h1>
      <p className="mt-2 text-mist">Everything on sale right now. Events that have already started are hidden.</p>

      <section aria-label="Search and filters" className="mt-8 space-y-5 rounded-2xl border border-edge bg-night/50 p-4 sm:p-5">
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Field label="Search by event or venue" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Try “jazz” or “Palace Grounds”" className="[&_input]:pl-10" />
            <Search className="pointer-events-none absolute bottom-3 left-3 size-4 text-mist" aria-hidden />
          </div>
          <Select label="Sort by" value={get("sort") || "date"} onChange={(e) => setParam("sort", e.target.value === "date" ? "" : e.target.value)}>
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </Select>
        </div>
        <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
          {["", ...CATEGORIES].map((c) => (
            <button key={c || "all"} aria-pressed={get("category") === c} onClick={() => setParam("category", c)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition-colors ${get("category") === c ? "border-amber bg-amber text-ink" : "border-edge text-mist hover:text-ivory"}`}>
              {c || "All"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Field label="From date" type="date" value={from} onChange={(e) => setParam("date_from", e.target.value)} />
          <Field label="To date" type="date" value={to} onChange={(e) => setParam("date_to", e.target.value)} />
          <Field label="Min price (₹)" type="number" min={0} inputMode="numeric" value={minP} onChange={(e) => setParam("min_price", e.target.value)} />
          <Field label="Max price (₹)" type="number" min={0} inputMode="numeric" value={maxP} onChange={(e) => setParam("max_price", e.target.value)} />
        </div>
        {rangeError && <p role="alert" className="text-sm text-coral">{rangeError}</p>}
        {active && <Button variant="ghost" size="sm" onClick={clear}>Clear all filters</Button>}
      </section>

      <div className="mt-8" aria-live="polite">
        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading events">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[26rem]" />)}</div>
        ) : isError ? (
          <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
        ) : events.length === 0 ? (
          <EmptyState title="No events match those filters" action={active ? <Button variant="accent" onClick={clear}>Clear filters</Button> : undefined}>
            {active ? <><SearchX className="mx-auto mb-2 size-8" aria-hidden />Try a broader search, a different category, or a wider date and price range.</> : "There are no upcoming events right now. Check back soon."}
          </EmptyState>
        ) : (
          <>
            <p className="mb-4 text-sm text-mist">{events.length} {events.length === 1 ? "event" : "events"}</p>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{events.map((e) => <TicketCard key={e.id} event={e} />)}</div>
          </>
        )}
      </div>
    </div>
  );
}
