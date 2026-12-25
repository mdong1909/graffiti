import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import { createResolver, resolveSourceById } from "@nkzw/fate/server";
import type {
  FateRecord,
  SourceDefinition,
  SourceInput,
  SourcePlan,
  SourceRegistry,
} from "@nkzw/fate/server";
import type { z } from "zod";

import { requireViewer } from "./context";
import type { FateContext } from "./context";
import { withAppErrors } from "./errors";
import { enforcePolicy, MUTATION_POLICY, TYPE_POLICY } from "./policy";

type DataViewOf<Item extends FateRecord> = SourceDefinition<Item>["view"];

/**
 * What a client selected of a record, which a mutation hands back to fate with the record it wrote.
 */
export type FateSelection = {
  select: Array<string>;
  selectionArgs?: SourceInput["selectionArgs"];
};

/**
 * How a root picks its one record from its arguments, or null when they pick none.
 */
type RootRecordId = (
  ctx: FateContext,
  args: FateRecord | undefined,
) => Promise<string | null> | string | null;

export type FateType<Item extends FateRecord = FateRecord> = {
  name: string;
  source: SourceDefinition<Item>;
  byIds: (options: {
    ctx: FateContext;
    ids: Array<string>;
    plan: SourcePlan<Item, FateContext>;
  }) => Promise<Array<Item>>;
  root?: {
    name: string;
    id: RootRecordId;
  };
};

type FateTypeOptions<Item extends FateRecord> = {
  view: DataViewOf<Item>;
  byIds: FateType<Item>["byIds"];
  root?: FateType<Item>["root"];
  /**
   * For a record whose lists load a page at a time: the most rows a page may have. `byIds` then reads each list's
   * window (`plan.root.relations.get(list)?.window`) and puts only the `take` rows after its cursor on the record.
   */
  maxPageSize?: number;
};

/**
 * One fate type: its data view, how its records load by id (checking the viewer's access, and leaving out what
 * they may not see), and the root a page asks for it by, if any.
 *
 * `byIds` loads a record's lists itself and puts them on the record, so each nested data view is declared as a
 * relation here. fate leaves an undeclared relation out of the plan.
 */
export const fateType = <Item extends FateRecord>({
  view,
  byIds,
  root,
  maxPageSize,
}: FateTypeOptions<Item>): FateType<Item> => ({
  name: view.typeName,
  source: {
    ...sourceFor(view),
    ...(maxPageSize !== undefined && {
      maxPageSize,
      nestedCursorApplied: true,
    }),
  },
  byIds: (options) => withAppErrors(() => byIds(options)),
  root,
});

/**
 * The sources, registry, roots and root queries `createFateServer` takes, from every area's fate types. Each type is
 * read only by whom `TYPE_POLICY` allows; fate gives every type a by-id root, so the check sits on both ways in.
 */
export const fateTypeServer = (types: ReadonlyArray<FateType>) => {
  const registry: SourceRegistry<FateContext> = new Map();
  const sourceForType = new Map<string, SourceDefinition>();
  const roots: Record<string, DataViewOf<FateRecord>> = {};
  const queries: Record<
    string,
    { resolve: (options: RootQueryOptions) => Promise<FateRecord | null> }
  > = {};

  for (const type of types) {
    if (sourceForType.has(type.name)) {
      throw new Error(`Two fate types are named ${type.name}.`);
    }

    sourceForType.set(type.name, type.source);
    registry.set(type.source, {
      byIds: async (options) => {
        await withAppErrors(async () => {
          await enforcePolicy(options.ctx, TYPE_POLICY[type.name]);
        });

        return await type.byIds(options);
      },
    });

    if (!type.root) {
      continue;
    }

    if (type.root.name in roots) {
      throw new Error(`Two fate types have the root ${type.root.name}.`);
    }

    const { id } = type.root;

    roots[type.root.name] = type.source.view;
    queries[type.root.name] = {
      resolve: async ({ ctx, input, select }) => {
        const recordId = await withAppErrors(async () => {
          await enforcePolicy(ctx, TYPE_POLICY[type.name]);

          return await id(ctx, input.args);
        });

        if (recordId === null) {
          return null;
        }

        return await resolveSourceById({
          ctx,
          id: recordId,
          input: {
            ...input,
            select,
          },
          registry,
          source: type.source,
        });
      },
    };
  }

  const sources = {
    getSource: (target: { typeName: string } | SourceDefinition) => {
      const typeName = "view" in target ? target.view.typeName : target.typeName;
      const source = sourceForType.get(typeName);

      if (!source) {
        throw new Error(`Unknown fate type: ${typeName}`);
      }

      return source;
    },
    registry,
  };

  return {
    registry,
    roots,
    queries,
    sources,
  };
};

