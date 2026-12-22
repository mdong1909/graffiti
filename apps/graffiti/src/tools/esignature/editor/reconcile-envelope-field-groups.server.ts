import { reconcileFieldGroupsAfterRemoval } from "@graffiti/shared/utils/field-group-reconciliation.ts";
import { and, eq, isNotNull } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { fields } from "../../../../db/schema/index";

type ReconcileEnvelopeFieldGroupsOptions = {
  envelopeId: string;
  tx: Tx;
};

/**
 * Keeps the groups of an envelope valid after some of their fields were removed by
 * something other than a field edit, such as a deleted file or a PDF replaced by a
 * shorter one.
 *
 * Must run in the transaction which removed the fields, after they are gone.
 */
export const reconcileEnvelopeFieldGroups = async ({
  envelopeId,
  tx,
}: ReconcileEnvelopeFieldGroupsOptions) => {
  const groupedFields = await tx
    .select()
    .from(fields)
    .where(and(eq(fields.envelopeId, envelopeId), isNotNull(fields.groupId)));

  // Every group is checked rather than only the ones which lost a field, since those can
  // no longer be told apart once the fields are gone.
  const fieldMetaByFieldId = reconcileFieldGroupsAfterRemoval({
    remainingFields: groupedFields,
    groupIds: groupedFields.flatMap((field) => (field.groupId ? [field.groupId] : [])),
  });

  // A plain update by id and envelope, so a field deleted in the meantime by another transaction
  // is skipped instead of failing this one.
  await Promise.all(
    Array.from(fieldMetaByFieldId.entries()).map(async ([fieldId, fieldMeta]) =>
      tx
        .update(fields)
        .set({
          fieldMeta,
        })
        .where(and(eq(fields.id, fieldId), eq(fields.envelopeId, envelopeId))),
    ),
  );
};
