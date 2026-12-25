import type { ReactNode } from "react";

import { Body, Container, Head, Html, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";

export type BidReceiptEmailProps = {
  assetBaseUrl: string;
  teamName: string;
  vendorName: string;
  /** Its name in ACRA's register, with its UEN. */
  company: string | null;
  title: string;
  fileName: string;
  /** With its time zone. */
  receivedAt: string;
  /** The same moment to the second. */
  receivedAtUtc: string;
  /** Of the PDF, in hex. */
  sha256: string;
  /** It took the place of an earlier bid. */
  isReplacement: boolean;
};

export const BidReceiptEmailTemplate = ({
  assetBaseUrl = "http://localhost:3002",
  teamName = "Team Name",
  vendorName = "Vendor",
  company = null,
  title = "Tender",
  fileName = "bid.pdf",
  receivedAt = "",
  receivedAtUtc = "",
  sha256 = "",
  isReplacement = false,
}: BidReceiptEmailProps) => (
  <Html>
    <Head />
    <Body className="mx-auto my-auto font-sans">
      <Preview>{`${fileName}, received ${receivedAt}`}</Preview>

      <Section className="bg-background text-muted-foreground">
        <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-2 backdrop-blur-sm">
          <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6 p-2" />

          <Section className="p-2 text-muted-foreground">
            <Text className="mt-0 font-medium text-foreground text-lg">
              {teamName} received your bid
            </Text>

            <Fact label="Tender">{title}</Fact>
            <Fact label="From">{vendorName}</Fact>
            {company && <Fact label="Company">{company}</Fact>}
            <Fact label="File">{fileName}</Fact>
            <Fact label="Received">
              {receivedAt}
              <br />
              {receivedAtUtc}
            </Fact>
            <Fact label="SHA-256 fingerprint">
              <span className="font-mono text-sm" style={{ wordBreak: "break-all" }}>
                {sha256}
              </span>
            </Fact>

            <Text className="mt-6 mb-0 text-sm">
              Keep this email and your PDF. The fingerprint is worked out from the file, so anyone
              can check later that a PDF is the one you sent. Even a small change gives a different
              one.
            </Text>

            {isReplacement && (
              <Text className="mt-2 mb-0 text-sm">
                This bid took the place of the one you sent before, which is no longer kept.
              </Text>
            )}
          </Section>
        </Container>
      </Section>
    </Body>
  </Html>
);

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <Text className="mt-4 mb-0 text-sm">{label}</Text>
    <Text className="my-0 text-base text-foreground">{children}</Text>
  </>
);
