import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { evaluateCorrections } from "@graffiti/shared/tags/evaluate-corrections.ts";
import { and, count, desc, eq, isNotNull, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  files,
  fileCategories,
  issues,
  issueCategories,
  equipment,
  equipmentCategories,
  vendors,
  vendorCategories,
} from "../../../db/schema/index";
import { searchSubjects } from "../../server/search/record-tags";
import { findCategories } from "./categories.server";
import { proposedRules } from "./tag-learning.server";

export const tagOverview = async (reader: MemberAccess & { estateId: number }) => {
  const { estateId } = reader;
  const tags = await findCategories(estateId);
  const visibleFiles = and(
    eq(files.estateId, estateId),
    isNull(files.deletedAt),
    isNull(files.bidId),
  );
  const [fileRows, issueRows, equipmentRows, vendorRows, tenderRows, mapRows, examples] =
    await Promise.all([
      hasPermission(reader, "files.view")
        ? db
            .select({
              id: fileCategories.categoryId,
              total: count(),
            })
            .from(fileCategories)
            .innerJoin(files, eq(files.id, fileCategories.fileId))
            .where(and(visibleFiles, eq(fileCategories.status, "APPLIED")))
            .groupBy(fileCategories.categoryId)
        : [],
      hasPermission(reader, "issues.view")
        ? db
            .select({
              id: issueCategories.categoryId,
              total: count(),
            })
            .from(issueCategories)
            .innerJoin(issues, eq(issues.id, issueCategories.issueId))
            .where(eq(issues.estateId, estateId))
            .groupBy(issueCategories.categoryId)
        : [],
      hasPermission(reader, "equipment.view")
        ? db
            .select({
              id: equipmentCategories.categoryId,
              total: count(),
            })
            .from(equipmentCategories)
            .innerJoin(equipment, eq(equipment.id, equipmentCategories.equipmentId))
            .where(eq(equipment.estateId, estateId))
            .groupBy(equipmentCategories.categoryId)
        : [],
      hasPermission(reader, "vendors.view")
        ? db
            .select({
              id: vendorCategories.categoryId,
              total: count(),
            })
            .from(vendorCategories)
            .innerJoin(vendors, eq(vendors.id, vendorCategories.vendorId))
            .where(eq(vendors.estateId, estateId))
            .groupBy(vendorCategories.categoryId)
        : [],
      searchSubjects(reader, "Tenders", tags, [], []),
      searchSubjects(reader, "Map", tags, [], []),
      hasPermission(reader, "files.view")
        ? db
            .select({
              fileId: files.id,
              categoryId: fileCategories.categoryId,
              status: fileCategories.status,
              example: fileCategories.example,
            })
            .from(fileCategories)
            .innerJoin(files, eq(files.id, fileCategories.fileId))
            .where(
              and(
                visibleFiles,
                eq(fileCategories.setBy, "PERSON"),
                isNotNull(fileCategories.example),
              ),
            )
            .orderBy(desc(fileCategories.decidedAt), files.id, fileCategories.categoryId)
            .limit(100)
        : [],
    ]);
  const totals = new Map<string, number>();
  for (const { id, total } of [...fileRows, ...issueRows, ...equipmentRows, ...vendorRows]) {
    totals.set(id, (totals.get(id) ?? 0) + total);
  }
  for (const { tagIds } of [...tenderRows, ...mapRows]) {
    for (const id of tagIds) {
      totals.set(id, (totals.get(id) ?? 0) + 1);
    }
  }
  return {
    id: String(estateId),
    usage: tags.map(({ id }) => ({ id, total: totals.get(id) ?? 0 })),
    proposals: hasPermission(reader, "estate.manage")
      ? await proposedRules(db, estateId, tags)
      : [],
    canMerge: hasPermission(reader, "estate.manage"),
    ...evaluateCorrections(examples),
  };
};
