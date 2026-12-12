import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Skeleton } from "./ui";

/** Redirects anonymous visitors to /login (remembering where they were going); optionally requires admin. */
export function RequireAuth({ admin = false }: { admin?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="mx-auto max-w-6xl p-6"><Skeleton className="h-64" /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (admin && user.role !== "admin") {
    return (
      <div role="alert" className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-3xl font-bold">Admins only</h1>
        <p className="mt-2 text-mist">Your account doesn't have access to this page.</p>
      </div>
    );
  }
  return <Outlet />;
}
