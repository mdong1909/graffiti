import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getFeedReader } from "../../../tools/feed/fate.server";
import { findNotifications, readNotifications } from "../../notifications/find-notifications";
import { readRecord, viewerMutation } from "../define";
import { ZReadNotificationsInputSchema } from "./schema";
import { notificationsDataView } from "./types";

export const notificationsMutations = {
  "notifications.read": viewerMutation({
    type: "Notifications",
    input: ZReadNotificationsInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const reader = await getFeedReader(ctx);

      if (!reader) {
        throw new AppError(AppErrorCode.UNAUTHORIZED, {
          message: "Not authorized to perform this action.",
        });
      }

      await readNotifications(reader, input.ids);

      const isIdOnly = selection.select.every((path) => path === "id");
      const found = isIdOnly ? { asks: [], rows: [] } : await findNotifications(reader);

      return await readRecord(
        ctx,
        notificationsDataView,
        {
          id: String(reader.userId),
          ...found,
        },
        selection,
      );
    },
  }),
};
