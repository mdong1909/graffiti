import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import { useState } from "react";

import { EnvelopeItemMatchTitlePopover } from "./envelope-editor-match-title-popover";
import type { EnvelopeItemMatchTitlePrompt } from "./envelope-editor-match-title-popover";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { EnvelopeItemTitleInput } from "./envelope-editor-title-input";

/** The document's name, renamed in place. The PDF has a name of its own, which it offers to change too. */
export const EnvelopeEditorTitle = () => {
  const { envelope, updateEnvelope, isEditable } = useCurrentEnvelopeEditor();

  const [matchTitlePrompt, setMatchTitlePrompt] = useState<EnvelopeItemMatchTitlePrompt | null>(
    null,
  );

  // Follows the item while the prompt is up, and drops it once it no longer applies.
  const liveMatchTitlePrompt = followMatchTitlePrompt(matchTitlePrompt, envelope.envelopeItems);

  if (liveMatchTitlePrompt !== matchTitlePrompt) {
    setMatchTitlePrompt(liveMatchTitlePrompt);
  }

  // Downloads and emails are named after the envelope item, not the envelope.
  const onCommit = (title: string) => {
    const [envelopeItem] = envelope.envelopeItems;

    // Uploaded envelopes keep `.pdf` in their title, and emails add it back to the file name.
    const currentTitle = removePdfExtension(envelopeItem.title);
    const newTitle = removePdfExtension(title).trim();

    if (newTitle.length === 0 || currentTitle === newTitle) {
      setMatchTitlePrompt(null);
      return;
    }

    setMatchTitlePrompt({ envelopeItemId: envelopeItem.id, currentTitle, newTitle });
  };

  return (
    <EnvelopeItemMatchTitlePopover
      prompt={matchTitlePrompt}
      onClose={() => setMatchTitlePrompt(null)}
    >
      <EnvelopeItemTitleInput
        dataTestId="envelope-title-input"
        disabled={!isEditable}
        value={envelope.title}
        onChange={(title) => {
          updateEnvelope({
            data: {
              title,
            },
          });
        }}
        onCommit={onCommit}
        placeholder="Document title"
      />
    </EnvelopeItemMatchTitlePopover>
  );
};

const followMatchTitlePrompt = (
  prompt: EnvelopeItemMatchTitlePrompt | null,
  envelopeItems: Array<{ id: string; title: string }>,
): EnvelopeItemMatchTitlePrompt | null => {
  if (!prompt) {
    return null;
  }

  const [envelopeItem] = envelopeItems;

  if (envelopeItems.length !== 1 || envelopeItem.id !== prompt.envelopeItemId) {
    return null;
  }

  const currentTitle = removePdfExtension(envelopeItem.title);

  if (currentTitle === prompt.newTitle) {
    return null;
  }

  if (currentTitle !== prompt.currentTitle) {
    return {
      ...prompt,
      currentTitle,
    };
  }

  return prompt;
};
