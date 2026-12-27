import { Body, Button, Container, Head, Heading, Html, Preview, Text } from "../components";

export const EmailChangeTemplate = ({
  confirmationUrl,
  expiresInMinutes,
}: {
  confirmationUrl: string;
  expiresInMinutes: number;
}) => (
  <Html>
    <Head />
    <Preview>Verify your new Graffiti email</Preview>
    <Body>
      <Container>
        <Heading>Verify your new email</Heading>
        <Text>
          An admin requested this address for your Graffiti account. Open the link and confirm the
          change in Graffiti. Until then, your sign-in and password recovery address stays the same.
        </Text>
        <Button className="rounded-lg bg-black px-4 py-3 text-white" href={confirmationUrl}>
          Verify new email
        </Button>
        <Text>
          This link expires in {expiresInMinutes} minutes. If you didn’t request this change, ignore
          this message.
        </Text>
      </Container>
    </Body>
  </Html>
);
