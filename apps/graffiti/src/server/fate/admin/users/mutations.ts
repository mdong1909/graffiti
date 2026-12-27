import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZUpdateUserRequestSchema } from "@graffiti/shared/types/admin/user.ts";
import { ZEmailChangeSchema } from "@graffiti/shared/types/auth/email-change.ts";
import { z } from "zod";

import { resetTwoFactor } from "../../../admin/reset-two-factor";
import { updateUser } from "../../../admin/update-user";
import { requestEmailChange } from "../../../auth/email-change";
import { endMemberships } from "../../../team/end-memberships";
import { restoreMembership } from "../../../team/restore-membership";
import { getUserById } from "../../../user/get-user-by-id";
import { readRecord, viewerMutation } from "../../define";
import { adminUserDataView, loadAdminUserRecord } from "./types";

const ZAdminUserIdInputSchema = z.object({
  id: z.number().min(1),
});

const ZResetTwoFactorInputSchema = z.object({
  userId: z.number(),
});

const ZRequestEmailChangeInputSchema = ZEmailChangeSchema.extend({
  id: z.number().int().positive(),
});

export const adminUserMutations = {
  "adminUser.requestEmailChange": viewerMutation({
    type: "AdminUser",
    input: ZRequestEmailChangeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await requestEmailChange({
        ...input,
        adminId: viewer.id,
        ip: ctx.metadata.requestMetadata.ipAddress,
      });
      return await readRecord(
        ctx,
        adminUserDataView,
        await loadAdminUserRecord(input.id),
        selection,
      );
    },
  }),

  "adminUser.update": viewerMutation({
    type: "AdminUser",
    input: ZUpdateUserRequestSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id, name } = input;

      await updateUser({
        id,
        name,
      });

      return await readRecord(ctx, adminUserDataView, await loadAdminUserRecord(id), selection);
    },
  }),

  "adminUser.enable": viewerMutation({
    type: "AdminUser",
    input: ZAdminUserIdInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      await requireUser(id);

      await restoreMembership({ userId: id });

      return await readRecord(ctx, adminUserDataView, await loadAdminUserRecord(id), selection);
    },
  }),

  "adminUser.disable": viewerMutation({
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

      await endMemberships({
        userIds: [id],
        endedById: viewer.id,
        requestMetadata: ctx.metadata,
      });

      return await readRecord(ctx, adminUserDataView, await loadAdminUserRecord(id), selection);
    },
  }),

  "adminUser.resetTwoFactor": viewerMutation({
    type: "AdminUser",
    input: ZResetTwoFactorInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { userId } = input;

      await resetTwoFactor({ userId });

      return await readRecord(ctx, adminUserDataView, await loadAdminUserRecord(userId), selection);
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
