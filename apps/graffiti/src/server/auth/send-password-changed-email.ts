import { sendMail } from "@graffiti/email/mailer";
import type { TPasswordChangeSource } from "@graffiti/email/templates/reset-password";
import { ResetPasswordTemplate } from "@graffiti/email/templates/reset-password";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";
import { match } from "ts-pattern";

import { db } from "../../../db/client";
import { users } from "../../../db/schema/index";

type SendPasswordChangedEmailOptions = {
  userId: number;
  source: TPasswordChangeSource;
};

export const sendPasswordChangedEmail = async ({
  userId,
  source,
}: SendPasswordChangedEmailOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const template = createElement(ResetPasswordTemplate, {
    assetBaseUrl: getAppUrl() || "http://localhost:3000",
    userEmail: user.email,
    userName: user.name,
    source,
  });

  const subject = match(source)
    .with("RESET", () => "Password Reset Success!")
    .with("UPDATE", () => "Your password was changed")
    .exhaustive();

  await sendMail({
    to: {
      address: user.email,
      name: user.name || "",
    },
    subject,
    react: template,
  });
};
