import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ShieldUser } from "lucide-react";
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import AdminLink from "../features/admin/AdminLink";
import EnterScreen from "../features/rooms/EnterScreen";
import RoomsScreen from "../features/rooms/RoomsScreen";
import { queryClient } from "./api";
import MyNameButton from "./MyNameButton";
import Notices from "./Notices";
import ThemeButton from "./ThemeButton";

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
  // Where a wide room puts its name and buttons, instead of in a second row.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const { pathname } = useLocation();
  // The link that was pressed may be gone. Without this, a keyboard or screen reader
  // would start again at the top.
  useEffect(() => {
    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:space-y-6 max-lg:has-data-wide:pb-[calc(11rem+env(safe-area-inset-bottom))] lg:has-data-roomy:max-w-6xl lg:has-data-wide:max-w-[150rem] lg:has-data-wide:pb-20 xl:has-data-wide:px-8 pane:has-data-wide:flex pane:has-data-wide:h-dvh pane:has-data-wide:flex-col pane:has-data-wide:pb-1">
      <header className="flex items-center justify-between lg:gap-6">
        <Link
          to="/"
          className="flex min-h-11 items-center gap-1.5 font-bold whitespace-nowrap sm:gap-2 sm:text-lg"
        >
          <img src="/icon.svg" alt="" className="size-7 sm:size-8" />
          Play Queue Up
        </Link>
        <div ref={setSlot} className="min-w-0 flex-1 empty:hidden" />
        <span className="flex items-center">
          <MyNameButton />
          <ThemeButton />
          <AdminLink
            aria-label="Admin"
            title="Admin"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-line aria-[current]:bg-accent-soft aria-[current]:text-accent-ink"
          >
            <ShieldUser aria-hidden className="size-5" />
          </AdminLink>
        </span>
      </header>
      <Notices />
      <main
        ref={main}
        tabIndex={-1}
        className="outline-none pane:has-data-wide:mb-1! pane:has-data-wide:min-h-0 pane:has-data-wide:flex-1"
      >
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Outlet context={slot} />
        </Suspense>
      </main>
      <footer className="text-sm">
        <Link to="/about" className="inline-flex min-h-11 items-center underline pane:min-h-7">
          About and privacy
        </Link>
      </footer>
    </div>
  );
}
