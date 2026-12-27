import type { AdminStatus } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import { useTitle } from "../../ui/useTitle";
import AdminSignIn from "./AdminSignIn";
import ManageRooms from "./ManageRooms";
import { signOut } from "./signOut";

export default function AdminScreen() {
  useTitle("Admin");
  const status = useQuery(adminQuery);
  const navigate = useNavigate();
  useSignOutOnLeaving();

  if (!status.data) {
    return status.error ? (
      <LoadProblem error={status.error} retry={status.refetch} />
    ) : (
      <p role="status">Loading…</p>
    );
  }
  if (status.data.signedIn) return <ManageRooms />;
  // Opened by its address, or the hour is over.
  return (
    <>
      <Empty icon={Lock} title="Only for the admin">
        Sign in to manage the rooms.
      </Empty>
      <AdminSignIn onClose={() => void navigate("/")} />
    </>
  );
}

let leaving: ReturnType<typeof setTimeout> | undefined;

/** So nobody finds the admin page open on a shared device. */
function useSignOutOnLeaving() {
  useEffect(() => {
    const leave = () => {
      const status = queryClient.getQueryData<AdminStatus>(adminQuery.queryKey);
      if (status?.signedIn) void signOut().catch(() => {});
    };
    clearTimeout(leaving);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      // In development React unmounts and mounts everything once more at the start.
      // Waiting a moment tells that apart from really leaving.
      leaving = setTimeout(leave);
    };
  }, []);
}
