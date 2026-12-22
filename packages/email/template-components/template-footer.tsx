import { Link, Section, Text } from "../components";

export type TemplateFooterProps = {
  isDocument?: boolean;
  reportUrl?: string;
};

export const TemplateFooter = ({ isDocument = true, reportUrl }: TemplateFooterProps) => {
  return (
    <Section>
      {reportUrl && (
        <Text className="my-4 text-base text-muted-foreground">
          Did not expect this email?{" "}
          <Link className="text-primary" href={reportUrl}>
            Click here to report the sender
          </Link>
          . Never sign a document you don't recognize or weren't expecting.
        </Text>
      )}

      {isDocument && (
        <Text className="my-4 text-base text-muted-foreground">
          This document was sent using{" "}
          <Link className="text-primary" href="https://documen.so/mail-footer">
            Graffiti
          </Link>
          .
        </Text>
      )}

      <Text className="my-8 text-muted-foreground text-sm">
        Graffiti, Inc.
        <br />
        2261 Market Street, #5211, San Francisco, CA 94114, USA
      </Text>
    </Section>
  );
};
