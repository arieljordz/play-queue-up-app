import { useState, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import AdminSignIn from "./AdminSignIn";

/** Opens the sign-in right here (A4), so that someone who closes it loses nothing. */
export default function AdminLink(props: { className?: string; children: ReactNode }) {
  const [isAsking, setIsAsking] = useState(false);
  const isHere = useLocation().pathname === "/admin";
  const navigate = useNavigate();

  const ask = (event: MouseEvent) => {
    // Opening it in a new tab works as for any link.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!isHere) setIsAsking(true);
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
