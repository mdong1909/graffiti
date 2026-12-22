import { Body, Container, Head, Heading, Html, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateFooter } from "../template-components/template-footer";

export type PasskeyCodeTemplateProps = {
  userName: string;
  code: string;
  expiresInMinutes: number;
  assetBaseUrl?: string;
};

export const PasskeyCodeTemplate = ({
  userName,
  code,
  expiresInMinutes,
  assetBaseUrl = "http://localhost:3002",
}: PasskeyCodeTemplateProps) => (
  <Html>
    <Head />

    <Body className="mx-auto my-auto bg-background font-sans">
      <Preview>Enter this code to add a passkey to your account</Preview>

      <Section>
        <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-4 backdrop-blur-sm">
          <Section>
            <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6" />

            <Heading className="text-center font-semibold text-foreground text-lg">
              Add a passkey
            </Heading>

            <Text className="mt-2 text-center text-foreground">
              {userName ? `Hi ${userName}, enter` : "Enter"} this code to add a passkey to your
              account.
            </Text>

            <Section className="mt-6 rounded-lg bg-muted p-6 text-center">
              <Text className="font-bold text-2xl text-foreground tracking-wider">{code}</Text>
            </Section>

            <Text className="mt-4 text-center text-muted-foreground text-sm">
              The code works for {expiresInMinutes} minutes. If you didn't ask for it, someone may
              be using your account: sign out of every device in your security settings, and don't
              share the code.
            </Text>
          </Section>
        </Container>

        <Container className="mx-auto max-w-xl">
          <TemplateFooter isDocument={false} />
        </Container>
      </Section>
    </Body>
  </Html>
);
