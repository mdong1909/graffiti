import { DocumentStatus } from '@graffiti/db/enums';
import { EnvelopeRenderProvider } from '@graffiti/lib/client-only/providers/envelope-render-provider';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { PDF_VIEWER_ERROR_MESSAGES } from '@graffiti/lib/constants/pdf-viewer-i18n';
import type { TEditorEnvelope } from '@graffiti/lib/types/envelope-editor';
import { nodes, toEditorEnvelope } from '@graffiti/lib/utils/editor-envelope-record';
import { formatDocumentsPath } from '@graffiti/lib/utils/teams';
import { cn } from '@graffiti/ui/lib/utils';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Card, CardContent } from '@graffiti/ui/primitives/card';
import { Link } from '@void/react';
import { ChevronLeft, Users2 } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useListView, useRefetch, useView, useViews } from 'react-fate';
import { match } from 'ts-pattern';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';

import { DocumentRendererView, documentRendererRequest } from '~/client/envelope/editor-views';
import { EnvelopeScreenRefreshProvider } from '~/client/envelope/envelope-screen-refresh';
import { toDocumentPageEnvelope } from '~/client/envelope/records';
import {
  DocumentPageEnvelopeView,
  EnvelopeItemListView,
  EnvelopeItemView,
  envelopeRequest,
  RecipientListView,
  RecipientView,
} from '~/client/envelope/views';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { toHref } from '~/client/href';

import { DocumentPageViewButton } from '../../../../../../src/components/general/document/document-page-view-button';
import { DocumentPageViewDropdown } from '../../../../../../src/components/general/document/document-page-view-dropdown';
import { DocumentPageViewInformation } from '../../../../../../src/components/general/document/document-page-view-information';
import { DocumentPageViewRecentActivity } from '../../../../../../src/components/general/document/document-page-view-recent-activity';
import { DocumentPageViewRecipients } from '../../../../../../src/components/general/document/document-page-view-recipients';
import { DocumentRecipientLinkCopyDialog } from '../../../../../../src/components/general/document/document-recipient-link-copy-dialog';
import {
  DocumentStatus as DocumentStatusComponent,
  FRIENDLY_STATUS_MAP,
} from '../../../../../../src/components/general/document/document-status';
import { EnvelopeRendererFileSelector } from '../../../../../../src/components/general/envelope-editor/envelope-file-selector';
import { EnvelopeGenericPageRenderer } from '../../../../../../src/components/general/envelope-editor/envelope-generic-page-renderer';
import { GenericErrorLayout } from '../../../../../../src/components/general/generic-error-layout';
import { EnvelopePdfViewer } from '../../../../../../src/components/general/pdf-viewer/envelope-pdf-viewer';
import { StackAvatarsWithTooltip } from '../../../../../../src/components/general/stack-avatars-with-tooltip';
import { useCurrentTeam } from '../../../../../../src/providers/team';

import type { Props } from './index.server';

export default function DocumentPage({ teamUrl, envelopeId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={`${teamUrl}:${envelopeId}`} missing={<DocumentNotFound teamUrl={teamUrl} />}>
      {(mode) => <DocumentPageContent teamUrl={teamUrl} envelopeId={envelopeId} mode={mode} />}
    </AppFatePage>
  );
}

