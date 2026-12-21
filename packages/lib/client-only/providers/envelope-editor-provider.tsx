import { EnvelopeType } from '@graffiti/db/enums';
import { IS_INSTANCE_CSC_MODE } from '@graffiti/lib/constants/app';
import { DEFAULT_EDITOR_CONFIG } from '@graffiti/lib/types/envelope-editor';
import type { EnvelopeEditorConfig, TEditorEnvelope } from '@graffiti/lib/types/envelope-editor';
import type { TSetEnvelopeContentsRequest } from '@graffiti/lib/types/envelope/set-envelope-contents';
import type { TSetEnvelopeFieldsRequest } from '@graffiti/lib/types/envelope/set-envelope-fields';
import type { TSetEnvelopeRecipientsRequest } from '@graffiti/lib/types/envelope/set-envelope-recipients';
import type { TUpdateEnvelopeRequest } from '@graffiti/lib/types/envelope/update-envelope';
import type { TUpdateEnvelopeItemsRequest } from '@graffiti/lib/types/envelope/update-envelope-items';
import type { TRecipientColor } from '@graffiti/ui/lib/recipient-colors';
import { getRecipientColor } from '@graffiti/ui/lib/recipient-colors';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import type React from 'react';
import { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { logger } from '../../utils/logger';
import { formatDocumentsPath, formatTemplatesPath } from '../../utils/teams';
import type { TLocalContent } from '../hooks/use-editor-contents';
import { useEditorContents } from '../hooks/use-editor-contents';
import type { TLocalField } from '../hooks/use-editor-fields';
import { useEditorFields } from '../hooks/use-editor-fields';
import { useEditorRecipients } from '../hooks/use-editor-recipients';
import { useEnvelopeAutosave } from '../hooks/use-envelope-autosave';

export type EnvelopeEditorStep = 'upload' | 'addFields' | 'preview';

export type EnvelopeEditorTab = 'fields' | 'contents';

type UpdateEnvelopePayload = Pick<TUpdateEnvelopeRequest, 'data' | 'meta'>;

/**
 * What a save answers with: the envelope's stored values, including the auth options the server settled on.
 */
export type SavedEnvelope = Pick<
  TEditorEnvelope,
  'title' | 'externalId' | 'visibility' | 'folderId' | 'authOptions' | 'status'
>;

export type SaveEnvelope = (request: TUpdateEnvelopeRequest) => Promise<SavedEnvelope>;

/**
 * A recipient as saved, with the `clientId` the save named it by when it was new.
 */
type SavedRecipient = TEditorEnvelope['recipients'][number] & {
  clientId?: string | null;
};

/**
 * A content as saved, with the `formId` the save named it by when it was new.
 */
type SavedContent = TEditorEnvelope['contents'][number] & {
  formId?: string;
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
  setFields: (request: TSetEnvelopeFieldsRequest) => Promise<TEditorEnvelope['fields']>;
  setContents: (request: TSetEnvelopeContentsRequest) => Promise<Array<SavedContent>>;
  updateEnvelopeItems: (request: TUpdateEnvelopeItemsRequest) => Promise<void>;
  /**
   * The envelope as stored, read past any cache, or null when it can no longer be read.
   */
  loadEnvelope: (envelopeId: string) => Promise<TEditorEnvelope | null>;
};

export type EnvelopeItemUpdate = {
  envelopeItemId: string;
  title?: string;
  order?: number;
};

type SetRecipientsPayload = Array<
  TSetEnvelopeRecipientsRequest['recipients'][number] & {
    /**
     * Stable client-side key for the signer row, echoed to the server as
     * `clientId` so newly created recipients can adopt their server-assigned id.
     */
    formId?: string;
  }
>;

type EnvelopeEditorProviderValue = {
  editorConfig: EnvelopeEditorConfig;

  envelope: TEditorEnvelope;

  isDocument: boolean;
  isTemplate: boolean;
  /**
   * Whether the instance is running in CSC (Cloud Signature Consortium) mode.
   * Components can branch on this for any additional CSC-only UI gating
   * beyond the overrides already baked into `editorConfig`.
   */
  isCscMode: boolean;

  setLocalEnvelope: (localEnvelope: Partial<TEditorEnvelope>) => void;
  updateEnvelope: (envelopeUpdates: UpdateEnvelopePayload) => void;
  updateEnvelopeAsync: (envelopeUpdates: UpdateEnvelopePayload) => Promise<void>;
  setRecipientsDebounced: (recipients: SetRecipientsPayload) => void;
  setRecipientsAsync: (recipients: SetRecipientsPayload) => Promise<void>;

  /**
   * Every item edit must go through here so they share one save queue.
   */
  updateEnvelopeItems: (updates: Array<EnvelopeItemUpdate>) => void;
  updateEnvelopeItemsAsync: (updates: Array<EnvelopeItemUpdate>) => Promise<void>;

  getRecipientColorKey: (recipientId: number) => TRecipientColor;

  editorFields: ReturnType<typeof useEditorFields>;
  editorContents: ReturnType<typeof useEditorContents>;
  editorRecipients: ReturnType<typeof useEditorRecipients>;

  selectedEditorTab: EnvelopeEditorTab;
  setSelectedEditorTab: (tab: EnvelopeEditorTab) => void;

  /**
   * The canvas drops its selection while this is set, so nothing floating
   * over the page (the transformer, the action bar) sits under the
   * placement click.
   */
  isPlacingItem: boolean;
  setIsPlacingItem: (isPlacingItem: boolean) => void;

  isAutosaving: boolean;
  flushAutosave: () => Promise<TEditorEnvelope>;
  autosaveError: boolean;
  resetForms: () => void;

  relativePath: {
    basePath: string;
    envelopePath: string;
    editorPath: string;
    documentRootPath: string;
    templateRootPath: string;
  };

  navigateToStep: (step: EnvelopeEditorStep) => void;
  syncEnvelope: () => Promise<void>;

  registerPendingMutation: (promise: Promise<unknown>) => void;
};

interface EnvelopeEditorProviderProps {
  children: React.ReactNode;
  editorConfig?: EnvelopeEditorConfig;
  initialEnvelope: TEditorEnvelope;

  transport: EnvelopeEditorTransport;

  /**
   * Puts the step in the page's `step` query parameter, which the editor reads back. `null` for
   * the first step, which leaves the parameter out.
   */
  onStepChange: (step: EnvelopeEditorStep | null) => void;
}

const EnvelopeEditorContext = createContext<EnvelopeEditorProviderValue | null>(null);

export const useCurrentEnvelopeEditor = () => {
  const context = useContext(EnvelopeEditorContext);

  if (!context) {
    throw new Error('useCurrentEnvelopeEditor must be used within a EnvelopeEditorProvider');
  }

  return context;
};

export const EnvelopeEditorProvider = ({
  children,
  editorConfig: providedEditorConfig = DEFAULT_EDITOR_CONFIG,
  initialEnvelope,
  transport,
  onStepChange,
}: EnvelopeEditorProviderProps) => {
  const { toast } = useToast();
  /**
   * The envelope is kept in a ref-backed external store instead of useState so
   * that async consumers (debounced autosave callbacks, flushAutosave, resetForms)
   * can synchronously read the latest value via `getEnvelope`.
   *
   * React subscribes to the store through useSyncExternalStore, keeping renders in
   * sync without maintaining a separate copy of the state.
   */
  const envelopeStoreRef = useRef(initialEnvelope);
  const envelopeStoreSubscribersRef = useRef(new Set<() => void>());

  const subscribeToEnvelopeStore = useCallback((onStoreChange: () => void) => {
    envelopeStoreSubscribersRef.current.add(onStoreChange);

    return () => {
      envelopeStoreSubscribersRef.current.delete(onStoreChange);
    };
  }, []);

  const getEnvelope = useCallback(() => envelopeStoreRef.current, []);

  const setEnvelope = useCallback((action: React.SetStateAction<TEditorEnvelope>) => {
    const next = typeof action === 'function' ? action(envelopeStoreRef.current) : action;

    envelopeStoreRef.current = next;

    for (const onStoreChange of envelopeStoreSubscribersRef.current) {
      onStoreChange();
    }
  }, []);

  const envelope = useSyncExternalStore(subscribeToEnvelopeStore, getEnvelope, getEnvelope);

  const [autosaveError, setAutosaveError] = useState<boolean>(false);

  const [isPlacingItem, setIsPlacingItem] = useState(false);

  const isCscMode = IS_INSTANCE_CSC_MODE();

  /**
   * CSC-mode overrides applied on top of any caller-supplied editor config.
   * TSP envelopes are forced SEQUENTIAL at send-time and the sign path has no
   * nextSigner dictation; the assistant role's pre-fill semantics don't map
   * onto each recipient signing their own complete PDF state. Hide all three
   * up-front so authors don't pick options that would get silently coerced.
   */
  const editorConfig = useMemo<EnvelopeEditorConfig>(() => {
    if (!isCscMode || !providedEditorConfig.recipients) {
      return providedEditorConfig;
    }

    return {
      ...providedEditorConfig,
      recipients: {
        ...providedEditorConfig.recipients,
        allowConfigureSigningOrder: false,
        allowConfigureDictateNextSigner: false,
        allowAssistantRole: false,
      },
    };
  }, [isCscMode, providedEditorConfig]);

  const [selectedEditorTab, setSelectedEditorTab] = useState<EnvelopeEditorTab>('fields');

  const pendingMutationsRef = useRef<Set<Promise<unknown>>>(new Set());

  /**
   * Server-assigned ids for signers created during this session, keyed by
   * their stable formId. The recipients form only learns real ids on a form
   * reset (step navigation), so this map bridges the gap between autosaves.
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
      id: recipient.id ?? (recipient.formId ? recipientIdByFormIdRef.current.get(recipient.formId) : undefined),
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

  const registerPendingMutation = useCallback((promise: Promise<unknown>) => {
    pendingMutationsRef.current.add(promise);

    void promise.finally(() => {
      pendingMutationsRef.current.delete(promise);
    });
  }, []);

  const editorFields = useEditorFields({
    envelope,
    handleFieldsUpdate: (getFields) => setFieldsDebounced(getFields),
  });

  const editorContents = useEditorContents({
    envelope,
    handleContentsUpdate: (getContents) => setContentsDebounced(getContents),
  });

  const editorRecipients = useEditorRecipients({
    envelope,
  });

  /**
   * Handles debouncing the recipients updates to the server.
   *
   * Will set the local envelope recipients and fields after the update is complete.
   */
  const {
    triggerSave: setRecipientsDebounced,
    flush: flushSetRecipients,
    isPending: isRecipientsMutationPending,
  } = useEnvelopeAutosave(async (localRecipients: SetRecipientsPayload) => {
    try {
      const currentEnvelope = getEnvelope();

      const recipients = await transport.setRecipients({
        envelopeId: currentEnvelope.id,
        envelopeType: currentEnvelope.type,
        recipients: withKnownRecipientIds(localRecipients),
      });

      rememberCreatedRecipientIds(recipients);

      setEnvelope((prev) => ({
        ...prev,
        recipients,
        fields: prev.fields.filter((field) => recipients.some((recipient) => recipient.id === field.recipientId)),
      }));

      // Reset the local fields to ensure deleted recipient fields are removed.
      editorFields.resetForm(getEnvelope().fields);

      setAutosaveError(false);
    } catch (error) {
      logger.error(error);

      setAutosaveError(true);

      toast({
        title: 'Save failed',
        description:
          'We encountered an error while attempting to save your changes. Your changes cannot be saved at this time.',
        variant: 'destructive',
        duration: 7500,
      });
    }
  }, 1000);

  const setRecipientsAsync = async (localRecipients: SetRecipientsPayload) => {
    setRecipientsDebounced(localRecipients);
    await flushSetRecipients();
  };

  /**
   * Handles debouncing the fields updates to the server.
   *
   * Will set the local envelope fields after the update is complete.
   */
  const {
    triggerSave: setFieldsDebounced,
    flush: flushSetFields,
    isPending: isFieldsMutationPending,
  } = useEnvelopeAutosave(async (localFields: Array<TLocalField>) => {
    try {
      const currentEnvelope = getEnvelope();

      // Each local field carries the id the editor made when it was placed, so a new field keeps it once saved.
      const fields = await transport.setFields({
        envelopeId: currentEnvelope.id,
        envelopeType: currentEnvelope.type,
        fields: localFields.map(({ formId: _formId, ...field }) => field),
      });

      setEnvelope((prev) => ({
        ...prev,
        fields,
      }));

      setAutosaveError(false);
    } catch (error) {
      logger.error(error);

      setAutosaveError(true);

      toast({
        title: 'Save failed',
        description:
          'We encountered an error while attempting to save your changes. Your changes cannot be saved at this time.',
        variant: 'destructive',
        duration: 7500,
      });
    }
  }, 2000);

  const {
    triggerSave: setContentsDebounced,
    flush: flushSetContents,
    isPending: isContentsMutationPending,
  } = useEnvelopeAutosave(async (localContents: Array<TLocalContent>) => {
    try {
      const currentEnvelope = getEnvelope();

      const contents = await transport.setContents({
        envelopeId: currentEnvelope.id,
        contents: localContents.map((content) => ({
          id: content.id,
          formId: content.formId,
          envelopeItemId: content.envelopeItemId,
          contentMeta: content.contentMeta,
          dataContentId: content.dataContentId,
        })),
      });

      setEnvelope((prev) => ({
        ...prev,
        contents,
      }));

      setAutosaveError(false);

      contents.forEach((content) => {
        const localContent = localContents.find((localContent) => localContent.formId === content.formId);

        if (!localContent) {
          return;
        }

        editorContents.setContentPersistedIds(
          localContent.formId,
          { id: content.id, dataContentId: content.dataContentId },
          localContent.dataContentId,
        );
      });
    } catch (error) {
      logger.error(error);

      setAutosaveError(true);

      toast({
        title: 'Save failed',
        description:
          'We encountered an error while attempting to save your changes. Your changes cannot be saved at this time.',
        variant: 'destructive',
        duration: 7500,
      });
    }
  }, 2000);

  /**
   * Handles debouncing the envelope updates to the server.
   *
   * Will set the local envelope after the update is complete.
   */
  const {
    triggerSave: updateEnvelopeDebounced,
    flush: flushUpdateEnvelope,
    isPending: isEnvelopeMutationPending,
  } = useEnvelopeAutosave(async ({ data, meta }: UpdateEnvelopePayload) => {
    try {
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
          emailSettings: meta?.emailSettings || null,
        },
      }));

      setAutosaveError(false);
    } catch (error) {
      logger.error(error);

      setAutosaveError(true);

      toast({
        title: 'Save failed',
        description:
          'We encountered an error while attempting to save your changes. Your changes cannot be saved at this time.',
        variant: 'destructive',
        duration: 7500,
      });
    }
  }, 1000);

  // The payload is read when the save is sent, so it carries the latest edits. The response isn't
  // written back: it would undo edits made while it was in flight.
  const {
    triggerSave: updateEnvelopeItemsDebounced,
    flush: flushUpdateEnvelopeItems,
    isPending: isEnvelopeItemsMutationPending,
  } = useEnvelopeAutosave(async (envelopeItems: TEditorEnvelope['envelopeItems']) => {
    if (envelopeItems.length === 0) {
      return;
    }

    try {
      await transport.updateEnvelopeItems({
        envelopeId: getEnvelope().id,
        data: envelopeItems.map((item) => ({
          envelopeItemId: item.id,
          order: item.order,
          title: item.title,
        })),
      });

      setAutosaveError(false);
    } catch (error) {
      logger.error(error);

      setAutosaveError(true);

      toast({
        title: 'Save failed',
        description:
          'We encountered an error while attempting to save your changes. Your changes cannot be saved at this time.',
        variant: 'destructive',
        duration: 7500,
      });
    }
  }, 1000);

  const updateEnvelopeItems = (updates: Array<EnvelopeItemUpdate>) => {
    setEnvelope((prev) => ({
      ...prev,
      envelopeItems: prev.envelopeItems.map((item) => {
        const update = updates.find(({ envelopeItemId }) => envelopeItemId === item.id);

        if (!update) {
          return item;
        }

        return {
          ...item,
          title: update.title ?? item.title,
          order: update.order ?? item.order,
        };
      }),
    }));

    updateEnvelopeItemsDebounced(() => getEnvelope().envelopeItems);
  };

  const updateEnvelopeItemsAsync = async (updates: Array<EnvelopeItemUpdate>) => {
    updateEnvelopeItems(updates);
    await flushUpdateEnvelopeItems();
  };

  const updateEnvelopeAsync = async (envelopeUpdates: UpdateEnvelopePayload) => {
    updateEnvelopeDebounced(envelopeUpdates);
    await flushUpdateEnvelope();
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

    updateEnvelopeDebounced(envelopeUpdates);
  };

  const getRecipientColorKey = useCallback(
    (recipientId: number) => getRecipientColor(envelope.recipients.findIndex((r) => r.id === recipientId)),
    [envelope.recipients],
  );

  /**
   * Fetch and sync the envelope back into the editor.
   *
   * Overrides everything.
   */
  const syncEnvelope = async () => {
    await flushAutosave();

    const fetchedEnvelope = await transport.loadEnvelope(getEnvelope().id);

    if (fetchedEnvelope) {
      setEnvelope(fetchedEnvelope);

      editorRecipients.resetForm({
        recipients: fetchedEnvelope.recipients,
        documentMeta: fetchedEnvelope.documentMeta,
      });

      editorFields.resetForm(fetchedEnvelope.fields);
      editorContents.resetForm(fetchedEnvelope.contents);
    }
  };

  const setLocalEnvelope = (localEnvelope: Partial<TEditorEnvelope>) => {
    setEnvelope((prev) => ({ ...prev, ...localEnvelope }));
  };

  const isAutosaving = useMemo(() => {
    return (
      isFieldsMutationPending ||
      isContentsMutationPending ||
      isRecipientsMutationPending ||
      isEnvelopeMutationPending ||
      isEnvelopeItemsMutationPending
    );
  }, [
    isFieldsMutationPending,
    isContentsMutationPending,
    isRecipientsMutationPending,
    isEnvelopeMutationPending,
    isEnvelopeItemsMutationPending,
  ]);

  const relativePath = useMemo(() => {
    const documentRootPath = formatDocumentsPath(envelope.team.url);
    const templateRootPath = formatTemplatesPath(envelope.team.url);

    const basePath = envelope.type === EnvelopeType.DOCUMENT ? documentRootPath : templateRootPath;
    const envelopePath = `${basePath}/${envelope.id}`;
    const editorPath = `${basePath}/${envelope.id}/edit`;

    return {
      basePath,
      envelopePath,
      editorPath,
      documentRootPath,
      templateRootPath,
    };
  }, [envelope.type, envelope.id]);

  const navigateToStep = (step: EnvelopeEditorStep) => {
    onStepChange(step === 'upload' ? null : step);
  };

  const resetForms = () => {
    const currentEnvelope = getEnvelope();

    editorRecipients.resetForm({
      recipients: currentEnvelope.recipients,
      documentMeta: currentEnvelope.documentMeta,
    });

    editorFields.resetForm(currentEnvelope.fields);
    editorContents.resetForm(currentEnvelope.contents);
  };

  const flushAutosave = async (): Promise<TEditorEnvelope> => {
    await Promise.all([
      flushSetFields(),
      flushSetContents(),
      flushSetRecipients(),
      flushUpdateEnvelope(),
      flushUpdateEnvelopeItems(),
    ]);

    // Await all registered pending mutations (e.g., in-flight creates/deletes).
    // Use allSettled so a single failed mutation doesn't prevent awaiting the rest.
    if (pendingMutationsRef.current.size > 0) {
      await Promise.allSettled(Array.from(pendingMutationsRef.current));
    }

    return getEnvelope();
  };

  return (
    <EnvelopeEditorContext.Provider
      value={{
        editorConfig,
        envelope,
        isDocument: envelope.type === EnvelopeType.DOCUMENT,
        isTemplate: envelope.type === EnvelopeType.TEMPLATE,
        isCscMode,
        setLocalEnvelope,
        getRecipientColorKey,
        updateEnvelope,
        updateEnvelopeAsync,
        setRecipientsDebounced,
        setRecipientsAsync,
        updateEnvelopeItems,
        updateEnvelopeItemsAsync,
        editorFields,
        editorContents,
        editorRecipients,
        selectedEditorTab,
        setSelectedEditorTab,
        isPlacingItem,
        setIsPlacingItem,
        autosaveError,
        flushAutosave,
        isAutosaving,
        relativePath,
        syncEnvelope,
        navigateToStep,
        resetForms,
        registerPendingMutation,
      }}
    >
      {children}
    </EnvelopeEditorContext.Provider>
  );
};
