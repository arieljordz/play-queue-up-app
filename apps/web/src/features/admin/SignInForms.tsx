import { MIN_PASSWORD, type AdminStatus } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { ApiError, api, queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Field from "../../ui/Field";
import Message from "../../ui/Message";

const signedIn = () =>
  queryClient.setQueryData<AdminStatus>(adminQuery.queryKey, { configured: true, signedIn: true });

export function SignInForm() {
  const [password, setPassword] = useState("");
  const signIn = useMutation({
    mutationFn: () => api("POST", "/admin/session", { password }),
    onSuccess: signedIn,
    onError: () => setPassword(""),
  });
  return (
    <SecretForm title="Admin" action="Sign in" onSubmit={signIn.mutate} {...signIn}>
      <Field
        label="Admin password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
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
    <SecretForm title="Set the admin password" action="Save" onSubmit={setup.mutate} {...setup}>
      <Field
        label="Setup code"
        hint="ADMIN_SETUP_CODE in the server's settings"
        type="password"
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
    <SecretForm action="Change password" onSubmit={change.mutate} {...change}>
      <Field
        label="Current password"
        type="password"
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
    <Field
      label="New password"
      hint={`At least ${MIN_PASSWORD} characters`}
      type="password"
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
  title?: string;
  action: string;
  onSubmit: () => void;
  isPending: boolean;
  error: Error | null;
  children: ReactNode;
};

function SecretForm({ title, action, onSubmit, isPending, error, children }: SecretFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  const left = error instanceof ApiError ? error.attemptsLeft : undefined;
  return (
    <form onSubmit={submit} className="space-y-4">
      {title && <h1 className="text-2xl font-bold">{title}</h1>}
      {children}
      {error && (
        <Message>
          {error.message}
          {left !== undefined && `. ${left} ${left === 1 ? "try" : "tries"} left.`}
        </Message>
      )}
      <Button type="submit" disabled={isPending}>
        {action}
      </Button>
    </form>
  );
}
