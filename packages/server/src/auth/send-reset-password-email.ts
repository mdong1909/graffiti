import { sendMail } from "@graffiti/email/mailer";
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

  const template = createElement(ForgotPasswordTemplate, { assetBaseUrl, resetPasswordLink: url });

  await sendMail({
    to: {
      address: user.email,
      name: user.name,
    },
    subject: "Forgot Password?",
    react: template,
  });
};
