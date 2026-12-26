import { Body, Container, Head, Html, Preview, Section } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import type { TemplateDocumentCompletedProps } from "../template-components/template-document-completed";
import { TemplateDocumentCompleted } from "../template-components/template-document-completed";
import { TemplateFooter } from "../template-components/template-footer";

export type DocumentCompletedEmailTemplateProps = Partial<TemplateDocumentCompletedProps>;

export const DocumentCompletedEmailTemplate = ({
  signedPdfLink,
  attached = true,
  owner = false,
  downloadLink = "https://example.com",
  documentName = "Example Contract.pdf",
  assetBaseUrl = "http://localhost:3002",
}: DocumentCompletedEmailTemplateProps) => {
  const previewText = attached
    ? "Your signed PDF is attached."
    : "Your signed PDF is ready online.";

  return (
    <Html>
      <Head />
      <Body className="mx-auto my-auto font-sans">
        <Preview>{previewText}</Preview>

        <Section className="bg-background">
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-2 backdrop-blur-sm">
            <Section className="p-2">
              <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6" />

              <TemplateDocumentCompleted
                signedPdfLink={signedPdfLink}
                attached={attached}
                owner={owner}
                downloadLink={downloadLink}
                documentName={documentName}
                assetBaseUrl={assetBaseUrl}
              />
            </Section>
          </Container>

          <Container className="mx-auto max-w-xl">
            <TemplateFooter />
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
