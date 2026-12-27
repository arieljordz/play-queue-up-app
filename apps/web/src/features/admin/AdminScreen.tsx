import type { AdminStatus } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import LoadProblem from "../../ui/LoadProblem";
import { useTitle } from "../../ui/useTitle";
import ManageRooms from "./ManageRooms";
import { SetupForm, SignInForm } from "./SignInForms";
import { signOut } from "./signOut";

export default function AdminScreen() {
  useTitle("Admin");
  const status = useQuery(adminQuery);
  useSignOutOnLeaving();

  if (!status.data) {
    return status.error ? (
      <LoadProblem error={status.error} retry={status.refetch} />
    ) : (
      <p role="status">Loading…</p>
    );
  }
  if (!status.data.configured) return <SetupForm />;
  return status.data.signedIn ? <ManageRooms /> : <SignInForm />;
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
