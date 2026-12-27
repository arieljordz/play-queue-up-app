// Messages of the phase 0 live connection trial. Removed once the real queue exists.
import { z } from "zod";

/** Only an id and a counter: the trial page is public, so it must not carry free text. */
export const trialPing = z.object({
  deviceId: z.string().regex(/^[a-z0-9]{4}$/),
  seq: z.number().int().min(1).max(1_000_000),
});
export type TrialPing = z.infer<typeof trialPing>;

/** Sent on every connection, so a device can tell when it reached a restarted server. */
export type ServerHello = { instanceId: string; startedAt: number };

export type TrialServerToClient = {
  "server:hello": (hello: ServerHello) => void;
  "trial:devices": (count: number) => void;
  "trial:ping": (ping: TrialPing) => void;
};

export type TrialClientToServer = {
  "trial:ping": (ping: TrialPing, reply: (result: { ok: boolean }) => void) => void;
};
