import type { AdminStatus } from "@pqu/shared";
import { queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";

export async function signOut() {
  queryClient.setQueryData<AdminStatus>(
    adminQuery.queryKey,
    (status) => status && { ...status, signedIn: false },
  );
  // keepalive: also completes while the page is closing.
  await fetch("/api/admin/session", { method: "DELETE", keepalive: true });
}
