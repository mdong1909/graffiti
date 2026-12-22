import { Body, Container, Head, Hr, Html, Link, Preview, Section, Text } from "../components";
import { TemplateBrandingLogo } from "../template-components/template-branding-logo";
import { TemplateFooter } from "../template-components/template-footer";
import type { TemplateResetPasswordProps } from "../template-components/template-reset-password";
import { TemplateResetPassword } from "../template-components/template-reset-password";

/**
 * How the password came to be changed, so the email can say so.
 *
 * - RESET: via the emailed reset link, unauthenticated.
 * - UPDATE: via account settings, while signed in.
 */
export type TPasswordChangeSource = "RESET" | "UPDATE";

export type ResetPasswordTemplateProps = Partial<TemplateResetPasswordProps> & {
  source?: TPasswordChangeSource;
};

export const ResetPasswordTemplate = ({
  userName = "Lucas Smith",
  userEmail = "lucas@example.com",
  assetBaseUrl = "http://localhost:3002",
  source = "RESET",
}: ResetPasswordTemplateProps) => {
  const previewText =
    source === "RESET" ? "Password Reset Successful" : "Your password was changed";

  return (
    <Html>
      <Head />

      <Body className="mx-auto my-auto bg-background font-sans">
        <Preview>{previewText}</Preview>

        <Section>
          <Container className="mx-auto mt-8 mb-2 max-w-xl rounded-lg border border-border border-solid p-4 backdrop-blur-sm">
            <Section>
              <TemplateBrandingLogo assetBaseUrl={assetBaseUrl} className="mb-4 h-6" />

              <TemplateResetPassword
                userName={userName}
                userEmail={userEmail}
                assetBaseUrl={assetBaseUrl}
              />
            </Section>
          </Container>

          <Container className="mx-auto mt-12 max-w-xl">
            <Section>
              <Text className="my-4 font-semibold text-base">
                Hi, {userName}{" "}
                <Link className="font-normal text-muted-foreground" href={`mailto:${userEmail}`}>
                  ({userEmail})
                </Link>
              </Text>

              {source === "RESET" ? (
                <>
                  <Text className="mt-2 text-base text-muted-foreground">
                    We've changed your password as you asked. You can now sign in with your new
                    password.
                  </Text>
                  <Text className="mt-2 text-base text-muted-foreground">
                    Didn't request a password change? Reset your password from the sign-in page
                    right away.
                  </Text>
                </>
              ) : (
                <>
                  <Text className="mt-2 text-base text-muted-foreground">
                    Your password was just changed from your account security settings.
                  </Text>
                  <Text className="mt-2 text-base text-muted-foreground">
                    If this was you, no action is needed. If it wasn't, reset your password
                    immediately.
                  </Text>
                </>
              )}
            </Section>
          </Container>

          <Hr className="mx-auto mt-12 max-w-xl" />

          <Container className="mx-auto max-w-xl">
            <TemplateFooter isDocument={false} />
          </Container>
        </Section>
      </Body>
    </Html>
  );
};
