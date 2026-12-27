import type { ErrorBody, ErrorCode } from "@pqu/shared";

type Extra = Omit<ErrorBody["error"], "code" | "message">;

/** An error whose message is meant for the person using the app. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly extra: Extra = {},
  ) {
    super(message);
  }
  toBody(): ErrorBody {
    return { error: { code: this.code, message: this.message, ...this.extra } };
  }
}

export const roomGone = () => new AppError(404, "NOT_FOUND", "This room no longer exists");