/**
 * `item` as the client selected it, for a mutation that answers with a record it already holds. Only the fields
 * the data view declares reach the client.
 */
export const readRecord = async <Item extends FateRecord>(
  ctx: FateContext,
  view: DataViewOf<Item>,
  item: Item,
  { select, selectionArgs }: FateSelection,
) =>
  await createResolver({
    ctx,
    select,
    selectionArgs,
    view,
  }).resolve(item);

type MutationOptions<Input> = {
  ctx: FateContext;
  viewer: SessionUser;
  input: Input;
  selection: FateSelection;
};

/**
 * A mutation for a signed-in user. Signed-out callers are refused, the input is parsed with `input`, and the
 * library's `AppError`s reach the browser for `AppError.parseError`. `resolve` keeps every check the tRPC
 * procedure made, by calling the same library function.
 */
export const viewerMutation = <const Type extends string, Schema extends z.ZodType, Output>({
  type,
  input,
  resolve,
}: {
  type: Type;
  input: Schema;
  resolve: (options: MutationOptions<z.infer<Schema>>) => Promise<Output>;
}) => ({
  type,
  input,
  resolve: async ({
    ctx,
    input: parsed,
    select,
    selectionArgs,
  }: {
    ctx: FateContext;
    input: z.infer<Schema>;
    select: Array<string>;
    selectionArgs?: SourceInput["selectionArgs"];
  }) =>
    await withAppErrors(
      async () =>
        await resolve({
          ctx,
          viewer: requireViewer(ctx),
          input: parsed,
          selection: {
            select,
            selectionArgs,
          },
        }),
    ),
});

/**
 * Every area's mutations, each run only by whom `MUTATION_POLICY` allows.
 */
export const withMutationPolicy = <Mutations extends Record<string, AnyMutation>>(
  mutations: Mutations,
): Mutations =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `fromEntries` loses the names; each mutation keeps its type.
  Object.fromEntries(
    Object.entries(mutations).map(([name, mutation]) => [
      name,
      {
        ...mutation,
        resolve: async (options: { ctx: FateContext }) => {
          await withAppErrors(async () => {
            await enforcePolicy(options.ctx, MUTATION_POLICY[name]);
          });

          return await mutation.resolve(options);
        },
      },
    ]),
  ) as Mutations;

type AnyMutation = {
  // oxlint-disable-next-line typescript/no-explicit-any -- Each mutation takes its own input, and this only passes it on.
  resolve: (options: any) => Promise<object | null | void>;
};

type RootQueryOptions = {
  ctx: FateContext;
  input: Omit<SourceInput, "select">;
  select: Array<string>;
};

const isDataView = (field: unknown): field is DataViewOf<FateRecord> & { kind?: unknown } =>
  typeof field === "object" && field !== null && "typeName" in field && "fields" in field;

const sourceFor = <Item extends FateRecord>(view: DataViewOf<Item>): SourceDefinition<Item> => {
  const relations: NonNullable<SourceDefinition["relations"]> = {};

  for (const [name, field] of Object.entries<unknown>(view.fields)) {
    if (isDataView(field)) {
      relations[name] = {
        kind: field.kind === "list" ? "many" : "one",
        localKey: "id",
        foreignKey: "id",
        source: () => sourceFor(field),
      };
    }
  }

  return {
    id: "id",
    view,
    relations,
  };
};
