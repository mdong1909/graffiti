import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZSiteSettingSchema } from "@graffiti/shared/site-settings/schema.ts";
import { ZUpdateUserRequestSchema } from "@graffiti/shared/types/admin/user.ts";
import { z } from "zod";

import { resetTwoFactor } from "../../../admin/reset-two-factor";
import { updateUser } from "../../../admin/update-user";
import { upsertSiteSetting } from "../../../site-settings/upsert-site-setting";
import { endMemberships } from "../../../team/end-memberships";
import { restoreMembership } from "../../../team/restore-membership";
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

  "adminUser.enable": adminMutation({
    type: "AdminUser",
    input: ZAdminUserIdInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      await requireUser(id);

      await restoreMembership({ userId: id });

      return await readRecord(ctx, adminUserDataView, await getUserById({ id }), selection);
    },
  }),

  "adminUser.disable": adminMutation({
    type: "AdminUser",
    input: ZAdminUserIdInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { id } = input;

      await requireUser(id);

      if (id === viewer.id) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "You cannot switch off your own account",
        });
      }

      await endMemberships({ userIds: [id] });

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
