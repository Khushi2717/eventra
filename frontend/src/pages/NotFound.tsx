import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-28 text-center">
      <h1 className="text-5xl font-bold">Page not found</h1>
      <p className="mt-3 text-mist">That link doesn't lead anywhere. Head back to the events.</p>
      <Link to="/events" className="mt-6 inline-block rounded-xl bg-violet px-5 py-3 font-semibold text-white">Browse events</Link>
    </div>
  );
}
