import {
  findNotifications,
  readNotifications,
} from "../../../src/server/notifications/find-notifications";
import { getActiveMembership } from "../../../src/server/team/get-active-team";
import { commentOnPost, reactToPost, readFeed } from "../../../src/tools/feed/respond.server";
import { addFeedbackFile, sendFeedback } from "../../../src/tools/feedback/storage.server";
import { readIssues } from "../../../src/tools/issues/change-issue.server";
import { assertFound } from "../utils";
import { findPostId } from "./issues";
import type { People, Person } from "./people";
import { takePhoto } from "./pictures";

/** Reads everything there is so far, so only what comes after is new to them. */
export const catchUp = async (person: Person) => {
  const membership = assertFound(await getActiveMembership(person.id), "membership");
  const reader = { ...membership, userId: person.id };
  const { rows } = await findNotifications(reader);

  await readNotifications(
    reader,
    rows.flatMap(({ unreadIds }) => unreadIds),
  );
  await readIssues(person.id);
  await readFeed(person.id, Date.now());
};

export const talkInFeed = async (
  { admin, agent, council }: People,
  { statement, pool }: { statement: string; pool: string },
) => {
  const id = await findPostId(statement);

  await commentOnPost(admin.id, { id, text: "Arrears are down again. Thanks for chasing them." });
  await commentOnPost(council.id, { id, text: "Can we see the electricity bill by block?" });
  await reactToPost(agent.id, { id: await findPostId(pool), emoji: "❤️", isOn: true });
};

export const sendSomeFeedback = async ({ agent, council }: People) => {
  const feedbackId = await sendFeedback(agent.id, {
    kind: "bug",
    message: "The map jumps back to the ground floor when I open a pin in the basement.",
    page: { title: "Map", path: "/map" },
    section: null,
    context: {
      device: {
        summary: "Safari 18 on iOS 18, 393×852 @3x, light",
        form: "phone",
        facts: { browser: "Safari 18", system: "iOS 18" },
      },
    },
    sameAs: [],
    fileCount: 1,
  });

  await addFeedbackFile({
    feedbackId,
    senderId: agent.id,
    name: "map.jpg",
    bytes: new Uint8Array(await takePhoto("pool")),
    isScreenshot: true,
    now: new Date(),
  });
  await sendFeedback(council.id, {
    kind: "praise",
    message: "Signing on my phone took ten seconds.",
    page: null,
    section: null,
    context: {},
    sameAs: [],
    fileCount: 0,
  });
};
