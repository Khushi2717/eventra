import { Menu, Ticket, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive ? "bg-night text-amber" : "text-mist hover:text-ivory"}`;

function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);
  const items = (
    <>
      <NavLink to="/events" className={linkClass} onClick={close}>Events</NavLink>
      {user && <NavLink to="/bookings" className={linkClass} onClick={close}>My bookings</NavLink>}
      {user?.role === "admin" && <NavLink to="/admin" className={linkClass} onClick={close}>Admin</NavLink>}
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-edge/70 bg-ink/85 backdrop-blur-md">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold" onClick={close}>
          <span className="grid size-8 place-items-center rounded-lg bg-amber text-ink"><Ticket className="size-5" aria-hidden /></span>Eventra
        </Link>
        <div className="hidden items-center gap-1 md:flex">{items}</div>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <span className="mr-1 text-sm text-mist">{user.name}</span>
              <Button variant="ghost" size="sm" onClick={() => { logout(); navigate("/"); }}>Sign out</Button>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-ivory hover:text-amber">Sign in</Link>
              <Link to="/register" className="rounded-xl bg-violet px-4 py-2 text-sm font-semibold text-white hover:bg-[#5a3ce6]">Create account</Link>
            </>
          )}
        </div>
        <button className="rounded-lg p-2 md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
        </button>
      </nav>
      {open && (
        <div className="flex flex-col gap-1 border-t border-edge/70 px-4 pb-4 pt-2 md:hidden">
          {items}
          {user ? <Button variant="ghost" className="mt-2" onClick={() => { close(); logout(); navigate("/"); }}>Sign out ({user.name})</Button> : (
            <div className="mt-2 flex gap-2">
              <Link to="/login" onClick={close} className="flex-1 rounded-xl border border-edge px-4 py-2.5 text-center text-sm font-semibold">Sign in</Link>
              <Link to="/register" onClick={close} className="flex-1 rounded-xl bg-violet px-4 py-2.5 text-center text-sm font-semibold text-white">Create account</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-edge/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-mist sm:flex-row sm:justify-between sm:px-6">
        <div>
          <p className="font-display text-lg font-bold text-ivory">Eventra</p>
          <p className="mt-1 max-w-xs">Real-time seat inventory, instant confirmation and free cancellation until the event starts.</p>
        </div>
        <ul className="flex gap-6">
          <li><Link className="hover:text-amber" to="/events">Browse events</Link></li>
          <li><Link className="hover:text-amber" to="/bookings">My bookings</Link></li>
          <li><Link className="hover:text-amber" to="/register">Create account</Link></li>
        </ul>
      </div>
      <p className="border-t border-edge/70 px-4 py-4 text-center text-xs text-mist">Built for the Incubyte Software Craftsperson Apprenticeship assessment.</p>
    </footer>
  );
}

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-amber focus:px-4 focus:py-2 focus:text-ink">Skip to content</a>
      <Navbar />
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}
