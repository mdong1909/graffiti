import { Body, Container, Head, Html, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateImage } from "../template-components/template-image";

export type TeamEmailRemovedTemplateProps = {
  assetBaseUrl: string;
  teamEmail: string;
  teamName: string;
};

export const TeamEmailRemovedTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  teamEmail = "example@example.com",
  teamName = "Estate name",
}: TeamEmailRemovedTemplateProps) => {
  const previewText = `Estate email removed for ${teamName} on Graffiti`;

  return (
    <Html>
      <Head />
      <Body className="mx-auto my-auto font-sans">
        <Preview>{previewText}</Preview>

        <Section className="bg-background text-muted-foreground">
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid px-2 pt-2 backdrop-blur-sm">
            <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6 p-2" />

            <Section>
              <TemplateImage
                className="mx-auto"
                assetBaseUrl={assetBaseUrl}
                staticAsset="mail-open-alert.png"
              />
            </Section>

            <Section className="p-2 text-muted-foreground">
              <Text className="text-center font-medium text-foreground text-lg">
                Estate email removed
              </Text>

              <Text className="my-1 text-center text-base">
                The estate email <span className="font-bold">{teamEmail}</span> has been removed
                from the following estate
              </Text>

              <div className="mx-auto mt-2 mb-6 w-fit rounded-lg bg-muted px-4 py-2 font-medium text-base text-muted-foreground">
                {teamName}
              </div>
            </Section>
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
