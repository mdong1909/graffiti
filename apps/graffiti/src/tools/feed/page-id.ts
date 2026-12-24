import { z } from "zod";

const MAX_PER_PAGE = 50;

export const DEFAULT_PER_PAGE = 20;

const ZFeedFiltersSchema = z.object({
  page: z.number().int().min(1).catch(1),
  perPage: z.number().int().min(1).max(MAX_PER_PAGE).catch(DEFAULT_PER_PAGE),
});

const ZFeedPageIdSchema = z.tuple([
  z.number().int(),
  z.number().int().min(1),
  z.number().int().min(1).max(MAX_PER_PAGE),
]);

/**
 * The id of the `FeedPage` the filters pick: the team and the filters, in a fixed order, so the same page asked for
 * twice is one record.
 */
export const feedPageId = (teamId: number, args: unknown) => {
  const parsed = ZFeedFiltersSchema.safeParse(args);
  const { page, perPage } = parsed.success ? parsed.data : ZFeedFiltersSchema.parse({});

  return JSON.stringify([teamId, page, perPage]);
};

/** Null for an id `feedPageId` didn't write. */
export const parseFeedPageId = (id: string) => {
  const tuple = ZFeedPageIdSchema.safeParse(decodeJson(id));

  if (!tuple.success) {
    return null;
  }

  const [teamId, page, perPage] = tuple.data;

  return { teamId, page, perPage };
};

const decodeJson = (value: string) => {
  try {
    return z.json().parse(JSON.parse(value));
  } catch {
    return null;
  }
};
