import { useMutation, useQuery } from "@tanstack/react-query";
import { Coffee, DoorOpen, Info, LogOut, ShieldUser, UserRound } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { useAdminDoor } from "../features/admin/AdminLink";
import SupportDialog from "../features/support/SupportDialog";
import { showToast } from "../live/roomStore";
import Button, { buttonClass } from "../ui/Button";
import MenuButton from "../ui/MenuButton";
import { api, queryClient } from "./api";
import MyNameDialog from "./MyNameDialog";
import { useMyName } from "./myName";
import { sessionQuery } from "./queries";
import ThemeChoice from "./ThemeChoice";

/** What is needed now and then: theme, name, admin, support, and leaving the room. */
export default function AppMenu() {
  const { name } = useMyName();
  const [naming, setNaming] = useState(false);
  const [supporting, setSupporting] = useState(false);
  const admin = useAdminDoor();
  const isRoom = /^\/room(\/|$)/.test(useLocation().pathname);
  const { data: session } = useQuery({ ...sessionQuery, enabled: isRoom });
  const leave = useMutation({
    mutationFn: () => api("DELETE", "/session"),
    onSuccess: () => {
      queryClient.setQueryData(sessionQuery.queryKey, null);
      void queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
    onError: (error) => showToast(error.message),
  });
  return (
    <>
      <MenuButton label="Menu" title="Menu">
        {(close) => (
          <div className="space-y-3">
            <ThemeChoice />
            <Button
              look="plain"
              icon={UserRound}
              className="w-full"
              onClick={() => {
                close();
                setNaming(true);
              }}
            >
              <span className="min-w-0 truncate">
                {name ? `Your name: ${name}` : "Add your name"}
              </span>
            </Button>
            <Link
              {...admin.link}
              onClick={(event) => {
                admin.link.onClick(event);
                close();
              }}
              className={buttonClass("plain", "w-full")}
            >
              <ShieldUser aria-hidden className="size-5 shrink-0 max-sm:size-4" />
              Admin
            </Link>
            <Button
              look="plain"
              icon={Coffee}
              className="w-full"
              onClick={() => {
                close();
                setSupporting(true);
              }}
            >
              Support
            </Button>
            {isRoom && (
              <>
                <Link to="/" className={buttonClass("plain", "w-full")}>
                  <DoorOpen aria-hidden className="size-5 shrink-0 max-sm:size-4" />
                  All rooms
                </Link>
                <Link to="/about" className={buttonClass("plain", "w-full")}>
                  <Info aria-hidden className="size-5 shrink-0 max-sm:size-4" />
                  About and privacy
                </Link>
              </>
            )}
            {isRoom && session && (
              <Button
                look="plain"
                icon={LogOut}
                className="w-full"
                disabled={leave.isPending}
                onClick={() => {
                  close();
                  leave.mutate();
                }}
              >
                Leave the room
              </Button>
            )}
          </div>
        )}
      </MenuButton>
      {naming && <MyNameDialog onClose={() => setNaming(false)} />}
      {supporting && <SupportDialog onClose={() => setSupporting(false)} />}
      {admin.popup}
    </>
  );
}
