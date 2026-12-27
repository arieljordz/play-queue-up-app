import Button from "./Button";
import Message from "./Message";

/** Shown in place of something that could not be loaded. */
export default function LoadProblem({ error, retry }: { error: Error; retry: () => unknown }) {
  return (
    <div className="space-y-3">
      <Message>{error.message}</Message>
      <Button onClick={() => void retry()}>Try again</Button>
    </div>
  );
}
