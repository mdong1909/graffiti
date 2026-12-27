import { Body, Container, Head, Heading, Html, Preview, Text, Link } from "../components";

export const EmailChangeTemplate = ({
  code,
  newEmail,
  settingsUrl,
  expiresInMinutes,
}: {
  code: string;
  newEmail: string | null;
  settingsUrl: string;
  expiresInMinutes: number;
}) => (
  <Html>
    <Head />
    <Preview>Confirm your Graffiti sign-in email</Preview>
    <Body>
      <Container>
        <Heading>
          {newEmail ? "Approve a change to your sign-in email" : "Verify your new email"}
        </Heading>
        <Text>
          {newEmail ? (
            <>
              An admin requested a change to <strong>{newEmail}</strong>. This will also be your
              password recovery address.
            </>
          ) : (
            "An admin requested this address for a Graffiti account."
          )}
        </Text>
        <Text>
          Only if you requested this change, sign in with your current email and open{" "}
          <Link href={settingsUrl}>Settings → Profile → Confirm change</Link>. Enter this code for
          your {newEmail ? "current" : "new"} email and the other code from your other inbox.
        </Text>
        <Text className="font-bold text-2xl">{code}</Text>
        <Text>
          Both codes expire in {expiresInMinutes} minutes. Never share them, even with an admin. If
          you didn’t request this, ignore this message. Your account will stay the same.
        </Text>
      </Container>
    </Body>
  </Html>
);
