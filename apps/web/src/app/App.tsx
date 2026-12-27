import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router";
import AdminScreen from "../features/admin/AdminScreen";
import EnterScreen from "../features/rooms/EnterScreen";
import RoomScreen from "../features/rooms/RoomScreen";
import RoomsScreen from "../features/rooms/RoomsScreen";
import LiveTrial from "../features/trials/LiveTrial";
import PlayerTrial from "../features/trials/PlayerTrial";
import { queryClient } from "./api";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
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
            <Routes>
              <Route path="/" element={<RoomsScreen />} />
              <Route path="/enter/:id" element={<EnterScreen />} />
              <Route path="/room" element={<RoomScreen />} />
              <Route path="/admin" element={<AdminScreen />} />
              <Route path="/trial/live" element={<LiveTrial />} />
              <Route path="/trial/player" element={<PlayerTrial />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
