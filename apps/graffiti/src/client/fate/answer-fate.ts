import { z } from "zod";

import { createFateClient } from "../../../.fate/client.generated";

const ZInput = z.record(z.string(), z.json());

/** What the server would send for a query's arguments or a mutation's input. */
type Answer = (input: z.infer<typeof ZInput>) => MaybePromise<object | null | undefined>;
type MaybePromise<Value> = Value | Promise<Value>;

const ZOperations = z.object({
  operations: z.array(
    z.discriminatedUnion("kind", [
      z.object({
        kind: z.literal("query"),
        id: z.string(),
        name: z.string(),
        args: ZInput.default({}),
        select: z.array(z.string()),
      }),
      z.object({
        kind: z.literal("mutation"),
        id: z.string(),
        name: z.string(),
        input: ZInput,
        select: z.array(z.string()),
      }),
    ]),
  ),
});

/**
 * The app's own fate client for a browser test, with `answers` by operation name (`files`, `file.trash`) in place of
 * the server. It caches and refetches as in the app, and gets only the fields it asked for. An operation without an
 * answer fails, as for something missing.
 */
export const createAnsweredFate = (answers: Record<string, Answer>) =>
  createFateClient({
    fetch: async (_, init) => {
      const { operations } = ZOperations.parse(JSON.parse(String(init?.body)));

      return Response.json({
        version: 4,
        results: await Promise.all(
          operations.map(async (operation) => {
            const answer = answers[operation.name];

            if (!answer) {
              return {
                id: operation.id,
                ok: false,
                error: {
                  code: "NOT_FOUND",
                  message: `The test has no answer for ${operation.name}`,
                },
              };
            }

            const data = await answer(
              operation.kind === "query" ? operation.args : operation.input,
            );

            return {
              id: operation.id,
              ok: true,
              data: data ? pickFields(data, operation.select) : null,
            };
          }),
        ),
      });
    },
  });

/** A list as fate sends one that is whole. */
export const listOf = <Node extends { id: string | number }>(nodes: ReadonlyArray<Node>) => ({
  items: nodes.map((node) => ({
    cursor: String(node.id),
    node,
  })),
  pagination: {
    hasNext: false,
    hasPrevious: false,
  },
});

const ZRecord = z.record(z.string(), z.unknown());

const ZList = z.looseObject({
  items: z.array(
    z.looseObject({
      node: z.looseObject({}),
    }),
  ),
});

/** The fields at `paths`, which go through a list to its records: `files.name` is every file's name. */
const pickFields = (record: object, paths: ReadonlyArray<string>): object => {
  const list = ZList.safeParse(record);

  if (list.success) {
    return {
      ...list.data,
      items: list.data.items.map((item) => ({
        ...item,
        node: pickFields(item.node, paths),
      })),
    };
  }

  return Object.fromEntries(
    Object.entries(ZRecord.parse(record)).flatMap(([key, value]) => {
      if (paths.includes(key)) {
        return [[key, value]];
      }

      const inner = paths.flatMap((path) =>
        path.startsWith(`${key}.`) ? path.slice(key.length + 1) : [],
      );

      if (inner.length === 0) {
        return [];
      }

      return [[key, typeof value === "object" && value ? pickFields(value, inner) : value]];
    }),
  );
};