const DocumentPageContent = ({
  teamUrl,
  envelopeId,
  mode,
}: {
  teamUrl: string;
  envelopeId: string;
  mode: FatePageMode;
}) => {
  const { user } = useSession();

  const team = useCurrentTeam();

  const request = envelopeRequest(teamUrl, envelopeId);

  const { envelope: envelopeRef } = usePageRequest(request, { mode });
  const refetchEnvelope = useRefetch(request);
  const refetchRenderer = useRefetch(documentRendererRequest(teamUrl, envelopeId));

  const refetch = useCallback(
    async () => await Promise.all([refetchEnvelope(), refetchRenderer()]),
    [refetchEnvelope, refetchRenderer],
  );

  const envelopeRecord = useView(DocumentPageEnvelopeView, envelopeRef);
  const [recipientItems = []] = useListView(RecipientListView, envelopeRecord?.recipients);
  const recipients = useViews(
    RecipientView,
    recipientItems.map(({ node }) => node),
  );
  const [envelopeItemItems = []] = useListView(EnvelopeItemListView, envelopeRecord?.envelopeItems);
  const envelopeItems = useViews(
    EnvelopeItemView,
    envelopeItemItems.map(({ node }) => node),
  );

  const envelope = useMemo(
    () => (envelopeRecord ? toDocumentPageEnvelope(envelopeRecord, recipients, [...envelopeItems]) : null),
    [envelopeRecord, recipients, envelopeItems],
  );

  if (!envelope) {
    return <DocumentNotFound teamUrl={team.url} />;
  }

  const documentRootPath = formatDocumentsPath(team.url);

  const isMultiEnvelopeItem = envelope.envelopeItems.length > 1;

  return (
    <EnvelopeScreenRefreshProvider refresh={refetch}>
      <div className="mx-auto -mt-4 w-full max-w-screen-xl px-4 md:px-8">
        {envelope.status === DocumentStatus.PENDING && (
          <DocumentRecipientLinkCopyDialog recipients={envelope.recipients} />
        )}

        <Link href={toHref(documentRootPath)} className="flex items-center text-documenso-700 hover:opacity-80">
          <ChevronLeft className="mr-2 inline-block h-5 w-5" />
          Documents
        </Link>

        <div className="flex flex-row justify-between gap-4">
          <div className="min-w-0">
            <h1 className="mt-4 block font-semibold text-2xl md:text-3xl" title={envelope.title}>
              {envelope.title}
            </h1>

            <div className="mt-2.5 flex items-center gap-x-6">
              <DocumentStatusComponent inheritColor status={envelope.status} className="text-muted-foreground" />

              {envelope.recipients.length > 0 && (
                <div className="flex items-center text-muted-foreground">
                  <Users2 className="mr-2 h-5 w-5" />

                  <StackAvatarsWithTooltip
                    recipients={envelope.recipients}
                    documentStatus={envelope.status}
                    position="bottom"
                  >
                    <span>
                      {envelope.recipients.length === 1
                        ? `${envelope.recipients.length} Recipient`
                        : `${envelope.recipients.length} Recipients`}
                    </span>
                  </StackAvatarsWithTooltip>
                </div>
              )}

              {envelope.deletedAt && <Badge variant="destructive">Document deleted</Badge>}
            </div>
          </div>
        </div>

        <div className="mt-6 grid w-full grid-cols-12 gap-8">
          <div className="relative col-span-12 lg:col-span-6 xl:col-span-7">
            <DocumentPageRenderer teamUrl={teamUrl} envelopeId={envelopeId} isMultiEnvelopeItem={isMultiEnvelopeItem} />
          </div>

          <div className={cn('col-span-12 lg:col-span-6 xl:col-span-5', isMultiEnvelopeItem && 'mt-20')}>
            <div className="space-y-6">
              <section className="flex flex-col rounded-xl border border-border bg-widget pt-6 pb-4">
                <div className="flex flex-row items-center justify-between px-4">
                  <h3 className="font-semibold text-2xl text-foreground">
                    {FRIENDLY_STATUS_MAP[envelope.status].labelExtended}
                  </h3>

                  <DocumentPageViewDropdown envelope={envelope} />
                </div>

                <p className="mt-2 px-4 text-muted-foreground text-sm">
                  {match(envelope.status)
                    .with(DocumentStatus.COMPLETED, () => <>This document has been signed by all recipients</>)
                    .with(DocumentStatus.REJECTED, () => <>This document has been rejected by a recipient</>)
                    .with(DocumentStatus.CANCELLED, () => <>This document has been cancelled</>)
                    .with(DocumentStatus.DRAFT, () => <>This document is currently a draft and has not been sent</>)
                    .with(DocumentStatus.PENDING, () => {
                      const pendingRecipients = envelope.recipients.filter(
                        (recipient) => recipient.signingStatus === 'NOT_SIGNED',
                      );

                      return pendingRecipients.length === 1
                        ? 'Waiting on 1 recipient'
                        : `Waiting on ${pendingRecipients.length} recipients`;
                    })
                    .exhaustive()}
                </p>

                <div className="mt-4 border-t px-4 pt-4">
                  <DocumentPageViewButton envelope={envelope} />
                </div>
              </section>

              {/* Document information section. */}
              <DocumentPageViewInformation envelope={envelope} userId={user.id} />

              {/* Recipients section. */}
              <DocumentPageViewRecipients envelope={envelope} documentRootPath={documentRootPath} />

              {/* Recent activity section. */}
              <DocumentPageViewRecentActivity envelopeId={envelope.id} userId={user.id} />
            </div>
          </div>
        </div>
      </div>
    </EnvelopeScreenRefreshProvider>
  );
};

