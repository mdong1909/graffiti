import { LeaveUnsavedDialog } from "@graffiti/ui/LeaveUnsavedDialog";
import { useConfirmLeave } from "@void/react";
import { useEffect, useEffectEvent, useState } from "react";

import { describeSaveFailure } from "./describe-save-failure";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

/** A save on a working connection is done by then, and nobody has to be asked. */
const SAVE_BEFORE_ASKING_MS = 1000;

/**
 * Saves what's still waiting when someone opens another page, and asks only when that doesn't work or takes long.
 * Closing the tab shows the browser's own question.
 */
export const LeaveEditorDialog = () => {
  const { hasUnsavedEdits, isAutosaving, autosaveFailure, flushAutosave } =
    useCurrentEnvelopeEditor();

  const { asking, leave, stay } = useConfirmLeave(hasUnsavedEdits);

  const [isOpen, setIsOpen] = useState(false);

  const save = async () => {
    try {
      await flushAutosave();
    } catch {
      setIsOpen(true);
    }
  };

  const onAsked = useEffectEvent(flushAutosave);

  useEffect(() => {
    if (!asking) {
      return;
    }

    onAsked().catch(() => setIsOpen(true));

    const timer = setTimeout(() => setIsOpen(true), SAVE_BEFORE_ASKING_MS);

    return () => {
      clearTimeout(timer);
      setIsOpen(false);
    };
  }, [asking]);

  // However it got saved: by the attempt above, the button, or a try of its own while the question was open.
  useEffect(() => {
    if (asking && !hasUnsavedEdits) {
      leave();
    }
  }, [asking, hasUnsavedEdits, leave]);

  const canTryAgain = !autosaveFailure || describeSaveFailure(autosaveFailure).canTryAgain;

  return (
    <LeaveUnsavedDialog
      opened={asking && isOpen}
      hasFailed={autosaveFailure !== null}
      isSaving={isAutosaving}
      onStay={stay}
      onLeave={leave}
      onTryAgain={canTryAgain ? () => void save() : undefined}
    />
  );
};
