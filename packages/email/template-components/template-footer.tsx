import { Section, Text } from "../components";

export type TemplateFooterProps = {
  /** The email asks someone to sign. */
  isSigningRequest?: boolean;
};

export const TemplateFooter = ({ isSigningRequest = false }: TemplateFooterProps) => {
  return (
    <Section>
      {isSigningRequest && (
        <Text className="my-4 text-base text-muted-foreground">
          Never sign a document you don't recognize or weren't expecting.
        </Text>
      )}

      <Text className="my-4 text-base text-muted-foreground">
        This document was sent using Graffiti.
      </Text>
    </Section>
  );
};
