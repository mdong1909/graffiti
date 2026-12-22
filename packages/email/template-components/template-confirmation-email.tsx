import { Button, Section, Text } from "../components";
import { TemplateDocumentImage } from "./template-document-image";

export type TemplateConfirmationEmailProps = {
  confirmationLink: string;
  assetBaseUrl: string;
};

export const TemplateConfirmationEmail = ({
  confirmationLink,
  assetBaseUrl,
}: TemplateConfirmationEmailProps) => {
  return (
    <>
      <TemplateDocumentImage className="mt-6" assetBaseUrl={assetBaseUrl} />

      <Section className="flex-row items-center justify-center">
        <Text className="mx-auto mb-0 max-w-[80%] text-center font-semibold text-foreground text-lg">
          Welcome to Graffiti!
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          Before you get started, please confirm your email address by clicking the button below:
        </Text>

        <Section className="mt-8 mb-6 text-center">
          <Button
            className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-medium text-primary-foreground text-sm no-underline"
            href={confirmationLink}
          >
            Confirm email
          </Button>
          <Text className="mt-8 text-center text-muted-foreground text-sm italic">
            You can also copy and paste this link into your browser: {confirmationLink} (link
            expires in 1 hour)
          </Text>
        </Section>
      </Section>
    </>
  );
};
