import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { adminQuery } from "../../app/queries";
import Dialog from "../../ui/Dialog";
import LoadProblem from "../../ui/LoadProblem";
import { SetupForm, SignInForm } from "./SignInForms";

type Props = { onClose: () => void; onSignedIn?: () => void };

/** Asks for the admin password on top of any page, or lets the first admin set it (A4). */
export default function AdminSignIn({ onClose, onSignedIn }: Props) {
  const { data: status, error, refetch } = useQuery(adminQuery);
  const isSignedIn = status?.signedIn ?? false;
  useEffect(() => {
    if (isSignedIn) onSignedIn?.();
  }, [isSignedIn, onSignedIn]);

  return (
    <Dialog
      title={status && !status.configured ? "Set the admin password" : "Admin sign-in"}
      onClose={onClose}
    >
      {status ? (
        status.configured ? (
          <SignInForm />
        ) : (
          <SetupForm />
        )
      ) : error ? (
        <LoadProblem error={error} retry={refetch} />
      ) : (
        <p role="status">Loading…</p>
      )}
    </Dialog>
  );
}
