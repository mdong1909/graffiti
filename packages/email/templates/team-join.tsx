import { Body, Container, Head, Html, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateImage } from "../template-components/template-image";

type TeamJoinEmailProps = {
  assetBaseUrl: string;
  baseUrl: string;
  memberName: string;
  memberEmail: string;
  teamName: string;
};

export const TeamJoinEmailTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  baseUrl = "https://example.com",
  memberName = "John Doe",
  memberEmail = "johndoe@example.com",
  teamName = "Estate name",
}: TeamJoinEmailProps) => {
  const previewText = "A member has joined your estate on Graffiti";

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
                A new member has joined your estate {teamName}
              </Text>

              <div className="mx-auto my-2 w-fit rounded-lg bg-muted px-4 py-2 font-medium text-base text-muted-foreground">
                {memberName || memberEmail}
              </div>
            </Section>
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
