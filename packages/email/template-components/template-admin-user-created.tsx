import { Button, Link, Section, Text } from '../components';
import { TemplateDocumentImage } from './template-document-image';

export type TemplateAdminUserCreatedProps = {
  resetPasswordLink: string;
  assetBaseUrl: string;
};

export const TemplateAdminUserCreated = ({ resetPasswordLink, assetBaseUrl }: TemplateAdminUserCreatedProps) => {
  return (
    <>
      <TemplateDocumentImage className="mt-6" assetBaseUrl={assetBaseUrl} />

      <Section className="flex-row items-center justify-center">
        <Text className="mx-auto mb-0 max-w-[80%] text-center font-semibold text-foreground text-lg">
          Welcome to Documenso!
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          An administrator has created a Documenso account for you.
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          To get started, please set your password by clicking the button below:
        </Text>

        <Section className="mt-8 mb-6 text-center">
          <Button
            className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-medium text-primary-foreground text-sm no-underline"
            href={resetPasswordLink}
          >
            Set Password
          </Button>
          <Text className="mt-8 text-center text-muted-foreground text-sm italic">
            You can also copy and paste this link into your browser: {resetPasswordLink} (link expires in 24 hours)
          </Text>
        </Section>

        <Section className="mt-8">
          <Text className="text-center text-muted-foreground text-sm">
            If you didn't expect this account or have any questions, please{' '}
            <Link href="mailto:support@documenso.com" className="text-primary">
              contact support
            </Link>
            .
          </Text>
        </Section>
      </Section>
    </>
  );
};
