import { MIN_PASSWORD, type AdminStatus } from "@pqu/shared";
import { type LucideIcon, Check, KeyRound, LogIn } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, api, queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Message from "../../ui/Message";
import PasswordField from "../../ui/PasswordField";

const signedIn = () =>
  queryClient.setQueryData<AdminStatus>(adminQuery.queryKey, { configured: true, signedIn: true });

export function SignInForm() {
  const field = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const signIn = useMutation({
    mutationFn: () => api("POST", "/admin/session", { password }),
    onSuccess: signedIn,
    onError: () => {
      setPassword("");
      field.current?.focus(); // Ready for the next try.
    },
  });
  return (
    <SecretForm icon={LogIn} action="Sign in" onSubmit={signIn.mutate} isPending={signIn.isPending}>
      <PasswordField
        ref={field}
        label="Admin password"
        autoComplete="current-password"
        required
        autoFocus
        error={signIn.error && <Problem error={signIn.error} />}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <p className="text-sm text-muted">
        You are signed out after an hour, or when you leave the admin page.
      </p>
    </SecretForm>
  );
}

export function SetupForm() {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const setup = useMutation({
    mutationFn: () => api("POST", "/admin/setup", { code, password }),
    onSuccess: signedIn,
  });
  return (
    <SecretForm icon={Check} action="Save" onSubmit={setup.mutate} {...setup}>
      <PasswordField
        label="Setup code"
        hint="ADMIN_SETUP_CODE in the server's settings"
        autoComplete="off"
        required
        autoFocus
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <NewPasswordField value={password} onValue={setPassword} />
    </SecretForm>
  );
}

export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const change = useMutation({
    mutationFn: () => api("PUT", "/admin/password", { current, password }),
    onSuccess: onDone,
  });
  return (
    <SecretForm icon={KeyRound} action="Change password" onSubmit={change.mutate} {...change}>
      <PasswordField
        label="Current password"
        autoFocus
        autoComplete="current-password"
        required
        value={current}
        onChange={(event) => setCurrent(event.target.value)}
      />
      <NewPasswordField value={password} onValue={setPassword} />
    </SecretForm>
  );
}

function NewPasswordField(props: { value: string; onValue: (value: string) => void }) {
  return (
    <PasswordField
      label="New password"
      hint={`At least ${MIN_PASSWORD} characters`}
      autoComplete="new-password"
      required
      minLength={MIN_PASSWORD}
      maxLength={100}
      value={props.value}
      onChange={(event) => props.onValue(event.target.value)}
    />
  );
}

type SecretFormProps = {
  icon: LucideIcon;
  action: string;
  onSubmit: () => void;
  isPending: boolean;
  /** Not given when a field shows it. */
  error?: Error | null;
  children: ReactNode;
};

function SecretForm({ icon, action, onSubmit, isPending, error, children }: SecretFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      {error && (
        <Message>
          <Problem error={error} />
        </Message>
      )}
      <Button type="submit" icon={icon} className="w-full" disabled={isPending}>
        {isPending ? "Checking…" : action}
      </Button>
    </form>
  );
}

function Problem({ error }: { error: Error }) {
  const left = error instanceof ApiError ? error.attemptsLeft : undefined;
  return (
    <>
      {error.message}
      {left !== undefined && `. ${left} ${left === 1 ? "try" : "tries"} left.`}
    </>
  );
}
