import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from "react-router";
import EnterScreen from "../features/rooms/EnterScreen";
import RoomsScreen from "../features/rooms/RoomsScreen";
import { queryClient } from "./api";

// Loaded when opened, so the first screen appears sooner.
const PlayerScreen = lazy(() => import("../features/player/PlayerScreen"));
const RoomScreen = lazy(() => import("../features/rooms/RoomScreen"));
const AdminScreen = lazy(() => import("../features/admin/AdminScreen"));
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
  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4">
      <header className="flex items-center justify-between">
        <Link to="/" className="flex min-h-11 items-center gap-2 text-lg font-bold">
          <img src="/icon.svg" alt="" className="size-8" />
          Play Queue Up
        </Link>
        <Link to="/admin" className="flex min-h-11 items-center px-2 underline">
          Admin
        </Link>
      </header>
      <main>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
