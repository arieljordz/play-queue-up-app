import type { AdminStatus } from "@pqu/shared";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  ChartColumn,
  DoorOpen,
  KeyRound,
  Library,
  Lock,
  LogOut,
  ToggleRight,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import Empty from "../../ui/Empty";
import LoadProblem from "../../ui/LoadProblem";
import { useTitle } from "../../ui/useTitle";
import AdminSignIn from "./AdminSignIn";
import ManageBackup from "./ManageBackup";
import ManageFeatures from "./ManageFeatures";
import ManageLibrary from "./ManageLibrary";
import ManageRooms from "./ManageRooms";
import { ChangePasswordForm } from "./SignInForms";
import YouTubeUsage from "./YouTubeUsage";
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
  if (status.data.signedIn) return <SignedIn trusted={status.data.trusted} />;
  // Opened by its address, or the hour is over.
  return (
    <>
      <Empty icon={Lock} title="Only for the admin">
        Sign in to manage the rooms and their libraries.
      </Empty>
      <AdminSignIn onClose={() => void navigate("/")} />
    </>
  );
}

const TABS = [
  { name: "rooms", to: "/admin", label: "Rooms", icon: DoorOpen },
  { name: "library", to: "/admin/library", label: "Library", icon: Library },
  { name: "usage", to: "/admin/usage", label: "Usage", icon: ChartColumn },
  { name: "backup", to: "/admin/backup", label: "Backup", icon: Archive },
  { name: "features", to: "/admin/features", label: "Features", icon: ToggleRight },
] as const;

function SignedIn({ trusted }: { trusted: boolean }) {
  const { tab: wanted, room } = useParams();
  const tab = TABS.find(({ name }) => name === wanted)?.name ?? "rooms";
  const navigate = useNavigate();
  const [changing, setChanging] = useState(false);
  const [changed, setChanged] = useState(false);

  return (
    <div data-roomy className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold">Admin</h1>
        <div className="flex gap-2">
          <Button
            look="plain"
            icon={KeyRound}
            onClick={() => {
              setChanged(false);
              setChanging(true);
            }}
          >
            Password
          </Button>
          {/* Leaving the page signs out, except on a trusted device (A6). */}
          {!trusted && (
            <Button look="plain" icon={LogOut} onClick={() => void navigate("/")}>
              Sign out
            </Button>
          )}
        </div>
      </div>
      <p role="status" className="rounded-lg bg-raised p-3 empty:hidden">
        {changed && "The admin password was changed. Every other device has to sign in again."}
      </p>
      <nav aria-label="Admin" className="flex gap-1 border-b border-line">
        {TABS.map(({ name, to, label, icon: Icon }) => (
          <Link
            key={name}
            to={to}
            aria-current={name === tab ? "page" : undefined}
            onClick={() => setChanged(false)}
            className="flex min-h-11 items-center gap-2 border-b-2 border-transparent px-4 font-medium aria-[current=page]:border-accent max-sm:flex-1 max-sm:justify-center max-sm:flex-col max-sm:gap-0.5 max-sm:px-1 max-sm:py-1.5 max-sm:text-xs"
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
      {tab === "rooms" && <ManageRooms />}
      {tab === "library" && <ManageLibrary roomId={room} />}
      {tab === "usage" && <YouTubeUsage />}
      {tab === "backup" && <ManageBackup />}
      {tab === "features" && <ManageFeatures />}
      {changing && (
        <Dialog title="Change password" onClose={() => setChanging(false)}>
          <ChangePasswordForm
            onDone={() => {
              setChanging(false);
              setChanged(true);
            }}
          />
        </Dialog>
      )}
    </div>
  );
}

let leaving: ReturnType<typeof setTimeout> | undefined;

/** So nobody finds the admin page open on a shared device. */
function useSignOutOnLeaving() {
  useEffect(() => {
    const leave = () => {
      const status = queryClient.getQueryData<AdminStatus>(adminQuery.queryKey);
      if (status?.signedIn && !status.trusted) void signOut().catch(() => {});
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
