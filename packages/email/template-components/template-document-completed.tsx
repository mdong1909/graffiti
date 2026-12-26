import { Button, Column, Img, Section, Text } from "../components";
import { getEmailAssetUrl } from "../utils/asset-url";
import { TemplateDocumentImage } from "./template-document-image";

export interface TemplateDocumentCompletedProps {
  signedPdfLink?: string;
  attached: boolean;
  owner: boolean;
  downloadLink: string;
  documentName: string;
  assetBaseUrl: string;
}

export const TemplateDocumentCompleted = ({
  signedPdfLink,
  attached,
  owner,
  downloadLink,
  documentName,
  assetBaseUrl,
}: TemplateDocumentCompletedProps) => {
  return (
    <>
      <TemplateDocumentImage className="mt-6" assetBaseUrl={assetBaseUrl} />

      <Section>
        <Section className="mb-4">
          <Column align="center">
            <Text className="font-semibold text-base text-foreground">
              <Img
                src={getEmailAssetUrl(assetBaseUrl, "static/completed.png")}
                className="-mt-0.5 mr-2 inline h-7 w-7 align-middle"
                alt=""
              />
              Completed
            </Text>
          </Column>
        </Section>

        <Text className="mb-0 text-center font-semibold text-foreground text-lg">
          “{documentName}” is signed
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          {attached
            ? "Your signed PDF is attached."
            : "The signed PDF is too large to attach. Open it online to download a copy."}
          {owner && " For the latest audit certificate, open the file and choose Download."}
        </Text>

        <Section className="mt-8 mb-6 text-center">
          <Button
            className="rounded-lg border border-border border-solid px-4 py-2 text-center font-medium text-foreground text-sm no-underline"
            href={signedPdfLink ?? downloadLink}
          >
            <Img
              src={getEmailAssetUrl(assetBaseUrl, "static/download.png")}
              className="mr-2 mb-0.5 inline h-5 w-5 align-middle"
              alt=""
            />
            {signedPdfLink ? "Download signed PDF" : "View signed document"}
          </Button>
          {signedPdfLink && (
            <Text className="mt-4 text-sm">
              <a href={downloadLink}>{owner ? "View file" : "View signing receipt"}</a>
            </Text>
          )}
        </Section>
      </Section>
    </>
  );
};
