import type { CopyResult, Room } from "@pqu/shared";
import { useMutation } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { api, queryClient } from "../../app/api";
import { adminLibraryPath } from "../../app/queries";
import Button from "../../ui/Button";
import Dialog from "../../ui/Dialog";
import DialogAction from "../../ui/DialogAction";
import Message from "../../ui/Message";
import RoomLabel from "../rooms/RoomLabel";

type Props = {
  from: Room;
  to: Room[];
  videoIds: string[];
  title: string;
  onClose: () => void;
};

const resultText = ({ added, already, leftOut }: CopyResult) =>
  [
    `${added.toLocaleString("en")} added`,
    already > 0 && `${already.toLocaleString("en")} already there`,
    leftOut > 0 && `${leftOut.toLocaleString("en")} did not fit`,
  ]
    .filter(Boolean)
    .join(", ");

/** Copies videos to the libraries of ticked rooms, then says what happened in each (A5). */
export default function CopyVideos({ from, to, videoIds, title, onClose }: Props) {
  const [ticked, setTicked] = useState<string[]>([]);
  const copy = useMutation({
    mutationFn: () =>
      api<{ results: CopyResult[] }>("POST", `${adminLibraryPath(from.id)}/copy`, {
        videoIds,
        roomIds: ticked,
      }),
    // Also after a problem: some rooms may have been done already.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["admin-library"] }),
  });

  if (copy.data) {
    return (
      <Dialog title="Copied" onClose={onClose}>
        <ul role="status" className="space-y-3">
          {copy.data.results.map((result) => {
            const room = to.find(({ id }) => id === result.roomId);
            return (
              room && (
                <li key={room.id}>
                  <RoomLabel room={room}>{resultText(result)}</RoomLabel>
                </li>
              )
            );
          })}
        </ul>
        <DialogAction>
          <Button icon={Check} onClick={onClose}>
            Done
          </Button>
        </DialogAction>
      </Dialog>
    );
  }
  return (
    <Dialog title={title} onClose={onClose}>
      {to.length === 0 ? (
        <p>There is no other room to copy to.</p>
      ) : (
        <>
          <fieldset className="space-y-1" disabled={copy.isPending}>
            <legend className="mb-1 font-medium">To the library of</legend>
            {to.map((room) => (
              <label
                key={room.id}
                className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-2 py-1 hover:bg-hover"
              >
                <input
                  type="checkbox"
                  checked={ticked.includes(room.id)}
                  onChange={(event) =>
                    setTicked(
                      event.target.checked
                        ? [...ticked, room.id]
                        : ticked.filter((id) => id !== room.id),
                    )
                  }
                  className="size-5 shrink-0 accent-primary"
                />
                <RoomLabel room={room} />
              </label>
            ))}
          </fieldset>
          {copy.error && <Message>{copy.error.message}</Message>}
          <DialogAction>
            <Button
              icon={Copy}
              disabled={ticked.length === 0 || copy.isPending}
              onClick={() => copy.mutate()}
            >
              {copy.isPending ? "Copying…" : "Copy"}
            </Button>
          </DialogAction>
        </>
      )}
    </Dialog>
  );
}
