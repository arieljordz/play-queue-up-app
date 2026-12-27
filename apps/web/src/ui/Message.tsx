import type { ReactNode } from "react";

const LOOKS = {
  error: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100",
  info: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
};

/** Read out by screen readers as soon as it appears. */
export default function Message({ look = "error", children }: MessageProps) {
  return (
    <p role="alert" className={`rounded-lg p-3 ${LOOKS[look]}`}>
      {children}
    </p>
  );
}
type MessageProps = { look?: keyof typeof LOOKS; children: ReactNode };
