import { AllowAiApp } from "@graffiti/ui/ai-apps/AllowAiApp";
import { Box, Button, Text } from "@mantine/core";
import { Link } from "@void/react";

import { answerConnectRequest } from "~/client/ai-access/answer-connect-request";
import { AuthMessage } from "~/client/auth/auth-message";

import type { Props } from "./connect.server";

import classes from "~/client/auth/auth-page.module.css";

export default function ConnectAiApp({ query, person, request }: Props) {
  if (request.state === "ask") {
    return (
      <Box w="100%" maw="32rem">
        <div className={classes.card}>
          <AllowAiApp
            appName={request.appName}
            destination={request.destination}
            person={person}
            onAnswer={async (isAllowed) => await answerConnectRequest(query, isAllowed)}
          />
        </div>
      </Box>
    );
  }

  const { title, text } = REFUSALS[request.state];

  return (
    <AuthMessage
      title={title}
      action={
        <Button component={Link} href="/">
          Open Graffiti
        </Button>
      }
    >
      <Text c="dimmed" size="sm">
        {text}
      </Text>
    </AuthMessage>
  );
}

const REFUSALS = {
  expired: {
    title: "This request has expired",
    text: "Go back to your AI app and connect Graffiti again.",
  },
  off: {
    title: "AI access is off",
    text: "An admin of the estate can turn it on in the estate’s settings. Then connect your AI app again.",
  },
  notAllowed: {
    title: "You can’t connect an AI app",
    text: "Only the estate’s agents and council members can.",
  },
};
