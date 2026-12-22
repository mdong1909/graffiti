import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import { nodes, toEditorEnvelope } from "@graffiti/shared/utils/editor-envelope-record.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { Card, CardContent } from "@graffiti/ui/primitives/card";
import { EntityPage } from "@graffiti/ui/primitives/entity-page";
import { Mark } from "@graffiti/ui/primitives/mark";
import { Section } from "@graffiti/ui/primitives/section";
import { EnvelopeRenderProvider } from "@graffiti/ui/providers/envelope-render-provider";
import { useSession } from "@graffiti/ui/providers/session";
import { Anchor } from "@mantine/core";
import { CaretLeftIcon, FileTextIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useCallback, useMemo } from "react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { match } from "ts-pattern";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { toHref } from "~/client/url/href";
import { EnvelopeScreenRefreshProvider } from "~/tools/esignature/documents/envelope-screen-refresh";
import { toDocumentPageEnvelope } from "~/tools/esignature/documents/records";
import type { TDocumentPageEnvelope } from "~/tools/esignature/documents/records";
import {
  DocumentPageEnvelopeView,
  EnvelopeItemListView,
  EnvelopeItemView,
  envelopeRequest,
  RecipientListView,
  RecipientView,
} from "~/tools/esignature/documents/views";
import { DocumentRendererView, documentRendererRequest } from "~/tools/esignature/editor/views";

import { GenericErrorLayout } from "../../../../../../src/client/layouts/generic-error-layout";
import { useCurrentTeam } from "../../../../../../src/client/team/team-provider";
import { DocumentPageViewButton } from "../../../../../../src/tools/esignature/documents/document-page-view-button";
import { DocumentPageViewDropdown } from "../../../../../../src/tools/esignature/documents/document-page-view-dropdown";
import { useDocumentPageViewFacts } from "../../../../../../src/tools/esignature/documents/document-page-view-information";
import { DocumentPageViewRecentActivity } from "../../../../../../src/tools/esignature/documents/document-page-view-recent-activity";
import { DocumentPageViewRecipients } from "../../../../../../src/tools/esignature/documents/document-page-view-recipients";
import { DocumentRecipientLinkCopyDialog } from "../../../../../../src/tools/esignature/documents/document-recipient-link-copy-dialog";
import {
  DOCUMENT_STATUS_MARK_COLORS,
  DocumentStatusBadge,
} from "../../../../../../src/tools/esignature/documents/document-status";
import { EnvelopeRendererFileSelector } from "../../../../../../src/tools/esignature/viewer/envelope-file-selector";
import { EnvelopeGenericPageRenderer } from "../../../../../../src/tools/esignature/viewer/envelope-generic-page-renderer";
import { EnvelopePdfViewer } from "../../../../../../src/tools/esignature/viewer/envelope-pdf-viewer";
import type { Props } from "./index.server";

import classes from "~/tools/esignature/documents/team-documents.module.css";

export default function DocumentPage({ teamUrl, envelopeId, ...page }: Props) {
  return (
    <AppFatePage
      {...page}
      record={`${teamUrl}:${envelopeId}`}
      missing={<DocumentNotFound teamUrl={teamUrl} />}
    >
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
    () =>
      envelopeRecord
        ? toDocumentPageEnvelope(envelopeRecord, recipients, [...envelopeItems])
        : null,
    [envelopeRecord, recipients, envelopeItems],
  );

  if (!envelope) {
    return <DocumentNotFound teamUrl={team.url} />;
  }

  return (
    <EnvelopeScreenRefreshProvider refresh={refetch}>
      <DocumentPageView
        envelope={envelope}
        teamUrl={teamUrl}
        envelopeId={envelopeId}
        userId={user.id}
      />
    </EnvelopeScreenRefreshProvider>
  );
};

const DocumentPageView = ({
  envelope,
  teamUrl,
  envelopeId,
  userId,
}: {
  envelope: TDocumentPageEnvelope;
  teamUrl: string;
  envelopeId: string;
  userId: number;
}) => {
  const team = useCurrentTeam();
  const facts = useDocumentPageViewFacts(envelope, userId);

  const documentRootPath = formatDocumentsPath(team.url);

  const isMultiEnvelopeItem = envelope.envelopeItems.length > 1;

  return (
    <div className={cn(classes.page, classes.detailPage)}>
      {envelope.status === DocumentStatus.PENDING &&
        hasPermission(team.currentTeamRole, "esignature.send") && (
          <DocumentRecipientLinkCopyDialog recipients={envelope.recipients} />
        )}

      <Anchor
        c="accent"
        className={classes.backLink}
        renderRoot={(props) => <Link href={toHref(documentRootPath)} {...props} />}
      >
        <CaretLeftIcon size={24} className={classes.backIcon} />
        Documents
      </Anchor>

      <EntityPage
        className={classes.entityPage}
        mark={
          <Mark
            size="lg"
            color={DOCUMENT_STATUS_MARK_COLORS[envelope.status]}
            icon={FileTextIcon}
          />
        }
        title={envelope.title}
        badge={
          <>
            <DocumentStatusBadge status={envelope.status} />

            {envelope.deletedAt && <Badge variant="destructive">Document deleted</Badge>}
          </>
        }
        about={match(envelope.status)
          .with(DocumentStatus.COMPLETED, () => "This document has been signed by all recipients")
          .with(DocumentStatus.REJECTED, () => "This document has been rejected by a recipient")
          .with(DocumentStatus.CANCELLED, () => "This document has been cancelled")
          .with(
            DocumentStatus.DRAFT,
            () => "This document is currently a draft and has not been sent",
          )
          .with(DocumentStatus.PENDING, () => {
            const pendingRecipients = envelope.recipients.filter(
              (recipient) => recipient.signingStatus === "NOT_SIGNED",
            );

            return pendingRecipients.length === 1
              ? "Waiting on 1 recipient"
              : `Waiting on ${pendingRecipients.length} recipients`;
          })
          .exhaustive()}
        facts={facts}
        actions={
          <>
            <DocumentPageViewButton envelope={envelope} />
            <DocumentPageViewDropdown envelope={envelope} />
          </>
        }
      >
        <Section>
          <DocumentPageRenderer
            teamUrl={teamUrl}
            envelopeId={envelopeId}
            isMultiEnvelopeItem={isMultiEnvelopeItem}
          />
        </Section>

        <DocumentPageViewRecipients envelope={envelope} documentRootPath={documentRootPath} />

        <DocumentPageViewRecentActivity envelopeId={envelope.id} userId={userId} />
      </EntityPage>
    </div>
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
  signatures: Parameters<typeof EnvelopeRenderProvider>[0]["signatures"];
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
    {isMultiEnvelopeItem && (
      <EnvelopeRendererFileSelector fields={envelope.fields} className={classes.fileSelector} />
    )}

    <Card className={classes.viewerCard} gradient>
      <CardContent className={classes.viewerCardContent}>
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
        heading: "Not found",
        subHeading: "404 Not found",
        message:
          "The document you are looking for may have been removed, renamed or may have never existed.",
      },
    }}
    primaryButton={
      <Button asChild>
        <Link href={`/t/${teamUrl}/documents`}>Go back</Link>
      </Button>
    }
  />
);
