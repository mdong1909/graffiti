import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

/**
 * Accepts or declines a team invite by the token from its email. Works signed out: the token is the proof.
 */
export const postTeamInviteAction = async (
  { token }: { token: string },
  action: "accept" | "decline",
) => {
  const response = await fetch(`/api/invite/${encodeURIComponent(token)}/${action}`, {
    method: "POST",
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);

    throw (
      AppError.parseFromJSON(body) ??
      new AppError(AppErrorCode.UNKNOWN_ERROR, { statusCode: response.status })
    );
  }
};
