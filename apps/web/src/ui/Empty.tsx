import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Props = { icon: LucideIcon; title: string; children?: ReactNode };

/** Shown where a list would be. The children say what to do next. */
export default function Empty({ icon: Icon, title, children }: Props) {
  return (
    <div className="space-y-1 px-4 py-8 text-center">
      <Icon aria-hidden className="mx-auto mb-3 size-10 text-muted" />
      <p className="font-semibold">{title}</p>
      {children && <p className="text-sm text-muted">{children}</p>}
    </div>
  );
}
