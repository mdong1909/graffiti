import { Code, Text } from "@mantine/core";

import { AuthMessage } from "~/client/auth/auth-message";
import { SetUpEstateForm } from "~/client/auth/set-up-estate";

import type { Props } from "./setup.server";

export default function SetupPage({ hasSetupKey }: Props) {
  if (hasSetupKey) {
    return <SetUpEstateForm />;
  }

  return (
    <AuthMessage title="Graffiti isn't set up yet">
      <Text c="dimmed" size="sm">
        If you run this installation, set the <Code>SETUP_KEY</Code> secret to a random value of at
        least 16 characters, then reload this page to create the first admin.
      </Text>
    </AuthMessage>
  );
}
