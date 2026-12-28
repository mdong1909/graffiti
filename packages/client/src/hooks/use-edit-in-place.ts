import { useState } from "react";
import type { KeyboardEvent } from "react";

type EditInPlaceOptions = {
  value: string;
  /** Resolves to whether it was saved. The field stays open when it wasn't. */
  onSave: (value: string) => Promise<boolean>;
  /** Leaving it empty keeps what was there. */
  isRequired?: boolean;
  /** For text of more than one line, where Enter adds a line and ⌘ or Ctrl with Enter saves. */
  hasLines?: boolean;
};

/** Words that open for typing where they are. Leaving the field saves them, and Esc puts them back. */
export const useEditInPlace = ({
  value,
  onSave,
  isRequired = false,
  hasLines = false,
}: EditInPlaceOptions) => {
  // Null while it's only read.
  const [draft, setDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (typed: string) => {
    const next = typed.trim();

    if (next === value || (isRequired && next === "")) {
      setDraft(null);
      return;
    }

    setIsSaving(true);

    try {
      if (await onSave(next)) {
        setDraft(null);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return {
    draft,
    setDraft,
    save,
    start: () => setDraft(value),
    /** Spread these on the field, with `draft` as its value. */
    fieldProps: {
      autoFocus: true,
      disabled: isSaving,
      // The panel or page it's in leaves Esc to it.
      "data-handles-escape": true,
      onBlur: () => {
        // Changing to another window isn't leaving the field.
        if (document.hasFocus() && !isSaving && draft !== null) {
          void save(draft);
        }
      },
      onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (event.nativeEvent.isComposing) {
          return;
        }

        if (event.key === "Escape") {
          event.stopPropagation();
          event.preventDefault();
          setDraft(null);
        }

        if (event.key === "Enter" && (!hasLines || event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      },
    },
  };
};
