import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import EnterScreen from "../features/rooms/EnterScreen";
import RoomsScreen from "../features/rooms/RoomsScreen";
import { queryClient } from "./api";
import AppMenu from "./AppMenu";
import Notices from "./Notices";

// Loaded when opened, so the first screen appears sooner.
const PlayerScreen = lazy(() => import("../features/player/PlayerScreen"));
const RoomScreen = lazy(() => import("../features/rooms/RoomScreen"));
const AdminScreen = lazy(() => import("../features/admin/AdminScreen"));
const AboutScreen = lazy(() => import("../features/about/AboutScreen"));
const ShareScreen = lazy(() => import("../features/find/ShareScreen"));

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
              <Route path="/admin/:tab?/:room?" element={<AdminScreen />} />
              <Route path="/about" element={<AboutScreen />} />
              <Route path="/share" element={<ShareScreen />} />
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

  const page = (
    <main
      ref={main}
      tabIndex={-1}
      className="outline-none lg:in-data-whole:min-h-0 lg:in-data-whole:flex-1"
    >
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Outlet />
      </Suspense>
    </main>
  );

  // A room brings its own menu, and on wide screens it fills the window exactly.
  if (/^\/room(\/|$)/.test(pathname)) {
    return (
      <div data-whole="" className="max-lg:mx-auto max-lg:max-w-2xl lg:flex lg:h-dvh lg:flex-col">
        <div className="space-y-2 p-2 empty:hidden">
          <Notices />
        </div>
        {page}
      </div>
    );
  }
  // Choosing a room looks like being in one: a panel that fills the window (T12).
  const isPanel = pathname === "/" || pathname.startsWith("/enter/");
  return (
    <div className={isPanel ? "lg:flex lg:min-h-dvh lg:p-2" : ""}>
      <div className={isPanel ? "lg:min-w-0 lg:flex-1 lg:rounded-2xl lg:bg-surface lg:px-4" : ""}>
        <div className="mx-auto max-w-2xl space-y-4 p-4 sm:space-y-6 lg:has-data-roomy:max-w-6xl">
          <header className="flex items-center justify-between lg:gap-6">
            <Link
              to="/"
              className="flex min-h-11 items-center gap-1.5 font-bold whitespace-nowrap sm:gap-2 sm:text-lg"
            >
              <img src="/icon.svg" alt="" className="size-7 sm:size-8" />
              Play Queue Up
            </Link>
            <AppMenu />
          </header>
          <Notices />
          {page}
          <footer className="text-sm">
            <Link to="/about" className="inline-flex min-h-11 items-center underline">
              About and privacy
            </Link>
          </footer>
        </div>
      </div>
    </div>
  );
}
