import { Heading, Img, Section, Text } from "../components";
import { getEmailAssetUrl } from "../utils/asset-url";

export type TemplateAccessAuth2FAProps = {
  documentTitle: string;
  code: string;
  userEmail: string;
  userName: string;
  expiresInMinutes: number;
  assetBaseUrl?: string;
};

export const TemplateAccessAuth2FA = ({
  documentTitle,
  code,
  userName,
  expiresInMinutes,
  assetBaseUrl = "http://localhost:3002",
}: TemplateAccessAuth2FAProps) => {
  return (
    <div>
      <Img
        src={getEmailAssetUrl(assetBaseUrl, "static/document.png")}
        alt="Document"
        className="mx-auto h-12 w-12"
      />

      <Section className="mt-8">
        <Heading className="text-center font-semibold text-foreground text-lg">
          Verification Code Required
        </Heading>

        <Text className="mt-2 text-center text-foreground">
          Hi {userName}, you need to enter a verification code to complete the document "
          {documentTitle}".
        </Text>

        <Section className="mt-6 rounded-lg bg-muted p-6 text-center">
          <Text className="mb-2 font-medium text-muted-foreground text-sm">
            Your verification code:
          </Text>
          <Text className="font-bold text-2xl text-foreground tracking-wider">{code}</Text>
        </Section>

        <Text className="mt-4 text-center text-muted-foreground text-sm">
          {expiresInMinutes === 1
            ? `This code will expire in ${expiresInMinutes} minute.`
            : `This code will expire in ${expiresInMinutes} minutes.`}
        </Text>

        <Text className="mt-4 text-center text-muted-foreground text-sm">
          If you didn't request this verification code, you can safely ignore this email.
        </Text>
      </Section>
    </div>
  );
};
