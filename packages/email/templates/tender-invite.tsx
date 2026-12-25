import { Body, Button, Container, Head, Html, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateImage } from "../template-components/template-image";

export type TenderInviteEmailProps = {
  assetBaseUrl: string;
  teamName: string;
  vendorName: string;
  title: string;
  /** With its time zone. */
  closesAt: string;
  bidLink: string;
};

export const TenderInviteEmailTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  teamName = "Team Name",
  vendorName = "Vendor",
  title = "Tender",
  closesAt = "",
  bidLink = "https://example.com",
}: TenderInviteEmailProps) => (
  <Html>
    <Head />
    <Body className="mx-auto my-auto font-sans">
      <Preview>{`Send your bid by ${closesAt}`}</Preview>

      <Section className="bg-background text-muted-foreground">
        <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-2 backdrop-blur-sm">
          <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6 p-2" />

          <Section>
            <TemplateImage
              className="mx-auto"
              assetBaseUrl={assetBaseUrl}
              staticAsset="document.png"
            />
          </Section>

          <Section className="p-2 text-muted-foreground">
            <Text className="text-center font-medium text-foreground text-lg">
              {teamName} invited {vendorName} to bid
            </Text>

            <div className="mx-auto my-2 w-fit rounded-lg bg-muted px-4 py-2 font-medium text-base text-muted-foreground">
              {title}
            </div>

            <Text className="my-1 text-center text-base">
              Closes <span className="text-foreground">{closesAt}</span>
            </Text>

            <Section className="mt-6 mb-6 text-center">
              <Button
                className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-medium text-primary-foreground text-sm no-underline"
                href={bidLink}
              >
                View tender
              </Button>
            </Section>

            <Text className="my-1 text-center text-sm">
              Nobody else can open your bid until the tender closes. You can replace it until then.
            </Text>

            <Text className="my-1 text-center text-sm">
              This link is yours alone. Anyone who has it can open and replace your bid, so don’t
              forward it.
            </Text>
          </Section>
        </Container>
      </Section>
    </Body>
  </Html>
);
