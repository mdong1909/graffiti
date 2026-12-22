import { Body, Container, Head, Hr, Html, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateFooter } from "../template-components/template-footer";

type TeamLimitsUpdatedEmailProps = {
  assetBaseUrl: string;
  teamName: string;
};

export const TeamLimitsUpdatedEmailTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  teamName = "Team Name",
}: TeamLimitsUpdatedEmailProps) => {
  return (
    <Html>
      <Head />
      <Body className="mx-auto my-auto font-sans">
        <Preview>{TEAM_LIMITS_UPDATED_SUBJECT}</Preview>

        <Section className="bg-background text-muted-foreground">
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-2 backdrop-blur-sm">
            <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6 p-2" />

            <Section className="p-2 text-muted-foreground">
              <Text className="text-center font-medium text-foreground text-lg">
                {TEAM_LIMITS_UPDATED_SUBJECT}
              </Text>

              <div className="mx-auto my-2 w-fit rounded-lg bg-muted px-4 py-2 font-medium text-base text-muted-foreground">
                {teamName}
              </div>

              <Text className="text-center text-base">
                We've updated the usage limits for your team.
              </Text>

              <Text className="text-center text-base">
                If you recently received an email regarding your usage limits, this change was made
                in response to that.
              </Text>
            </Section>
          </Container>

          <Hr className="mx-auto mt-12 max-w-xl" />

          <Container className="mx-auto max-w-xl">
            <TemplateFooter isDocument={false} />
          </Container>
        </Section>
      </Body>
    </Html>
  );
};

export const TEAM_LIMITS_UPDATED_SUBJECT = "Your team limits have been updated";
