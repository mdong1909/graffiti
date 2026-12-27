import { useDebouncedValue } from "@graffiti/client/hooks/use-debounced-value.ts";
import { updateEditorSigners } from "@graffiti/client/hooks/use-editor-recipients.ts";
import type { TEditorRecipientsFormSchema } from "@graffiti/client/hooks/use-editor-recipients.ts";
import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { DocumentSigningOrder } from "@graffiti/shared/records/enums.ts";
import { normalizeGroupedSigningOrders } from "@graffiti/shared/utils/recipient-groups.ts";
import { SignerList } from "@graffiti/ui/signing/SignerList";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { useFormState, useWatch } from "react-hook-form";

import { useCspNonce } from "~/client/nonce";
import {
  RecipientSuggestionsView,
  readRecipientSuggestions,
  recipientSuggestionsRequest,
} from "~/client/team/views";
import type { TRecipientSuggestion } from "~/client/team/views";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import type { RecipientAutoCompleteOption } from "./recipient-autocomplete-input";
import { RecipientRow } from "./recipient-row";

type TEditorSigner = TEditorRecipientsFormSchema["signers"][number];

export const RecipientStepList = () => {
  const cspNonce = useCspNonce();

  const { envelope, editorRecipients, isCscMode } = useCurrentEnvelopeEditor();
  const { form } = editorRecipients;

  const [recipientSearchQuery, setRecipientSearchQuery] = useState("");

  const debouncedRecipientSearchQuery = useDebouncedValue(recipientSearchQuery, 500);

  const recipientSuggestions = useRecipientSuggestions(
    envelope.estateId,
    debouncedRecipientSearchQuery,
  );

  const watchedSigners = useWatch({
    control: form.control,
    name: "signers",
  });
  const signingOrder = useWatch({
    control: form.control,
    name: "signingOrder",
  });
  const { isSubmitting } = useFormState({
    control: form.control,
  });

  const flatIndexByFormId = new Map(watchedSigners.map((signer, index) => [signer.formId, index]));

  const applySigners = (updatedSigners: Array<TEditorSigner>) => {
    updateEditorSigners(form, updatedSigners);

    void form.trigger("signers");
  };

  const handleRoleChange = (signerIndex: number, role: RecipientRole) => {
    const currentSigners = form.getValues("signers");

    const updatedSigners = normalizeGroupedSigningOrders(
      currentSigners.map((signer, index) => ({
        ...signer,
        role: index === signerIndex ? role : signer.role,
      })),
    );

    applySigners(updatedSigners);
  };

  const handleRemove = (signerIndex: number) => {
    const signer = form.getValues("signers")[signerIndex];

    if (!signer) {
      return;
    }

    const updatedSigners = normalizeGroupedSigningOrders(
      form.getValues("signers").filter((s) => s.formId !== signer.formId),
    );

    applySigners(updatedSigners);
  };

  const handleAutoCompleteSelect = (
    signerIndex: number,
    suggestion: RecipientAutoCompleteOption,
  ) => {
    form.setValue(`signers.${signerIndex}.email`, suggestion.email, {
      shouldValidate: true,
      shouldDirty: true,
    });
    form.setValue(`signers.${signerIndex}.name`, suggestion.name || "", {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  return (
    <SignerList
      signers={watchedSigners}
      isInOrder={signingOrder === DocumentSigningOrder.SEQUENTIAL}
      // AES and QES signatures have to follow one another, so nobody can share a turn.
      canGroup={!isCscMode}
      isDisabled={isSubmitting}
      nonce={cspNonce}
      onMove={(move) => applySigners(move(form.getValues("signers")))}
      renderSigner={(signer, drag) => (
        <RecipientRow
          signerIndex={flatIndexByFormId.get(signer.formId) ?? -1}
          signer={signer}
          handleProps={drag?.handleProps}
          isDragging={drag?.isDragging ?? false}
          isRemoveDisabled={watchedSigners.length === 1}
          recipientSuggestions={recipientSuggestions}
          onRoleChange={handleRoleChange}
          onRemove={handleRemove}
          onAutoCompleteSelect={handleAutoCompleteSelect}
          onSearchQueryChange={setRecipientSearchQuery}
        />
      )}
    />
  );
};

type TRecipientSuggestionsResult = {
  query: string;
  suggestions: Array<TRecipientSuggestion>;
};

/**
 * Suggestions for a query of two or more characters. Fetched outside Suspense, so typing never swaps the editor for a
 * fallback; a failed lookup shows no suggestions.
 */
const useRecipientSuggestions = (estateId: number, query: string) => {
  const fate = useFateClient();

  const [result, setResult] = useState<TRecipientSuggestionsResult | null>(null);

  const isEnabled = query.length > 1;

  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    let isCancelled = false;

    const load = async (): Promise<Array<TRecipientSuggestion>> => {
      const { recipientSuggestions: ref } = await fate.request(
        recipientSuggestionsRequest(estateId, query),
      );

      if (!ref) {
        return [];
      }

      const { data } = await fate.readView(RecipientSuggestionsView, ref);

      return readRecipientSuggestions(data.results);
    };

    void load()
      .catch(() => [])
      .then((suggestions) => {
        if (!isCancelled) {
          setResult({
            query,
            suggestions,
          });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [fate, estateId, query, isEnabled]);

  const isCurrent = isEnabled && result?.query === query;

  return isCurrent ? result.suggestions : [];
};
