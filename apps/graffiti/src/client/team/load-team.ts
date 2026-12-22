import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZTeamSessionSchema } from "@graffiti/shared/types/team/team-session.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";
import type { useFateClient } from "react-fate";

import { ViewerTeamSessionView, viewerTeamSessionRequest } from "../account/views";

type FateClient = ReturnType<typeof useFateClient>;

/**
 * Reads the signed-in user's team through fate for `SessionProvider`'s background refresh. Throws when the request
 * fails, which the provider tells apart from a network error.
 */
export const loadTeam = async (fate: FateClient): Promise<TeamSession | null> => {
  const { viewer } = await fate.request(viewerTeamSessionRequest(), {
    mode: "network-only",
  });

  if (!viewer) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const { data } = await fate.readView(ViewerTeamSessionView, viewer);

  return data.teamSession === null ? null : parseTeamSession(data.teamSession);
};

/**
 * The team from the viewer's JSON text, with its dates turned back into `Date`s.
 */
export const parseTeamSession = (json: string): TeamSession =>
  ZTeamSessionSchema.parse(
    JSON.parse(json, (key, value: unknown) =>
      DATE_KEYS.has(key) && typeof value === "string" ? new Date(value) : value,
    ),
  );

const DATE_KEYS = new Set(["createdAt", "updatedAt"]);
