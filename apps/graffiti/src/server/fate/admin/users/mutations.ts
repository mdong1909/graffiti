import { ADMIN_CREATED_ACCOUNT_REDIRECT } from "@graffiti/shared/constants/auth.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZSiteSettingSchema } from "@graffiti/shared/site-settings/schema.ts";
import {
  ZCreateUserRequestSchema,
  ZUpdateUserRequestSchema,
} from "@graffiti/shared/types/admin/user.ts";
import { z } from "zod";

import { resetTwoFactor } from "../../../admin/reset-two-factor";
import { updateUser } from "../../../admin/update-user";
import { upsertSiteSetting } from "../../../site-settings/upsert-site-setting";
import { createAdminUser } from "../../../user/create-admin-user";
import { deleteUser } from "../../../user/delete-user";
import { disableUser } from "../../../user/disable-user";
import { enableUser } from "../../../user/enable-user";
import { getUserById } from "../../../user/get-user-by-id";
import { readRecord } from "../../define";
import { adminMutation } from "../guard";
import { adminResultDataView } from "../result";
import { adminUserDataView } from "./types";

const ZAdminUserIdInputSchema = z.object({
  id: z.number().min(1),
});

const ZResetTwoFactorInputSchema = z.object({
  userId: z.number(),
});

export const adminUserMutations = {
  "adminUser.create": adminMutation({
    type: "AdminUser",
    input: ZCreateUserRequestSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { email, name } = input;

      if (!ctx.auth) {
        throw new Error("Creating a user needs Better Auth, which only the /fate route provides.");
      }

      const user = await createAdminUser({
        name,
        email,
      });

      await ctx.auth.requestPasswordReset({
        email: user.email,
        redirectTo: ADMIN_CREATED_ACCOUNT_REDIRECT,
      });

      return await readRecord(
        ctx,
        adminUserDataView,
        await getUserById({ id: user.id }),
        selection,
      );
    },
  }),

  "adminUser.update": adminMutation({
    type: "AdminUser",
    input: ZUpdateUserRequestSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id, name, email, role } = input;

      await updateUser({
        id,
        name,
        email,
        role,
      });

      return await readRecord(ctx, adminUserDataView, await getUserById({ id }), selection);
    },
  }),

  "adminUser.delete": adminMutation({
    type: "AdminResult",
    input: ZAdminUserIdInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      await deleteUser({ id });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: String(id),
        },
        selection,
      );
    },
  }),

  "adminUser.enable": adminMutation({
    type: "AdminUser",
    input: ZAdminUserIdInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      await requireUser(id);

      await enableUser({ id });

      return await readRecord(ctx, adminUserDataView, await getUserById({ id }), selection);
    },
  }),

  "adminUser.disable": adminMutation({
    type: "AdminUser",
    input: ZAdminUserIdInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      await requireUser(id);

      await disableUser({ id });

      return await readRecord(ctx, adminUserDataView, await getUserById({ id }), selection);
    },
  }),

  "adminUser.resetTwoFactor": adminMutation({
    type: "AdminUser",
    input: ZResetTwoFactorInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { userId } = input;

      await resetTwoFactor({ userId });

      return await readRecord(ctx, adminUserDataView, await getUserById({ id: userId }), selection);
    },
  }),

  "siteSetting.update": adminMutation({
    type: "AdminResult",
    input: ZSiteSettingSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await upsertSiteSetting({
        ...input,
        userId: viewer.id,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: input.id,
        },
        selection,
      );
    },
  }),
};

const requireUser = async (id: number) => {
  const user = await getUserById({ id }).catch(() => null);

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }
};
