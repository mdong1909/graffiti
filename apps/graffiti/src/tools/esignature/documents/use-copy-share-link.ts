import { useCopyToClipboard } from "@graffiti/client/hooks/use-copy-to-clipboard.ts";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../../client/fate/unwrap-mutation";
import { createShareLinkByToken } from "../signing/sign-routes";

export type ShareLinkTarget = {
  envelopeId: string;

  /**
   * The recipient's signing token. Without one the link is created as the signed-in user.
   */
  token?: string;
};

/**
 * Creates a document's share link, or reads the one it has: through the recipient's token route, or as the
 * signed-in user through fate. Throws the library's `AppError`.
 */
export const useCreateShareLink = () => {
  const fate = useFateClient();

  return async ({ envelopeId, token }: ShareLinkTarget): Promise<{ slug: string }> => {
    if (token) {
      return await createShareLinkByToken(token, envelopeId);
    }

    return await unwrapMutation(
      fate.mutations.envelope.createShareLink({
        input: {
          envelopeId,
        },
        view: SHARE_LINK_SELECTION,
      }),
    );
  };
};

export type UseCopyShareLinkOptions = {
  onSuccess?: () => void;
  onError?: () => void;
};

export const useCopyShareLink = ({ onSuccess, onError }: UseCopyShareLinkOptions) => {
  const [, copyToClipboard] = useCopyToClipboard();
  const createShareLink = useCreateShareLink();

  const [isCreatingShareLink, setIsCreatingShareLink] = useState(false);

  /**
   * Copy a newly created, or pre-existing share link to the user's clipboard.
   */
  const createAndCopyShareLink = async (target: ShareLinkTarget) => {
    setIsCreatingShareLink(true);

    const valueToCopy = createShareLink(target)
      .then((result) => `${window.location.origin}/share/${result.slug}`)
      .finally(() => setIsCreatingShareLink(false));

    await copyShareLink(valueToCopy);
  };

  /**
   * Copy a share link to the user's clipboard.
   *
   * @param shareLink Either the share link itself or a promise that returns a shared link.
   */
  const copyShareLink = async (shareLink: Promise<string> | string) => {
    try {
      const isCopySuccess = await copyToClipboard(shareLink);
      if (!isCopySuccess) {
        throw new Error("Copy to clipboard failed");
      }

      onSuccess?.();
    } catch {
      onError?.();
    }
  };

  return {
    createAndCopyShareLink,
    copyShareLink,
    isCopyingShareLink: isCreatingShareLink,
  };
};

const SHARE_LINK_SELECTION = {
  id: true,
  slug: true,
} as const;
