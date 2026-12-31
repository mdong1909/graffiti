import { nanoid } from "nanoid";

import { logAiRead } from "../../../src/server/ai-access/reads";
import { AI_READ_SCOPE } from "../../../src/server/ai-access/resource";
import { setAiAccess } from "../../../src/server/ai-access/set-ai-access";
import { db } from "../../client";
import { oauthClients, oauthConsents } from "../../schema/index";
import type { People } from "./people";

type AiAppsStory = {
  estateId: number;
  people: People;
  /** A file that an app has opened. */
  fileId: string;
};

/** An admin lets people connect AI apps. One person's has read a file, and another's nothing yet. */
export const connectAiApps = async ({ estateId, people, fileId }: AiAppsStory) => {
  const { admin, council, marcus } = people;

  await setAiAccess(admin.id, true);

  const connection = await connectApp(council.id, "Claude");

  await connectApp(marcus.id, "ChatGPT");
  await logAiRead({ connection, estateId, tool: "search" });
  await logAiRead({
    connection,
    estateId,
    tool: "read_file",
    thing: { type: "file", id: fileId },
  });
};

/** Only what the lists show: it has no key, so nothing can read with it. */
const connectApp = async (userId: number, appName: string) => {
  const clientId = `demo-${nanoid()}`;
  const now = new Date();

  await db.insert(oauthClients).values({
    clientId,
    name: appName,
    redirectUris: ["https://ai.example/callback"],
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(oauthConsents).values({
    clientId,
    userId,
    scopes: [AI_READ_SCOPE, "offline_access"],
    createdAt: now,
    updatedAt: now,
  });

  return { userId, clientId, appName };
};
