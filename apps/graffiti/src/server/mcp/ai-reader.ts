import type { ContentBlock } from "@modelcontextprotocol/server";

import type { AiConnection } from "../ai-access/connections";
import type { AiThing } from "../ai-access/reads";
import type { ActiveMembership } from "../team/get-active-team";

/** Who an AI app is reading for. */
export type AiReader = {
  connection: AiConnection;
  membership: ActiveMembership;
  now: Date;
};

export type AiAnswer = {
  content: Array<ContentBlock>;
  /** What was opened, for the record that admins see. */
  thing?: AiThing;
};
