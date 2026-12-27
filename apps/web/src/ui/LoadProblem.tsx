import Button from "./Button";
import { RotateCw } from "lucide-react";
import Message from "./Message";

/** Shown in place of something that could not be loaded. */
export default function LoadProblem({ error, retry }: { error: Error; retry: () => unknown }) {
  return (
    <div className="space-y-3">
      <Message>{error.message}</Message>
      {/* On the right in a popup, as every button there. */}
      <div className="flex in-[[role=dialog]]:justify-end">
        <Button icon={RotateCw} onClick={() => void retry()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
