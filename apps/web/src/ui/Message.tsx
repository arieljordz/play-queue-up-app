import type { ReactNode } from "react";

const LOOKS = {
  error: "bg-accent-soft text-accent-ink",
  info: "border-l-4 border-warning bg-raised",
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
