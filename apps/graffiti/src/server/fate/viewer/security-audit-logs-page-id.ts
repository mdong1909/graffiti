import { z } from "zod";

const ZSecurityAuditLogsFiltersSchema = z.object({
  page: z.number().int().min(1).catch(1),
  perPage: z.number().int().min(1).max(100).catch(10),
});

export type TSecurityAuditLogsFilters = z.infer<typeof ZSecurityAuditLogsFiltersSchema> & {
  userId: number;
};

/**
 * The id of the `SecurityAuditLogsPage` a user's filters pick: the user and the filters, in a fixed order, so the
 * same page asked for twice is one record, and loading it by id needs nothing else.
 */
export const securityAuditLogsPageId = (userId: number, args: unknown): string => {
  const parsed = ZSecurityAuditLogsFiltersSchema.safeParse(args ?? {});
  const { page, perPage } = parsed.success
    ? parsed.data
    : ZSecurityAuditLogsFiltersSchema.parse({});

  return JSON.stringify([userId, page, perPage]);
};

export const parseSecurityAuditLogsPageId = (id: string): TSecurityAuditLogsFilters | null => {
  const ZPageIdSchema = z.tuple([
    z.number().int(),
    z.number().int().min(1),
    z.number().int().min(1).max(100),
  ]);

  const tuple = ZPageIdSchema.safeParse(decodeJson(id));

  if (!tuple.success) {
    return null;
  }

  const [userId, page, perPage] = tuple.data;

  return {
    userId,
    page,
    perPage,
  };
};

const decodeJson = (value: string) => {
  try {
    return z.json().parse(JSON.parse(value));
  } catch {
    return null;
  }
};
