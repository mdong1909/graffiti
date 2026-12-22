import { getAppUrl } from "@graffiti/shared/constants/app.ts";

import { Button, Section, Text } from "../components";
import { TemplateDocumentImage } from "./template-document-image";

export interface TemplateResetPasswordProps {
  userName: string;
  userEmail: string;
  assetBaseUrl: string;
}

export const TemplateResetPassword = ({ assetBaseUrl }: TemplateResetPasswordProps) => {
  return (
    <>
      <TemplateDocumentImage className="mt-6" assetBaseUrl={assetBaseUrl} />

      <Section className="flex-row items-center justify-center">
        <Text className="mx-auto mb-0 max-w-[80%] text-center font-semibold text-foreground text-lg">
          Password updated!
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          Your password has been updated.
        </Text>

        <Section className="mt-8 mb-6 text-center">
          <Button
            className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-medium text-primary-foreground text-sm no-underline"
            href={`${getAppUrl()}/signin`}
          >
            Sign In
          </Button>
        </Section>
      </Section>
    </>
  );
};