/**
 * The document's pages with its fields, read with the editor's read. The signatures inserted so far are drawn while
 * the document is pending, as before.
 */
const DocumentPageRenderer = ({
  teamUrl,
  envelopeId,
  isMultiEnvelopeItem,
}: {
  teamUrl: string;
  envelopeId: string;
  isMultiEnvelopeItem: boolean;
}) => {
  const { envelope: envelopeRef } = usePageRequest(documentRendererRequest(teamUrl, envelopeId));
  const record = useView(DocumentRendererView, envelopeRef);

  const rendered = useMemo(() => {
    if (!record) {
      return null;
    }

    const envelope = toEditorEnvelope(record);

    return {
      envelope,
      signatures:
        envelope.status === DocumentStatus.PENDING
          ? nodes(record.fieldSignatures).map((signature) => ({
              fieldId: signature.id,
              signatureImageAsBase64: signature.signatureImageAsBase64,
              typedSignature: signature.typedSignature,
            }))
          : undefined,
    };
  }, [record]);

  if (!rendered) {
    return null;
  }

  return (
    <DocumentPageRendererContent
      envelope={rendered.envelope}
      signatures={rendered.signatures}
      isMultiEnvelopeItem={isMultiEnvelopeItem}
    />
  );
};

const DocumentPageRendererContent = ({
  envelope,
  signatures,
  isMultiEnvelopeItem,
}: {
  envelope: TEditorEnvelope;
  signatures: Parameters<typeof EnvelopeRenderProvider>[0]['signatures'];
  isMultiEnvelopeItem: boolean;
}) => (
  <EnvelopeRenderProvider
    version="current"
    envelope={envelope}
    envelopeItems={envelope.envelopeItems}
    token={undefined}
    fields={envelope.fields}
    contents={envelope.contents}
    signatures={signatures}
    recipients={envelope.recipients}
    overrideSettings={{
      showRecipientSigningStatus: true,
      showRecipientTooltip: true,
    }}
  >
    {isMultiEnvelopeItem && <EnvelopeRendererFileSelector fields={envelope.fields} className="mb-4 p-0" />}

    <Card className="rounded-xl before:rounded-xl" gradient>
      <CardContent className="p-2">
        <EnvelopePdfViewer
          customPageRenderer={EnvelopeGenericPageRenderer}
          scrollParentRef="window"
          errorMessage={PDF_VIEWER_ERROR_MESSAGES.preview}
        />
      </CardContent>
    </Card>
  </EnvelopeRenderProvider>
);

const DocumentNotFound = ({ teamUrl }: { teamUrl: string }) => (
  <GenericErrorLayout
    errorCode={404}
    errorCodeMap={{
      404: {
        heading: 'Not found',
        subHeading: '404 Not found',
        message: 'The document you are looking for may have been removed, renamed or may have never existed.',
      },
    }}
    primaryButton={
      <Button asChild>
        <Link href={`/t/${teamUrl}/documents`}>Go back</Link>
      </Button>
    }
  />
);
