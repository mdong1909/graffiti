import { sendMail } from "@graffiti/email/mailer";
import { AdminUserCreatedTemplate } from "@graffiti/email/templates/admin-user-created";
import { ForgotPasswordTemplate } from "@graffiti/email/templates/forgot-password";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { createElement } from "react";

type SendResetPasswordEmailOptions = {
  user: {
    email: string;
    name: string;
  };
  url: string;
};

export const sendResetPasswordEmail = async ({ user, url }: SendResetPasswordEmailOptions) => {
  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const isWelcome = new URL(url).searchParams.get("callbackURL")?.includes("welcome=1") === true;

  const template = isWelcome
    ? createElement(AdminUserCreatedTemplate, { assetBaseUrl, resetPasswordLink: url })
    : createElement(ForgotPasswordTemplate, { assetBaseUrl, resetPasswordLink: url });

  await sendMail({
    to: {
      address: user.email,
      name: user.name,
    },
    subject: isWelcome ? "Welcome to Graffiti" : "Forgot Password?",
    react: template,
  });
};
