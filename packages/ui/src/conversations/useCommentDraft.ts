import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import {
  CONVERSATION_LIMITS,
  commentProblem,
} from "@graffiti/shared/conversations/conversations.ts";
import { useState } from "react";

import { useEditorUploads } from "../markdown/editorUploads.ts";
import { useTimeClock } from "../TimeProvider.tsx";

/**
 * A comment editor's draft and the button that publishes it: Post, Reply, or Save. `publish` gets
 * the trimmed draft once it's a comment that can be written (`commentProblem`) and resolves to why
 * it wasn't, or null; its `reset` puts other text in the editor (nothing after a comment, or a
 * refused one's text back), which starts from `initial` and remounts with `key`. Spread `editor`
 * on the app's editor and `button` on an `UploadButton`, which waits for the editor's images.
 */
export function useCommentDraft(
  start: string,
  publish: (markdown: string, reset: (markdown: string) => void) => Promise<string | null>,
) {
  const { region } = useTimeClock();
  const [draft, setDraft] = useState(start);
  const [shown, setShown] = useState({ initial: start, key: 0 });
  const reset = (markdown: string) => {
    setShown(({ key }) => ({ initial: markdown, key: key + 1 }));
    setDraft(markdown);
  };
  const images = useEditorUploads();
  const problem = () => commentProblem(draft, CONVERSATION_LIMITS.length, region);
  const action = usePendingAction(async () => problem() ?? publish(draft.trim(), reset));
  const tooLong = draft.trim().length > CONVERSATION_LIMITS.length;
  const run = () => action.run();
  return {
    draft,
    setDraft,
    initial: shown.initial,
    key: shown.key,
    error: action.error,
    note: tooLong ? problem() : action.error,
    editor: { uploads: images, onChange: setDraft, onSubmit: run },
    button: {
      uploads: images,
      waits: true,
      size: "compact-sm",
      loading: action.pending,
      disabled: !draft.trim() || tooLong,
      onClick: run,
    },
  } as const;
}
