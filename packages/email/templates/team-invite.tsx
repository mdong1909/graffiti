import { Body, Button, Container, Head, Html, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateImage } from "../template-components/template-image";

export type TeamInviteEmailProps = {
  assetBaseUrl: string;
  baseUrl: string;
  senderName: string;
  teamName: string;
  token: string;
};

export const TeamInviteEmailTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  baseUrl = "https://example.com",
  senderName = "John Doe",
  teamName = "Estate name",
  token = "",
}: TeamInviteEmailProps) => {
  const previewText = "Accept invitation to join an estate on Graffiti";

  return (
    <Html>
      <Head />
      <Body className="mx-auto my-auto font-sans">
        <Preview>{previewText}</Preview>

        <Section className="bg-background text-muted-foreground">
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-2 backdrop-blur-sm">
            <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6 p-2" />

            <Section>
              <TemplateImage
                className="mx-auto"
                assetBaseUrl={assetBaseUrl}
                staticAsset="add-user.png"
              />
            </Section>

            <Section className="p-2 text-muted-foreground">
              <Text className="text-center font-medium text-foreground text-lg">
                Join {teamName} on Graffiti
              </Text>

              <Text className="my-1 text-center text-base">
                You have been invited to join the following estate
              </Text>

              <div className="mx-auto my-2 w-fit rounded-lg bg-muted px-4 py-2 font-medium text-base text-muted-foreground">
                {teamName}
              </div>

              <Text className="my-1 text-center text-base">
                by <span className="text-foreground">{senderName}</span>
              </Text>

              <Section className="mt-6 mb-6 text-center">
                <Button
                  className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-medium text-primary-foreground text-sm no-underline"
                  href={`${baseUrl}/team/invite/${token}`}
                >
                  Accept
                </Button>{" "}
                <Button
                  className="ml-4 inline-flex items-center justify-center rounded-lg bg-muted px-6 py-3 text-center font-medium text-muted-foreground text-sm no-underline"
                  href={`${baseUrl}/team/decline/${token}`}
                >
                  Decline
                </Button>
              </Section>
            </Section>
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
