import { db } from "@graffiti/db";
import { users } from "@graffiti/db/schema";
import { sendMail } from "@graffiti/email/mailer";
import { ResetPasswordTemplate } from "@graffiti/email/templates/reset-password";
import { eq } from "drizzle-orm";
import { createElement } from "react";
import { match } from "ts-pattern";

import { getAppUrl } from "../../constants/app";
import { AppError, AppErrorCode } from "../../errors/app-error";

/**
 * How the password came to be changed, so the email can say so.
 *
 * - RESET: via the emailed reset link, unauthenticated.
 * - UPDATE: via account settings, while signed in.
 */
export type TPasswordChangeSource = "RESET" | "UPDATE";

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
