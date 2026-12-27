import { useState, type ComponentProps, type MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { queryClient } from "../../app/api";
import { adminQuery } from "../../app/queries";
import AdminSignIn from "./AdminSignIn";

/** Opens the sign-in right here (A4), so that someone who closes it loses nothing. */
export default function AdminLink(props: Omit<ComponentProps<typeof Link>, "to">) {
  const [isAsking, setIsAsking] = useState(false);
  const isHere = /^\/admin(\/|$)/.test(useLocation().pathname);
  const navigate = useNavigate();

  /** A trusted device goes straight in (A6). A slow answer is waited for in the popup. */
  const open = async () => {
    const soon = new Promise<null>((resolve) => setTimeout(resolve, 500, null));
    const status = await Promise.race([queryClient.fetchQuery(adminQuery).catch(() => null), soon]);
    if (status?.signedIn) void navigate("/admin");
    else setIsAsking(true);
  };
  const ask = (event: MouseEvent) => {
    // Opening it in a new tab works as for any link.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!isHere) void open();
  };
  return (
    <>
      <Link to="/admin" aria-current={isHere ? "page" : undefined} onClick={ask} {...props} />
      {isAsking && (
        <AdminSignIn
          onClose={() => setIsAsking(false)}
          onSignedIn={() => {
            setIsAsking(false);
            void navigate("/admin");
          }}
        />
      )}
    </>
  );
}
