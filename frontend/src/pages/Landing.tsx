import { motion } from "framer-motion";
import { ArrowRight, Armchair, CalendarSearch, Clapperboard, Dumbbell, Lightbulb, Mic2, PartyPopper, Ticket, Undo2 } from "lucide-react";
import { Link } from "react-router-dom";
import { TicketCard } from "../components/TicketCard";
import { Skeleton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useEvents } from "../lib/queries";
import { CATEGORIES } from "../lib/types";

const CATEGORY_META = {
  concert: { icon: Mic2, blurb: "Live music, from club nights to open-air stages" },
  conference: { icon: Lightbulb, blurb: "Talks and summits worth leaving your desk for" },
  sports: { icon: Dumbbell, blurb: "Match days, derbies and city runs" },
  theatre: { icon: Clapperboard, blurb: "Plays, stand-up and intimate stages" },
  festival: { icon: PartyPopper, blurb: "Full days and nights, outdoors" },
  workshop: { icon: Armchair, blurb: "Hands-on sessions where you build something" },
} as const;

function HeroTicket() {
  return (
    <motion.div aria-hidden initial={{ opacity: 0, rotate: 8, y: 30 }} animate={{ opacity: 1, rotate: -4, y: 0 }} transition={{ type: "spring", stiffness: 70, damping: 14 }}
      className="ticket mx-auto w-full max-w-sm shadow-2xl shadow-black/50" style={{ ["--perf" as string]: "68%" }}>
      <div className="relative h-52 overflow-hidden rounded-t-[18px] bg-violet">
        <div className="absolute inset-0 grain" />
        <div className="absolute -right-8 -top-10 size-44 rounded-full bg-coral" />
        <div className="absolute -bottom-12 left-6 size-36 rounded-full bg-amber" />
        <p className="absolute bottom-4 right-5 font-display text-4xl font-bold text-ivory">Admit one</p>
      </div>
      <div className="px-6 pb-5 pt-5">
        <p className="font-display text-2xl font-semibold">Your name here</p>
        <p className="mt-1 text-sm text-graphite">Confirmed the moment you book</p>
      </div>
      <div className="perforation" />
      <div className="flex items-center justify-between px-6 py-5">
        <div className="flex h-10 items-end gap-[3px]">{Array.from({ length: 28 }, (_, i) => <span key={i} className="w-[3px] bg-ink" style={{ height: `${40 + ((i * 37) % 60)}%` }} />)}</div>
        <Ticket className="size-6 text-violet" />
      </div>
    </motion.div>
  );
}

function ComingUp() {
  const { user } = useAuth();
  const { data, isLoading } = useEvents({}, !!user); // listings are protected: never fetch while logged out
  if (!user) {
    return (
      <div className="rounded-2xl border border-dashed border-edge p-8 text-center sm:p-12">
        <h3 className="text-2xl font-semibold">See what's on near you</h3>
        <p className="mx-auto mt-2 max-w-md text-mist">Event listings, prices and live seat counts are available to signed-in members. Creating an account is free.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="rounded-xl bg-amber px-5 py-3 font-semibold text-ink hover:bg-[#ffc95c]">Create free account</Link>
          <Link to="/login" className="rounded-xl border border-edge px-5 py-3 font-semibold hover:bg-night">Sign in</Link>
        </div>
      </div>
    );
  }
  if (user && isLoading) return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-96" />)}</div>;
  const soonest = (data ?? []).slice(0, 3);
  const almostGone = (data ?? []).filter((e) => !e.is_sold_out && e.seats_available <= 10).slice(0, 3);
  if (soonest.length === 0) return <p className="text-mist">No upcoming events yet. Check back soon.</p>;
  return (
    <div className="space-y-14">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{soonest.map((e) => <TicketCard key={e.id} event={e} />)}</div>
      {almostGone.length > 0 && (
        <div>
          <h3 className="mb-5 text-2xl font-semibold">Almost gone</h3>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{almostGone.map((e) => <TicketCard key={e.id} event={e} />)}</div>
        </div>
      )}
    </div>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-violet/30 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1.15fr_1fr] md:py-28">
          <div>
            <h1 className="text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">Your seat is waiting.</h1>
            <p className="mt-6 max-w-lg text-lg text-mist">Book concerts, conferences, matches and plays in a few taps. Seat counts update live, and if plans change you can cancel until the event starts.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <Link to="/events" className="inline-flex items-center gap-2 rounded-xl bg-amber px-6 py-3.5 font-semibold text-ink hover:bg-[#ffc95c]">Browse events <ArrowRight className="size-5" aria-hidden /></Link>
              ) : (
                <>
                  <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-amber px-6 py-3.5 font-semibold text-ink hover:bg-[#ffc95c]">Create free account <ArrowRight className="size-5" aria-hidden /></Link>
                  <Link to="/login" className="rounded-xl border border-edge px-6 py-3.5 font-semibold hover:bg-night">Sign in</Link>
                </>
              )}
            </div>
          </div>
          <HeroTicket />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="coming-up">
        <h2 id="coming-up" className="mb-6 text-3xl font-bold">Coming up</h2>
        <ComingUp />
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6" aria-labelledby="categories">
        <h2 id="categories" className="mb-6 text-3xl font-bold">Find your kind of night</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c) => {
            const { icon: Icon, blurb } = CATEGORY_META[c];
            return (
              <li key={c}>
                <Link to={`/events?category=${c}`} className="flex h-full items-start gap-4 rounded-2xl border border-edge bg-night/60 p-5 transition-colors hover:border-amber">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet/25 text-amber"><Icon className="size-5" aria-hidden /></span>
                  <span><span className="block text-lg font-semibold capitalize">{c}</span><span className="text-sm text-mist">{blurb}</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6" aria-labelledby="how">
        <h2 id="how" className="mb-8 text-3xl font-bold">How booking works</h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {[
            { icon: CalendarSearch, t: "Find an event", d: "Search by name or venue, then narrow by category, date and price." },
            { icon: Ticket, t: "Pick your tickets", d: "Choose how many seats you need. The total updates as you go, and you confirm before anything is booked." },
            { icon: Undo2, t: "Change of plans?", d: "Cancel from My bookings until the event starts. Your seats return to sale immediately." },
          ].map((s, i) => (
            <li key={s.t} className="rounded-2xl border border-edge p-6">
              <div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-full bg-amber font-display font-bold text-ink">{i + 1}</span><s.icon className="size-5 text-mist" aria-hidden /></div>
              <h3 className="mt-4 text-xl font-semibold">{s.t}</h3>
              <p className="mt-1.5 text-mist">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
