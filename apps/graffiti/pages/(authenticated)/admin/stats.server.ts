import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { getDocumentStats } from "~/server/admin/get-documents-stats";
import { getRecipientsStats } from "~/server/admin/get-recipients-stats";
import {
  getMonthlyActiveUsers,
  getUsersCount,
  getUserWithSignedDocumentMonthlyGrowth,
} from "~/server/admin/get-users-stats";
import { getSignerConversionMonthly } from "~/server/user/get-signer-conversion";

import { requirePermission } from "../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Instance Stats" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const [
    usersCount,
    docStats,
    recipientStats,
    signerConversionMonthly,
    monthlyUsersWithDocuments,
    monthlyActiveUsers,
  ] = await Promise.all([
    getUsersCount(),
    getDocumentStats(),
    getRecipientsStats(),
    getSignerConversionMonthly(),
    getUserWithSignedDocumentMonthlyGrowth(),
    getMonthlyActiveUsers(),
  ]);

  return {
    usersCount,
    docStats,
    recipientStats,
    signerConversionMonthly,
    monthlyUsersWithDocuments,
    monthlyActiveUsers,
  };
});
