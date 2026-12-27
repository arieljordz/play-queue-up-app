import { useState } from "react";
import Button from "../../ui/Button";

export default function TrialLog({ lines }: { lines: string[] }) {
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([navigator.userAgent, ...lines].join("\n"));
      setCopied("Copied");
    } catch {
      setCopied("Could not copy. Select the text instead.");
    }
  };
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-3">
        <h3 className="font-semibold">Log</h3>
        <Button onClick={copy} disabled={lines.length === 0}>
          Copy
        </Button>
        <span role="status">{copied}</span>
      </div>
      <pre className="max-h-96 overflow-auto rounded-lg bg-neutral-100 p-3 text-xs dark:bg-neutral-900">
        {lines.join("\n") || "Nothing yet."}
      </pre>
    </section>
  );
}
