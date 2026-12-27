import { Body, Button, Container, Head, Heading, Html, Preview, Text } from "../components";

type EmailChangeProps = { expiresInMinutes: number } & (
  | { code: string; newEmail: string; confirmationUrl?: never }
  | { confirmationUrl: string; code?: never; newEmail?: never }
);

export const EmailChangeTemplate = ({
  code,
  newEmail,
  confirmationUrl,
  expiresInMinutes,
}: EmailChangeProps) => (
  <Html>
    <Head />
    <Preview>
      {confirmationUrl
        ? "Verify your new Graffiti email"
        : "Approve a Graffiti sign-in email change"}
    </Preview>
    <Body>
      <Container>
        <Heading>
          {confirmationUrl ? "Verify your new email" : "Approve a change to your sign-in email"}
        </Heading>
        {confirmationUrl ? (
          <>
            <Text>
              An admin requested this address for a Graffiti account. Open the link, sign in with
              your current email and enter the code sent there.
            </Text>
            <Button className="rounded-lg bg-black px-4 py-3 text-white" href={confirmationUrl}>
              Verify new email
            </Button>
          </>
        ) : (
          <>
            <Text>
              An admin requested a change to <strong>{newEmail}</strong>. This will also be your
              password recovery address.
            </Text>
            <Text>
              Open the link sent to that address and enter this code to approve the change. Never
              share it, even with an admin.
            </Text>
            <Text className="font-bold text-2xl">{code}</Text>
          </>
        )}
        <Text>
          The {confirmationUrl ? "link" : "code"} expires in {expiresInMinutes} minutes. If you
          didn’t request this, ignore this message. Your account will stay the same.
        </Text>
      </Container>
    </Body>
  </Html>
);
