import { FieldType } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { envelopeItems } from "@graffiti/db/schema";
import { seedTestEmail } from "@graffiti/db/seed/users";
import { asc, eq } from "drizzle-orm";

import {
  apiCreateEnvelopeItem,
  apiDistributeEnvelope,
  apiSeedDraftDocument,
  apiTeamId,
} from "../../../fixtures/api-seeds";
import { fateUpdateEnvelopeItems } from "../../../fixtures/fate-editor";
import { fateErrorCode } from "../../../fixtures/fate-envelope";
import { expect, test } from "../../../fixtures/test";

const storedItems = async (envelopeId: string) =>
  await db.query.envelopeItems.findMany({
    where: eq(envelopeItems.envelopeId, envelopeId),
    orderBy: asc(envelopeItems.order),
    columns: {
      id: true,
      title: true,
      order: true,
    },
  });

test("a sent envelope's items can be renamed but not reordered, even in the same save", async () => {
  const { envelope, api } = await apiSeedDraftDocument({
    recipients: [{ email: seedTestEmail(), name: "Signer" }],
    fieldsPerRecipient: [
      [{ type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 20, height: 5 }],
    ],
  });

  await apiCreateEnvelopeItem(api, envelope.id, "second.pdf");
  await apiDistributeEnvelope(api, envelope.id);

  const [first, second] = await storedItems(envelope.id);

  const reordered = await fateUpdateEnvelopeItems(api, {
    teamId: apiTeamId(api),
    envelopeId: envelope.id,
    data: [
      { envelopeItemId: first.id, title: "Renamed", order: second.order },
      { envelopeItemId: second.id, order: first.order },
    ],
  });

  expect(fateErrorCode(reordered)).toBe("INVALID_REQUEST");
  expect(await storedItems(envelope.id)).toEqual([first, second]);

  const renamed = await fateUpdateEnvelopeItems(api, {
    teamId: apiTeamId(api),
    envelopeId: envelope.id,
    data: [{ envelopeItemId: first.id, title: "Renamed", order: first.order }],
  });

  expect(fateErrorCode(renamed)).toBeNull();
  expect(await storedItems(envelope.id)).toEqual([{ ...first, title: "Renamed" }, second]);
});

test("an item of another envelope cannot be renamed through an envelope the user can edit", async () => {
  const [own, other] = await Promise.all([apiSeedDraftDocument(), apiSeedDraftDocument()]);
  const [otherItem] = await storedItems(other.envelope.id);

  const response = await fateUpdateEnvelopeItems(own.api, {
    teamId: apiTeamId(own.api),
    envelopeId: own.envelope.id,
    data: [{ envelopeItemId: otherItem.id, title: "Taken over" }],
  });

  expect(fateErrorCode(response)).toBe("INVALID_REQUEST");
  expect(await storedItems(other.envelope.id)).toEqual([otherItem]);
});
