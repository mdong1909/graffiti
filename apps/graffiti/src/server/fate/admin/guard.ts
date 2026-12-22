import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import { isAdmin } from "@graffiti/shared/utils/is-admin.ts";
import type { FateRecord } from "@nkzw/fate/server";
import type { z } from "zod";

import { requireViewer } from "../context";
import type { FateContext } from "../context";
import { fateType, viewerMutation } from "../define";
import type { FateType } from "../define";

/**
 * The signed-in admin, or the refusal tRPC's `adminProcedure` gave everyone else. A disabled admin never gets
 * here: `createFateContext` refuses them.
 */
const requireAdmin = (ctx: FateContext | undefined): SessionUser => {
  const viewer = requireViewer(ctx);

  if (!isAdmin(viewer)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return viewer;
};

/**
 * A fate type only admins may read. fate gives every type a by-id root, so the check sits in `byIds` and in the
 * root, not only on the page that lists the records.
 */
export const adminType = <Item extends FateRecord>({
  view,
  byIds,
  root,
}: Parameters<typeof fateType<Item>>[0]): FateType<Item> =>
  fateType<Item>({
    view,
    byIds: async (options) => {
      requireAdmin(options.ctx);

      return await byIds(options);
    },
    root: root && {
      name: root.name,
      id: async (ctx, args) => {
        requireAdmin(ctx);

        return await root.id(ctx, args);
      },
    },
  });

/**
 * A mutation only admins may run, with tRPC's `adminProcedure` check before `resolve`.
 */
export const adminMutation = <const Type extends string, Schema extends z.ZodType, Output>({
  type,
  input,
  resolve,
}: Parameters<typeof viewerMutation<Type, Schema, Output>>[0]) =>
  viewerMutation({
    type,
    input,
    resolve: async (options) => {
      requireAdmin(options.ctx);

      return await resolve(options);
    },
  });
