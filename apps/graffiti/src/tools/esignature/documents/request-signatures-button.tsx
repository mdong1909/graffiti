import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Text } from "@mantine/core";
import { SignatureIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";

import { formatFileEditPath } from "../../files/paths";
import { EnvelopeIdView } from "./views";

/** Starts a request for signatures on a file, and opens it in the editor. */
export const RequestSignaturesButton = ({ fileId }: { fileId: string }) => {
  const router = useRouter();
  const fate = useFateClient();
  const team = useCurrentTeam();

  const request = usePendingAction(async () => {
    try {
      await unwrapMutation(
        fate.mutations.envelope.requestSignatures({
          input: {
            estateId: team.id,
            fileId,
          },
          view: EnvelopeIdView,
        }),
      );

      await router.visit(toHref(formatFileEditPath(fileId)));
    } catch (error) {
      return FAILURES[AppError.parseError(error).code] ?? "Couldn’t start the request. Try again.";
    }
  });

  return (
    <>
      <LoadingButton
        leftSection={<SignatureIcon size={16} />}
        loading={request.pending}
        loadingLabel="Preparing…"
        onClick={() => request.run()}
      >
        Request signatures
      </LoadingButton>
      {request.error && (
        <Text size="sm" c="red" role="alert">
          {request.error}
        </Text>
      )}
    </>
  );
};

const FAILURES: Partial<Record<string, string>> = {
  INVALID_DOCUMENT_FILE:
    "This PDF is damaged or has a password, so it can’t be signed. Upload one without a password.",
  INVALID_REQUEST: "Someone already asked for signatures on this file. Reload to see it.",
};
