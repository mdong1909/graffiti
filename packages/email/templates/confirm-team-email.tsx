import { Body, Button, Container, Head, Html, Link, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateImage } from "../template-components/template-image";

export type ConfirmTeamEmailProps = {
  assetBaseUrl: string;
  baseUrl: string;
  teamName: string;
  token: string;
};

export const ConfirmTeamEmailTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  baseUrl = "https://example.com",
  teamName = "Estate name",
  token = "",
}: ConfirmTeamEmailProps) => {
  const previewText = `Accept estate email request for ${teamName} on Graffiti`;

  return (
    <Html>
      <Head />
      <Body className="mx-auto my-auto font-sans">
        <Preview>{previewText}</Preview>

        <Section className="bg-background">
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid px-2 pt-2 backdrop-blur-sm">
            <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6 p-2" />

            <Section>
              <TemplateImage
                className="mx-auto"
                assetBaseUrl={assetBaseUrl}
                staticAsset="mail-open.png"
              />
            </Section>

            <Section className="p-2 text-muted-foreground">
              <Text className="text-center font-medium text-foreground text-lg">
                Verify your estate email address
              </Text>

              <Text className="text-center text-base">
                <span className="font-bold">{teamName}</span> has requested to use your email
                address for the estate on Graffiti.
              </Text>

              <Section className="mt-6">
                <Text className="my-0 text-sm">
                  By accepting this request, you will be granting <strong>{teamName}</strong> access
                  to:
                </Text>

                <ul className="mt-2 mb-0">
                  <li className="text-sm">
                    View all documents sent to and from this email address
                  </li>
                  <li className="mt-1 text-sm">
                    Allow document recipients to reply directly to this email address
                  </li>
                  <li className="mt-1 text-sm">
                    Send documents on behalf of the estate using the email address
                  </li>
                </ul>

                <Text className="mt-2 text-sm">
                  You can revoke access at any time in your estate settings on Graffiti{" "}
                  <Link href={`${baseUrl}/settings`}>here</Link>.
                </Text>
              </Section>

              <Section className="mt-8 mb-6 text-center">
                <Button
                  className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-medium text-primary-foreground text-sm no-underline"
                  href={`${baseUrl}/team/verify/email/${token}`}
                >
                  Accept
                </Button>
              </Section>
            </Section>

            <Text className="text-center text-muted-foreground text-xs">
              Link expires in 1 hour.
            </Text>
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
