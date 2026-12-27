import { DocumentStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "../client";
import { recipients, estates, users } from "../schema/index";
import { seedBlankDocument } from "./documents";
import { seedTeamMembers } from "./teams";
import { assertFound } from "./utils";

const MEDIUM_ACCOUNT_EMAIL = "medium-account@graffiti.test";
const DOCUMENT_COUNT = 1000;

const STATUSES = [DocumentStatus.DRAFT, DocumentStatus.PENDING, DocumentStatus.COMPLETED];

export const seedDatabase = async () => {
  const existingUser = await db.query.users.findFirst({
    where: eq(users.email, MEDIUM_ACCOUNT_EMAIL),
  });

  if (existingUser) {
    return;
  }

  console.log(`[SEEDING]: Creating medium account with ${DOCUMENT_COUNT} documents...`);

  const team = assertFound(
    await db.query.estates.findFirst({
      orderBy: asc(estates.id),
    }),
    "estate",
  );

  const [user] = await seedTeamMembers({
    estateId: team.id,
    members: [
      {
        name: "Medium Account",
        email: MEDIUM_ACCOUNT_EMAIL,
        role: EstateMemberRole.AGENT,
      },
    ],
  });

  const recipientEmails = Array.from({ length: 20 }, (_, i) => `recipient-${i}@test.graffiti.test`);

  for (let i = 0; i < DOCUMENT_COUNT; i++) {
    const status = STATUSES[i % STATUSES.length];

    const document = await seedBlankDocument(user, team.id, {
      key: `medium-${i}`,
      createDocumentOptions: {
        title: `[MEDIUM] Document ${i} - ${status}`,
        status,
      },
    });

    // Add 1-3 recipients per document.
    const recipientCount = (i % 3) + 1;

    for (let r = 0; r < recipientCount; r++) {
      await db.insert(recipients).values({
        email: recipientEmails[(i + r) % recipientEmails.length],
        name: `Recipient ${r}`,
        token: nanoid(),
        envelopeId: document.id,
        signingOrder: r + 1,
      });
    }

    // Also create some documents where the medium user is a recipient (not owner).
    // Every 5th document, create an extra doc owned by a "ghost" sender with medium user as recipient.
    if (i % 5 === 0) {
      await db.insert(recipients).values({
        email: MEDIUM_ACCOUNT_EMAIL,
        name: "Medium Account",
        token: nanoid(),
        envelopeId: document.id,
        signingOrder: recipientCount + 1,
      });
    }

    if (i % 100 === 0) {
      console.log(`[SEEDING]: Created ${i}/${DOCUMENT_COUNT} documents...`);
    }
  }

  console.log(`[SEEDING]: Medium account seeded with ${DOCUMENT_COUNT} documents.`);
};
