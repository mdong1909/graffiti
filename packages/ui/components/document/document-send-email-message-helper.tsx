import { Code, List, Text } from "@mantine/core";

import classes from "./document-send-email-message-helper.module.css";

export const DocumentSendEmailMessageHelper = () => {
  return (
    <div>
      <Text size="sm" c="dimmed">
        You can use the following variables in your message:
      </Text>

      <List size="sm" c="dimmed" className={classes.list}>
        <List.Item>
          <Code className={classes.code}>{"{signer.name}"}</Code> - The signer's name
        </List.Item>
        <List.Item>
          <Code className={classes.code}>{"{signer.email}"}</Code> - The signer's email
        </List.Item>
        <List.Item>
          <Code className={classes.code}>{"{document.name}"}</Code> - The document's name
        </List.Item>
      </List>
    </div>
  );
};
