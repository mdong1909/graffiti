import { Section, Text } from "../components";
import { TemplateDocumentImage } from "./template-document-image";

export type TemplateRecipientRemovedByAdminProps = {
  documentName: string;
  recipientName: string;
  recipientEmail: string;
  assetBaseUrl: string;
};

export const TemplateRecipientRemovedByAdmin = ({
  documentName,
  recipientName,
  recipientEmail,
  assetBaseUrl,
}: TemplateRecipientRemovedByAdminProps) => {
  const recipientLabel =
    recipientName && recipientName !== recipientEmail
      ? `${recipientName} (${recipientEmail})`
      : recipientEmail;

  return (
    <>
      <TemplateDocumentImage className="mt-6" assetBaseUrl={assetBaseUrl} />

      <Section>
        <Text className="mt-6 mb-0 text-left font-semibold text-foreground text-lg">
          A recipient has been removed from your document
        </Text>

        <Text className="mx-auto mt-1 mb-6 text-left text-base text-muted-foreground">
          {recipientLabel} has been removed from the document "{documentName}" by an administrator,
          typically at the request of the document sender.
        </Text>

        <Text className="mx-auto mt-1 mb-6 text-left text-base text-muted-foreground">
          There is no action required on your side. If you believe this was a mistake, please
          contact your administrator.
        </Text>
      </Section>
    </>
  );
};
