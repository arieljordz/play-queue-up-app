import { BrowserRouter, Link, Route, Routes } from "react-router";
import LiveTrial from "../features/trials/LiveTrial";
import PlayerTrial from "../features/trials/PlayerTrial";

function Start() {
  return (
    <ul className="list-disc space-y-2 pl-5">
      <li>
        <Link className="underline" to="/trial/live">
          Trial 1: live connection
        </Link>
      </li>
      <li>
        <Link className="underline" to="/trial/player">
          Trial 2: background playback
        </Link>
      </li>
    </ul>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <main className="mx-auto max-w-2xl space-y-5 p-4">
        <h1 className="text-2xl font-bold">
          <Link to="/">Play Queue Up</Link>
        </h1>
        <Routes>
          <Route path="/trial/live" element={<LiveTrial />} />
          <Route path="/trial/player" element={<PlayerTrial />} />
          <Route path="*" element={<Start />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
