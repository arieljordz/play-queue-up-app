import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { sessionQuery } from "../../app/queries";
import LoadProblem from "../../ui/LoadProblem";
import { setFind } from "./findStore";

/** Opened by the phone's Share button, with a video from the YouTube app (F6). */
export default function ShareScreen() {
  const [params] = useSearchParams();
  const session = useQuery(sessionQuery);
  useState(() => {
    // YouTube puts the link in the text. Other apps use the address.
    const shared = ["url", "text", "title"].map((name) => params.get(name)).filter(Boolean);
    setFind({ text: shared.join(" ").slice(0, 2000), search: null });
  });

  if (session.error) return <LoadProblem error={session.error} retry={session.refetch} />;
  if (session.isPending) return <p role="status">Loading…</p>;
  if (session.data) return <Navigate to="/room/find" replace />;
  // The link waits in Find until they have entered a room.
  return <Navigate to="/" replace state={{ notice: "Enter a room to add the shared video." }} />;
}
