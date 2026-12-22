import { sendMail } from "@graffiti/email/mailer";
import { PasskeyCodeTemplate } from "@graffiti/email/templates/passkey-code";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { createElement } from "react";

import { EMAIL_CODE_LIFETIME_MINUTES } from "./identity-confirmation";

type SendPasskeyCodeEmailOptions = {
  email: string;
  name: string;
  code: string;
};

export const sendPasskeyCodeEmail = async ({ email, name, code }: SendPasskeyCodeEmailOptions) => {
  await sendMail({
    to: {
      address: email,
      name,
    },
    // Without the code: a subject shows on a locked screen.
    subject: "Your code to add a passkey",
    react: createElement(PasskeyCodeTemplate, {
      userName: name,
      code,
      expiresInMinutes: EMAIL_CODE_LIFETIME_MINUTES,
      assetBaseUrl: getAppUrl(),
    }),
  });
};
