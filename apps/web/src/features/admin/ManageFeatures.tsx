import type { AdminStatus } from "@pqu/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { api, queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import Dialog from "../../ui/Dialog";
import Message from "../../ui/Message";
import { forgetAnswers, TrustForm } from "./SignInForms";

/** What the admin can switch on and off. */
export default function ManageFeatures() {
  const id = useId();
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
      <div className="flex items-center gap-4 rounded-xl border border-line bg-surface p-4">
        <div className="min-w-0 flex-1 space-y-1">
          <label htmlFor={id} className="block font-medium">
            Ask for the admin password on this device
          </label>
          <p id={`${id}-about`} className="text-sm text-muted">
            Off: anyone using this device can open the admin page. Don&apos;t turn it off on a
            shared TV or tablet.
          </p>
        </div>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={isAsked}
          aria-describedby={`${id}-about`}
          disabled={turnOn.isPending}
          onClick={() => (isAsked ? setTurningOff(true) : turnOn.mutate())}
          className="group flex min-h-11 shrink-0 items-center rounded-lg px-1 disabled:opacity-50"
        >
          <span className="flex h-7 w-12 items-center rounded-full border border-muted bg-raised p-0.5 group-aria-checked:border-accent group-aria-checked:bg-accent">
            <span className="size-5 rounded-full bg-muted transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-white" />
          </span>
        </button>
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
