import { view } from 'react-fate';

import type { Envelope, EnvelopeContentsSave, EnvelopeRecipientsSave } from '../../server/fate/server';

// The editor reads whole records into its own store, so its selections are inline rather than masked views.

const recipientSelection = {
  id: true,
  envelopeId: true,
  email: true,
  name: true,
  role: true,
  token: true,
  readStatus: true,
  signingStatus: true,
  sendStatus: true,
  signingOrder: true,
  rejectionReason: true,
  authOptions: true,
  signedAt: true,
  expiresAt: true,
  expirationNotifiedAt: true,
  documentDeletedAt: true,
} as const;

const fieldSelection = {
  id: true,
  envelopeId: true,
  envelopeItemId: true,
  type: true,
  recipientId: true,
  page: true,
  positionX: true,
  positionY: true,
  width: true,
  height: true,
  customText: true,
  inserted: true,
  fieldMeta: true,
  groupId: true,
  externalId: true,
} as const;

const contentSelection = {
  id: true,
  envelopeId: true,
  envelopeItemId: true,
  contentMeta: true,
  dataContentId: true,
} as const;

const editorEnvelopeSelection = {
  id: true,
  envelopeId: true,
  teamId: true,
  teamUrl: true,
  teamOrganisationId: true,
  type: true,
  templateType: true,
  title: true,
  status: true,
  visibility: true,
  source: true,
  externalId: true,
  folderId: true,
  publicTitle: true,
  publicDescription: true,
  authOptions: true,
  documentMeta: true,
  userId: true,
  ownerName: true,
  ownerEmail: true,
  completedAt: true,
  deletedAt: true,
  recipients: {
    items: {
      node: recipientSelection,
    },
  },
  envelopeItems: {
    items: {
      node: {
        id: true,
        envelopeId: true,
        title: true,
        order: true,
        documentDataId: true,
      },
    },
  },
  fields: {
    items: {
      node: fieldSelection,
    },
  },
  contents: {
    items: {
      node: contentSelection,
    },
  },
  attachments: {
    items: {
      node: {
        id: true,
        type: true,
        label: true,
        data: true,
      },
    },
  },
} as const;

/**
 * Everything the editor reads of an envelope into its store.
 */
export const EditorEnvelopeView = view<Envelope>()(editorEnvelopeSelection);

/**
 * The envelope as the editor reads it in the team at `teamUrl`, or null when the viewer may not read it there.
 */
export const editorEnvelopeRequest = (teamUrl: string, envelopeId: string) =>
  ({
    envelope: {
      args: {
        teamUrl,
        id: envelopeId,
      },
      view: EditorEnvelopeView,
    },
  }) as const;

/**
 * What the document page's renderer reads: the editor's read and the signatures inserted so far.
 */
export const DocumentRendererView = view<Envelope>()({
  ...editorEnvelopeSelection,
  fieldSignatures: {
    items: {
      node: {
        id: true,
        signatureImageAsBase64: true,
        typedSignature: true,
      },
    },
  },
});

export const documentRendererRequest = (teamUrl: string, envelopeId: string) =>
  ({
    envelope: {
      args: {
        teamUrl,
        id: envelopeId,
      },
      view: DocumentRendererView,
    },
  }) as const;

export const RecipientsSaveView = view<EnvelopeRecipientsSave>()({
  id: true,
  assignedIds: true,
  recipients: {
    items: {
      node: recipientSelection,
    },
  },
});

export const FieldsSaveView = view<Envelope>()({
  id: true,
  fields: {
    items: {
      node: fieldSelection,
    },
  },
});

export const ContentsSaveView = view<EnvelopeContentsSave>()({
  id: true,
  assignedIds: true,
  contents: {
    items: {
      node: contentSelection,
    },
  },
});
