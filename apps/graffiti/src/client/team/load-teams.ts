import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZGetTeamsSessionResponseSchema } from "@graffiti/shared/types/team/team-session.ts";
import type { TGetTeamsSessionResponse } from "@graffiti/shared/types/team/team-session.ts";
import type { useFateClient } from "react-fate";

import { ViewerTeamsSessionView, viewerTeamsSessionRequest } from "../account/views";

type FateClient = ReturnType<typeof useFateClient>;

/**
 * Reads the signed-in user's teams through fate for `SessionProvider`'s background refresh. Throws when the request
 * fails, which the provider tells apart from a network error.
 */
export const loadTeams = async (fate: FateClient): Promise<TGetTeamsSessionResponse> => {
  const { viewer } = await fate.request(viewerTeamsSessionRequest(), {
    mode: "network-only",
  });

  if (!viewer) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }

  const { data } = await fate.readView(ViewerTeamsSessionView, viewer);

  return parseTeamsSession(data.teamsSession);
};

/**
 * The teams from the viewer's JSON text, with the team dates turned back into `Date`s.
 */
export const parseTeamsSession = (json: string): TGetTeamsSessionResponse =>
  ZGetTeamsSessionResponseSchema.parse(
    JSON.parse(json, (key, value: unknown) =>
      DATE_KEYS.has(key) && typeof value === "string" ? new Date(value) : value,
    ),
  );

const DATE_KEYS = new Set(["createdAt", "updatedAt"]);
