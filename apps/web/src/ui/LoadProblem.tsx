import { RotateCw } from "lucide-react";
import { askAgain } from "../app/serverState";
import Button from "./Button";
import Message from "./Message";

/** Shown in place of something that could not be loaded. Notices looks for data-problem. */
export default function LoadProblem({ error, retry }: { error: Error; retry: () => unknown }) {
  const tryAgain = () => {
    void retry();
    void askAgain();
  };
  return (
    <div data-problem className="space-y-3">
      <Message>{error.message}</Message>
      {/* On the right in a popup, as every button there. */}
      <div className="flex in-[[role=dialog]]:justify-end">
        <Button icon={RotateCw} onClick={tryAgain}>
          Try again
        </Button>
      </div>
    </div>
  );
}
