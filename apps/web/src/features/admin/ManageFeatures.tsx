import type { AdminStatus } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import Dialog from "../../ui/Dialog";
import Message from "../../ui/Message";
import Switch from "../../ui/Switch";
import { forgetAnswers, TrustForm } from "./SignInForms";

/** What the admin can switch on and off. */
export default function ManageFeatures() {
  const { data: status } = useQuery(adminQuery);
  const [turningOff, setTurningOff] = useState(false);
  const isAsked = !status?.trusted;
  const turnOn = useMutation({
    onMutate: forgetAnswers,
    mutationFn: () => api("DELETE", "/admin/trust"),
    onSuccess: () =>
      queryClient.setQueryData<AdminStatus>(
        adminQuery.queryKey,
        (before) => before && { ...before, trusted: false },
      ),
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Features</h2>
      <div className="rounded-xl border border-line bg-surface p-4">
        <Switch
          label="Ask for the admin password on this device"
          hint="Off: anyone using this device can open the admin page. Don't turn it off on a shared TV or tablet."
          checked={isAsked}
          disabled={turnOn.isPending}
          onChange={(wanted) => (wanted ? turnOn.mutate() : setTurningOff(true))}
        />
      </div>
      {turnOn.error && <Message>{turnOn.error.message}</Message>}
      {turningOff && (
        <Dialog title="Stop asking on this device?" onClose={() => setTurningOff(false)}>
          <TrustForm onDone={() => setTurningOff(false)} />
        </Dialog>
      )}
    </div>
  );
}
