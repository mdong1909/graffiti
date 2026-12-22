import type { DocumentData } from "@db/types";
import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeItem } from "@graffiti/shared/records/rows.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import {
  EnvelopeRenderProvider,
  useCurrentEnvelopeRender,
} from "@graffiti/ui/providers/envelope-render-provider";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";

import { EnvelopeIdView } from "~/client/envelope/views";
import { EnvelopeDownloadDialog } from "~/components/dialogs/envelope-download-dialog";
import { EnvelopePdfViewer } from "~/components/general/pdf-viewer/envelope-pdf-viewer";

import { EnvelopeRendererFileSelector } from "../envelope-editor/envelope-file-selector";
import { EnvelopeGenericPageRenderer } from "../envelope-editor/envelope-generic-page-renderer";

import classes from "./document-certificate-qr-view.module.css";

export type DocumentCertificateQRViewProps = {
  envelopeId: string;
  title: string;
  envelopeItems: Array<EnvelopeItem & { documentData: DocumentData }>;
  documentTeamUrl: string;
  recipientCount?: number;
  completedDate?: Date;
  token: string;
};

export const DocumentCertificateQRView = ({
  envelopeId,
  title,
  envelopeItems,
  documentTeamUrl,
  recipientCount = 0,
  completedDate,
  token,
}: DocumentCertificateQRViewProps) => {
  const fate = useFateClient();

  const [isDocumentInAccount, setIsDocumentInAccount] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const formattedDate = completedDate
    ? DateTime.fromJSDate(completedDate).toLocaleString(DateTime.DATETIME_MED)
    : "";

  useEffect(() => {
    let isCurrent = true;

    const request = {
      envelope: {
        args: {
          teamUrl: documentTeamUrl,
          id: envelopeId,
        },
        view: EnvelopeIdView,
      },
    } as const;

    // A visitor who is signed out, or not in the document's team, is refused or reads null: there is nothing to
    // link to, so the dialog stays closed.
    fate
      .request(request, { mode: "network-only" })
      .then(({ envelope }) => {
        if (isCurrent && envelope) {
          setIsDocumentInAccount(true);
          setIsDialogOpen(true);
        }
      })
      .catch(() => undefined);

    return () => {
      isCurrent = false;
    };
  }, [fate, documentTeamUrl, envelopeId]);

  return (
    <div className={classes.root}>
      {isDocumentInAccount && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Document found in your account</DialogTitle>

              <DialogDescription>
                This document is available in your Graffiti account. You can view more details,
                recipients, and audit logs there.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className={classes.dialogFooter}>
              <Button asChild>
                <a
                  href={`${formatDocumentsPath(documentTeamUrl)}/${envelopeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Go to document
                </a>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <EnvelopeRenderProvider
        version="current"
        envelope={{
          id: envelopeItems[0].envelopeId,
          status: DocumentStatus.COMPLETED,
          type: EnvelopeType.DOCUMENT,
        }}
        envelopeItems={envelopeItems}
        token={token}
      >
        <DocumentCertificateQrContent
          title={title}
          recipientCount={recipientCount}
          formattedDate={formattedDate}
          token={token}
        />
      </EnvelopeRenderProvider>
    </div>
  );
};

type DocumentCertificateQrContentProps = {
  title: string;
  recipientCount: number;
  formattedDate: string;
  token: string;
};

const DocumentCertificateQrContent = ({
  title,
  recipientCount,
  formattedDate,
  token,
}: DocumentCertificateQrContentProps) => {
  const { envelopeItems } = useCurrentEnvelopeRender();

  return (
    <div className={classes.content}>
      <div className={classes.header}>
        <div className={classes.heading}>
          <h1 className={classes.title}>{title}</h1>
          <div className={classes.meta}>
            <p>{recipientCount} recipients</p>

            <p>Completed on {formattedDate}</p>
          </div>
        </div>

        <EnvelopeDownloadDialog
          envelopeId={envelopeItems[0].envelopeId}
          envelopeStatus={DocumentStatus.COMPLETED}
          envelopeItems={envelopeItems}
          token={token}
          trigger={
            <Button type="button" variant="outline" className={classes.download}>
              <DownloadSimpleIcon size={20} className={classes.downloadIcon} />
              Download
            </Button>
          }
        />
      </div>

      <div className={classes.viewer}>
        <EnvelopeRendererFileSelector
          className={classes.fileSelector}
          fields={[]}
          secondaryOverride={""}
        />

        <EnvelopePdfViewer
          scrollParentRef="window"
          customPageRenderer={EnvelopeGenericPageRenderer}
          errorMessage={PDF_VIEWER_ERROR_MESSAGES.preview}
        />
      </div>
    </div>
  );
};
