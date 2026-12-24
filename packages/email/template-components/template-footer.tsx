import { Link, Section, Text } from "../components";

export type TemplateFooterProps = {
  isDocument?: boolean;
  /** The email asks someone to sign. */
  isSigningRequest?: boolean;
};

export const TemplateFooter = ({
  isDocument = true,
  isSigningRequest = false,
}: TemplateFooterProps) => {
  return (
    <Section>
      {isSigningRequest && (
        <Text className="my-4 text-base text-muted-foreground">
          Never sign a document you don't recognize or weren't expecting.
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
