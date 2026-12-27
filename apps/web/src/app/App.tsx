import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import EnterScreen from "../features/rooms/EnterScreen";
import RoomsScreen from "../features/rooms/RoomsScreen";
import { queryClient } from "./api";
import Notices from "./Notices";
import ThemeButton from "./ThemeButton";

// Loaded when opened, so the first screen appears sooner.
const PlayerScreen = lazy(() => import("../features/player/PlayerScreen"));
const RoomScreen = lazy(() => import("../features/rooms/RoomScreen"));
const AdminScreen = lazy(() => import("../features/admin/AdminScreen"));
const AboutScreen = lazy(() => import("../features/about/AboutScreen"));
const ShareScreen = lazy(() => import("../features/find/ShareScreen"));
const LiveTrial = lazy(() => import("../features/trials/LiveTrial"));
const PlayerTrial = lazy(() => import("../features/trials/PlayerTrial"));

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Routes>
            <Route path="/player" element={<PlayerScreen />} />
            <Route element={<Layout />}>
              <Route path="/" element={<RoomsScreen />} />
              <Route path="/enter/:id" element={<EnterScreen />} />
              <Route path="/room/:tab?/:id?" element={<RoomScreen />} />
              <Route path="/admin" element={<AdminScreen />} />
              <Route path="/about" element={<AboutScreen />} />
              <Route path="/share" element={<ShareScreen />} />
              <Route path="/trial/live" element={<LiveTrial />} />
              <Route path="/trial/player" element={<PlayerTrial />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

/** Every page but the full player. */
function Layout() {
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // The link that was pressed may be gone. Without this, a keyboard or screen reader
  // would start again at the top.
  useEffect(() => {
    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 has-data-wide:pb-36 lg:has-data-wide:max-w-6xl lg:has-data-wide:pb-20">
      <header className="flex items-center justify-between">
        <Link to="/" className="flex min-h-11 items-center gap-2 text-lg font-bold">
          <img src="/icon.svg" alt="" className="size-8" />
          Play Queue Up
        </Link>
        <span className="flex items-center">
          <ThemeButton />
          <Link to="/admin" className="flex min-h-11 items-center px-2 underline">
            Admin
          </Link>
        </span>
      </header>
      <Notices />
      <main ref={main} tabIndex={-1} className="outline-none">
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="text-sm">
        <Link to="/about" className="inline-flex min-h-11 items-center underline">
          About and privacy
        </Link>
      </footer>
    </div>
  );
}
