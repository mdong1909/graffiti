import { Body, Container, Head, Html, Img, Preview, Section } from "../components";
import type { TemplateAdminUserCreatedProps } from "../template-components/template-admin-user-created";
import { TemplateAdminUserCreated } from "../template-components/template-admin-user-created";
import { TemplateFooter } from "../template-components/template-footer";
import { getEmailAssetUrl } from "../utils/asset-url";

export const AdminUserCreatedTemplate = ({
  resetPasswordLink,
  assetBaseUrl = "http://localhost:3002",
}: TemplateAdminUserCreatedProps) => {
  const previewText = "Set your password for Graffiti";

  return (
    <Html>
      <Head />
      <Body className="mx-auto my-auto bg-background font-sans">
        <Preview>{previewText}</Preview>

        <Section>
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-4 backdrop-blur-sm">
            <Section>
              <Img
                src={getEmailAssetUrl(assetBaseUrl, "static/logo.png")}
                alt="Graffiti Logo"
                className="mb-4 h-6"
              />

              <TemplateAdminUserCreated
                resetPasswordLink={resetPasswordLink}
                assetBaseUrl={assetBaseUrl}
              />
            </Section>
          </Container>
          <div className="mx-auto mt-12 max-w-xl" />

          <Container className="mx-auto max-w-xl">
            <TemplateFooter isDocument={false} />
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
