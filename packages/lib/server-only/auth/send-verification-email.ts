import { sendMail } from "@graffiti/email/mailer";
import { ConfirmEmailTemplate } from "@graffiti/email/templates/confirm-email";
import { createElement } from "react";

import { getAppUrl } from "../../constants/app";

type SendVerificationEmailOptions = {
  user: {
    email: string;
    name: string;
  };
  url: string;
};

export const sendVerificationEmail = async ({ user, url }: SendVerificationEmailOptions) => {
  const template = createElement(ConfirmEmailTemplate, {
    assetBaseUrl: getAppUrl() || "http://localhost:3000",
    confirmationLink: url,
  });

  await sendMail({
    to: {
      address: user.email,
      name: user.name,
    },
    subject: "Please confirm your email",
    react: template,
  });
};
