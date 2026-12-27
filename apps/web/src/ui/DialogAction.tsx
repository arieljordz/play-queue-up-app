import type { ReactNode } from "react";

/** The end of a popup: its main button, on the right in every one of them (T8). */
export default function DialogAction({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-end gap-3">{children}</div>;
}
