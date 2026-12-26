import { useEditorFields } from "@graffiti/client/hooks/use-editor-fields.ts";
import type { TLocalField } from "@graffiti/client/hooks/use-editor-fields.ts";
import { useEditorRecipients } from "@graffiti/client/hooks/use-editor-recipients.ts";
import { useEnvelopeAutosave } from "@graffiti/client/hooks/use-envelope-autosave.ts";
import type { AutosaveFailure } from "@graffiti/client/hooks/use-envelope-autosave.ts";
import { IS_INSTANCE_CSC_MODE } from "@graffiti/shared/constants/app.ts";
import { getRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import type { TRenameEnvelopeItemRequest } from "@graffiti/shared/types/envelope/rename-envelope-item.ts";
import type { TSetEnvelopeFieldsRequest } from "@graffiti/shared/types/envelope/set-envelope-fields.ts";
import type { TSetEnvelopeRecipientsRequest } from "@graffiti/shared/types/envelope/set-envelope-recipients.ts";
import type { TUpdateEnvelopeRequest } from "@graffiti/shared/types/envelope/update-envelope.ts";
import { isEnvelopeEditable } from "@graffiti/shared/utils/envelope.ts";
import { canRecipientHaveFields } from "@graffiti/shared/utils/recipients.ts";
import { createContext, useContext, useRef, useState, useSyncExternalStore } from "react";
import type React from "react";

type UpdateEnvelopePayload = Pick<TUpdateEnvelopeRequest, "data" | "meta">;

/**
 * What a save answers with: the envelope's stored values, including the auth options the server settled on.
 */
export type SavedEnvelope = Pick<TEditorEnvelope, "title" | "authOptions" | "status">;

export type SaveEnvelope = (request: TUpdateEnvelopeRequest) => Promise<SavedEnvelope>;

/**
 * A recipient as saved, with the `clientId` the save named it by when it was new.
 */
type SavedRecipient = TEditorEnvelope["recipients"][number] & {
  clientId?: string | null;
};

/**
 * How the editor loads and saves the envelope. The app supplies it, since packages cannot reach its data layer.
 * Each save throws when it fails.
 */
export type EnvelopeEditorTransport = {
  /**
   * Saves the envelope's details and meta.
   */
  saveEnvelope: SaveEnvelope;
  setRecipients: (request: TSetEnvelopeRecipientsRequest) => Promise<Array<SavedRecipient>>;
  setFields: (request: TSetEnvelopeFieldsRequest) => Promise<TEditorEnvelope["fields"]>;
  renameEnvelopeItem: (request: TRenameEnvelopeItemRequest) => Promise<void>;
  /**
   * The envelope as stored, read past any cache, or null when it can no longer be read.
   */
  loadEnvelope: (envelopeId: string) => Promise<TEditorEnvelope | null>;
};

type SetRecipientsPayload = Array<
  TSetEnvelopeRecipientsRequest["recipients"][number] & {
    /**
     * Stable client-side key for the signer row, echoed to the server as
     * `clientId` so newly created recipients can adopt their server-assigned id.
     */
    formId?: string;
  }
>;

type EnvelopeEditorProviderValue = {
  envelope: TEditorEnvelope;

  /**
   * Once a document is sent the editor only shows how it was set up.
   */
  isEditable: boolean;

  /**
   * Whether the instance is running in CSC (Cloud Signature Consortium) mode, which signs one after another
   * whatever is chosen here.
   */
  isCscMode: boolean;

  setLocalEnvelope: (localEnvelope: Partial<TEditorEnvelope>) => void;
  updateEnvelope: (envelopeUpdates: UpdateEnvelopePayload) => void;
  setRecipientsDebounced: (recipients: SetRecipientsPayload) => void;

  renamePdf: (title: string) => void;

  getRecipientColorKey: (recipientId: number) => TRecipientColor;

  editorFields: ReturnType<typeof useEditorFields>;
  editorRecipients: ReturnType<typeof useEditorRecipients>;

  /**
   * The canvas drops its selection while this is set, so nothing floating
   * over the page (the transformer, the action bar) sits under the
   * placement click.
   */
  isPlacingItem: boolean;
  setIsPlacingItem: (isPlacingItem: boolean) => void;

  isAutosaving: boolean;
  /**
   * Something was edited that the server hasn't confirmed: it's waiting, on its way or couldn't be saved.
   */
  hasUnsavedEdits: boolean;
  hasUnsavedRecipients: boolean;
  hasUnsavedSettings: boolean;
  /**
   * Why an edit isn't saved, until it is. The edit is kept and tried again.
   */
  autosaveFailure: AutosaveFailure | null;
  /**
   * Saves every edit now. Rejects when one of them couldn't be saved.
   */
  flushAutosave: () => Promise<TEditorEnvelope>;

  /**
   * Saves what the signers form holds, then reads it back, so signers added since have their real ids.
   * Whatever the form could not save, such as half an email address, is dropped. Rejects, leaving the
   * form as it is, when the save fails.
   */
  finishEditingRecipients: () => Promise<void>;

  /**
   * Saves every edit, then puts the stored envelope in the editor. Rejects, leaving the editor as it is,
   * when an edit couldn't be saved.
   */
  syncEnvelope: () => Promise<void>;
};

interface EnvelopeEditorProviderProps {
  children: React.ReactNode;
  initialEnvelope: TEditorEnvelope;

  transport: EnvelopeEditorTransport;
}

const EnvelopeEditorContext = createContext<EnvelopeEditorProviderValue | null>(null);

export const useCurrentEnvelopeEditor = () => {
  const context = useContext(EnvelopeEditorContext);

  if (!context) {
    throw new Error("useCurrentEnvelopeEditor must be used within a EnvelopeEditorProvider");
  }

  return context;
};

export const EnvelopeEditorProvider = ({
  children,
  initialEnvelope,
  transport,
}: EnvelopeEditorProviderProps) => {
  /**
   * The envelope is kept in a ref-backed external store instead of useState so
   * that async consumers (debounced autosave callbacks, flushAutosave)
   * can synchronously read the latest value via `getEnvelope`.
   *
   * React subscribes to the store through useSyncExternalStore, keeping renders in
   * sync without maintaining a separate copy of the state.
   */
  const envelopeStoreRef = useRef(initialEnvelope);
  const envelopeStoreSubscribersRef = useRef(new Set<() => void>());

  const subscribeToEnvelopeStore = (onStoreChange: () => void) => {
    envelopeStoreSubscribersRef.current.add(onStoreChange);

    return () => {
      envelopeStoreSubscribersRef.current.delete(onStoreChange);
    };
  };

  const getEnvelope = () => envelopeStoreRef.current;

  const setEnvelope = (action: React.SetStateAction<TEditorEnvelope>) => {
    const next = typeof action === "function" ? action(envelopeStoreRef.current) : action;

    envelopeStoreRef.current = next;

    for (const onStoreChange of envelopeStoreSubscribersRef.current) {
      onStoreChange();
    }
  };

  const envelope = useSyncExternalStore(subscribeToEnvelopeStore, getEnvelope, getEnvelope);

  const [isPlacingItem, setIsPlacingItem] = useState(false);

  /**
   * Server-assigned ids for signers created during this session, keyed by
   * their stable formId. The recipients form only learns real ids on a form
   * reset (when its dialog closes), so this map bridges the gap between autosaves.
   */
  const recipientIdByFormIdRef = useRef<Map<string, number>>(new Map());

  /**
   * Merges known server-assigned ids into the outgoing payload. Without
   * this, a newly created signer (id-less in the form until the next form
   * reset) would be deleted and recreated on every autosave — churning ids,
   * signing tokens and the audit log. The formId doubles as the `clientId`
   * echoed back by the server.
   */
  const withKnownRecipientIds = (localRecipients: SetRecipientsPayload) =>
    localRecipients.map((recipient) => ({
      ...recipient,
      id:
        recipient.id ??
        (recipient.formId ? recipientIdByFormIdRef.current.get(recipient.formId) : undefined),
      clientId: recipient.formId,
    }));

  /**
   * Records the ids of newly created recipients from the save response. A
   * ref — rather than writing ids back into the form — is deliberate: the
   * response can land mid interaction, and a form write here re-renders the
   * signer rows, which breaks an in-progress recipient drag.
   */
  const rememberCreatedRecipientIds = (recipients: Array<SavedRecipient>) => {
    for (const recipient of recipients) {
      if (recipient.clientId) {
        recipientIdByFormIdRef.current.set(recipient.clientId, recipient.id);
      }
    }
  };

  /**
   * Handles debouncing the fields updates to the server.
   *
   * Will set the local envelope fields after the update is complete.
   */
  const fieldsAutosave = useEnvelopeAutosave(
    async (localFields: Array<TLocalField>) => {
      const currentEnvelope = getEnvelope();

      // Each local field carries the id the editor made when it was placed, so a new field keeps it once saved.
      const fields = await transport.setFields({
        envelopeId: currentEnvelope.id,
        fields: localFields.map(({ formId: _formId, ...field }) => field),
      });

      setEnvelope((prev) => ({
        ...prev,
        fields,
      }));
    },
    { delay: 2000 },
  );

  const editorFields = useEditorFields({
    envelope,
    handleFieldsUpdate: (getFields) => fieldsAutosave.triggerSave(getFields),
  });

  const editorRecipients = useEditorRecipients({
    envelope,
  });

  /**
   * Handles debouncing the recipients updates to the server.
   *
   * Will set the local envelope recipients and fields after the update is complete.
   */
  const recipientsAutosave = useEnvelopeAutosave(async (localRecipients: SetRecipientsPayload) => {
    const currentEnvelope = getEnvelope();

    const recipients = await transport.setRecipients({
      envelopeId: currentEnvelope.id,
      recipients: withKnownRecipientIds(localRecipients),
    });

    rememberCreatedRecipientIds(recipients);

    setEnvelope((prev) => ({
      ...prev,
      recipients,
      fields: prev.fields.filter((field) =>
        recipients.some((recipient) => recipient.id === field.recipientId),
      ),
    }));

    // Not a reset to the saved fields: one just placed may still be waiting for its own save.
    // Someone who now only gets a copy has lost theirs too.
    editorFields.keepFieldsOfRecipients(
      recipients.filter(canRecipientHaveFields).map(({ id }) => id),
    );

    // Refused while the server still had other signers than the editor.
    fieldsAutosave.resend();
  });

  const setRecipientsDebounced = recipientsAutosave.triggerSave;

  /**
   * Handles debouncing the envelope updates to the server.
   *
   * Will set the local envelope after the update is complete.
   */
  const settingsAutosave = useEnvelopeAutosave(
    async ({ data, meta }: UpdateEnvelopePayload) => {
      const response = await transport.saveEnvelope({
        envelopeId: getEnvelope().id,
        data,
        meta,
      });

      setEnvelope((prev) => ({
        ...prev,
        ...data,
        // The server's response carries the saved auth options.
        ...response,
        documentMeta: {
          ...prev.documentMeta,
          ...meta,
        },
      }));
    },
    { merge: mergeEnvelopeUpdates },
  );

  // The payload is read when the save is sent, so it carries the latest edits. The response isn't
  // written back: it would undo edits made while it was in flight.
  const renameAutosave = useEnvelopeAutosave(
    async ({ id, title }: TEditorEnvelope["envelopeItems"][number]) => {
      await transport.renameEnvelopeItem({
        envelopeId: getEnvelope().id,
        envelopeItemId: id,
        title,
      });
    },
  );

  const renamePdf = (title: string) => {
    setEnvelope((prev) => ({
      ...prev,
      envelopeItems: prev.envelopeItems.map((item) => ({ ...item, title })),
    }));

    renameAutosave.triggerSave(() => getEnvelope().envelopeItems[0]);
  };

  /**
   * Updates the local envelope and debounces the update to the server.
   *
   * Use this when you want to update the local envelope immediately while debouncing
   * the actual update to the server.
   */
  const updateEnvelope = (envelopeUpdates: UpdateEnvelopePayload) => {
    setEnvelope((prev) => ({
      ...prev,
      ...envelopeUpdates.data,
      meta: {
        ...prev.documentMeta,
        ...envelopeUpdates.meta,
      },
    }));

    settingsAutosave.triggerSave(envelopeUpdates);
  };

  const getRecipientColorKey = (recipientId: number) =>
    getRecipientColor(envelope.recipients.findIndex((r) => r.id === recipientId));

  /**
   * Fetch and sync the envelope back into the editor.
   *
   * Overrides everything, so only once every edit is saved.
   */
  const syncEnvelope = async () => {
    await flushAutosave();

    const fetchedEnvelope = await transport.loadEnvelope(getEnvelope().id);

    // An edit made while it was read is newer than what came back.
    if (fetchedEnvelope && !autosaves.some(({ readHasUnsaved }) => readHasUnsaved())) {
      setEnvelope(fetchedEnvelope);

      editorRecipients.resetForm({
        recipients: fetchedEnvelope.recipients,
        documentMeta: fetchedEnvelope.documentMeta,
      });

      editorFields.resetForm(fetchedEnvelope.fields);
    }
  };

  const setLocalEnvelope = (localEnvelope: Partial<TEditorEnvelope>) => {
    setEnvelope((prev) => ({ ...prev, ...localEnvelope }));
  };

  const autosaves = [recipientsAutosave, fieldsAutosave, settingsAutosave, renameAutosave];
  const failures = autosaves.flatMap(({ failure }) => (failure ? [failure] : []));

  const finishEditingRecipients = async () => {
    const { recipients, documentMeta } = await flushAutosave();

    editorRecipients.resetForm({ recipients, documentMeta });
  };

  const flushAutosave = async (): Promise<TEditorEnvelope> => {
    // Signers first: a field is refused while its signer isn't stored, or no longer is.
    const [recipientsResult] = await Promise.allSettled([recipientsAutosave.flush()]);

    const results = await Promise.allSettled([
      fieldsAutosave.flush(),
      settingsAutosave.flush(),
      renameAutosave.flush(),
    ]);

    for (const result of [recipientsResult, ...results]) {
      if (result.status === "rejected") {
        throw result.reason;
      }
    }

    return getEnvelope();
  };

  return (
    <EnvelopeEditorContext.Provider
      value={{
        envelope,
        isEditable: isEnvelopeEditable(envelope),
        isCscMode: IS_INSTANCE_CSC_MODE(),
        setLocalEnvelope,
        getRecipientColorKey,
        updateEnvelope,
        setRecipientsDebounced,
        renamePdf,
        editorFields,
        editorRecipients,
        isPlacingItem,
        setIsPlacingItem,
        // A refusal needs the person, so it's said before one that may still pass.
        autosaveFailure: failures.find(({ isRefused }) => isRefused) ?? failures[0] ?? null,
        flushAutosave,
        isAutosaving: autosaves.some(({ isSaving }) => isSaving),
        hasUnsavedEdits: autosaves.some(({ hasUnsaved }) => hasUnsaved),
        hasUnsavedRecipients: recipientsAutosave.hasUnsaved,
        hasUnsavedSettings: settingsAutosave.hasUnsaved,
        syncEnvelope,
        finishEditingRecipients,
      }}
    >
      {children}
    </EnvelopeEditorContext.Provider>
  );
};

/** Each update holds only what it changes, so one that's still waiting is added to, not replaced. */
const mergeEnvelopeUpdates = (
  waiting: UpdateEnvelopePayload,
  next: UpdateEnvelopePayload,
): UpdateEnvelopePayload => ({
  data: waiting.data || next.data ? { ...waiting.data, ...next.data } : undefined,
  meta: waiting.meta || next.meta ? { ...waiting.meta, ...next.meta } : undefined,
});
