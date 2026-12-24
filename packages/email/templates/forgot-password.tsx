import { Body, Container, Head, Html, Preview, Section } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import type { TemplateForgotPasswordProps } from "../template-components/template-forgot-password";
import { TemplateForgotPassword } from "../template-components/template-forgot-password";

export type ForgotPasswordTemplateProps = Partial<TemplateForgotPasswordProps>;

export const ForgotPasswordTemplate = ({
  resetPasswordLink = "https://example.com",
  assetBaseUrl = "http://localhost:3002",
}: ForgotPasswordTemplateProps) => {
  const previewText = "Password Reset Requested";

  return (
    <Html>
      <Head />

      <Body className="mx-auto my-auto bg-background font-sans">
        <Preview>{previewText}</Preview>

        <Section>
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-4 backdrop-blur-sm">
            <Section>
              <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6" />

              <TemplateForgotPassword
                resetPasswordLink={resetPasswordLink}
                assetBaseUrl={assetBaseUrl}
              />
            </Section>
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
