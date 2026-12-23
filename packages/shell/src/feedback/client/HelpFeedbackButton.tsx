import { Button } from "@mantine/core";
import { ChatCenteredTextIcon } from "@phosphor-icons/react";

import { openFeedback } from "./store.ts";

/** Send feedback in Help's foot (`HelpFoot` from `@graffiti/shell/help/index.ts`): opens the composer. */
export function HelpFeedbackButton() {
  return (
    <Button
      size="compact-sm"
      variant="subtle"
      color="gray"
      leftSection={<ChatCenteredTextIcon size={14} />}
      onClick={() => openFeedback()}
    >
      Send feedback
    </Button>
  );
}
