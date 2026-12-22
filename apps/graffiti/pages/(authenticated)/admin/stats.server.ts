import { getDocumentStats } from "@graffiti/lib/server-only/admin/get-documents-stats";
import { getRecipientsStats } from "@graffiti/lib/server-only/admin/get-recipients-stats";
import {
  getMonthlyActiveUsers,
  getUsersCount,
  getUserWithSignedDocumentMonthlyGrowth,
} from "@graffiti/lib/server-only/admin/get-users-stats";
import { getSignerConversionMonthly } from "@graffiti/lib/server-only/user/get-signer-conversion";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { requireAdmin } from "../../../src/server/require-admin";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Instance Stats" }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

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
