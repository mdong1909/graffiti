import { Section, Text } from "../components";
import { TemplateDocumentImage } from "./template-document-image";

export interface TemplateDocumentCancelProps {
  inviterName: string;
  inviterEmail: string;
  documentName: string;
  assetBaseUrl: string;
  cancellationReason?: string;
}

export const TemplateDocumentCancel = ({
  inviterName,
  documentName,
  assetBaseUrl,
  cancellationReason,
}: TemplateDocumentCancelProps) => {
  return (
    <>
      <TemplateDocumentImage className="mt-6" assetBaseUrl={assetBaseUrl} />

      <Section>
        <Text className="mx-auto mb-0 max-w-[80%] text-center font-semibold text-foreground text-lg">
          {inviterName} has cancelled the document
          <br />"{documentName}"
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          All signatures have been voided.
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          You don't need to sign it anymore.
        </Text>

        {cancellationReason && (
          <Text className="mt-4 text-center text-base">
            Reason for cancellation: {cancellationReason}
          </Text>
        )}
      </Section>
    </>
  );
};
