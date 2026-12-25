import type { DocumentData } from "@db/types";
import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeItem } from "@graffiti/shared/records/rows.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Text } from "@mantine/core";
import { DownloadSimpleIcon, FileTextIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { useFateClient, useView } from "react-fate";
import type { ViewRef } from "react-fate";

import {
  EnvelopeRenderProvider,
  useCurrentEnvelopeRender,
} from "~/tools/esignature/viewer/envelope-render-provider";
import { formatFilePath } from "~/tools/files/paths";

import { EnvelopeGenericPageRenderer } from "../viewer/envelope-generic-page-renderer";
import { EnvelopePdfViewer } from "../viewer/envelope-pdf-viewer";
import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import { EnvelopeIdView } from "./views";

import classes from "./document-certificate-qr-view.module.css";

export type DocumentCertificateQRViewProps = {
  envelopeId: string;
  title: string;
  envelopeItems: Array<Omit<EnvelopeItem, "fileId"> & { documentData: DocumentData }>;
  recipientCount?: number;
  completedDate?: Date;
  token: string;
};

export const DocumentCertificateQRView = ({
  envelopeId,
  title,
  envelopeItems,
  recipientCount = 0,
  completedDate,
  token,
}: DocumentCertificateQRViewProps) => {
  const fate = useFateClient();
  const { timeZone } = useTimeClock();

  const [envelopeRef, setEnvelopeRef] = useState<ViewRef<"Envelope"> | null>(null);
  const envelopeInAccount = useView(EnvelopeIdView, envelopeRef);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const formattedDate = completedDate
    ? formatDate(completedDate, { ...DateTime.DATETIME_MED, timeZone })
    : "";

  useEffect(() => {
    let isCurrent = true;

    const request = {
      envelope: {
        args: {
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
          setEnvelopeRef(envelope);
          setIsDialogOpen(true);
        }
      })
      .catch(() => undefined);

    return () => {
      isCurrent = false;
    };
  }, [fate, envelopeId]);

  return (
    <div className={classes.root}>
      {envelopeInAccount && (
        <Dialog
          opened={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          size="xs"
          icon={FileTextIcon}
          title="Document found in your account"
          footer={
            <Button
              component="a"
              href={formatFilePath(envelopeInAccount.fileId)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Go to document
            </Button>
          }
        >
          <FormSection>
            <Text size="sm">
              This document is available in your Graffiti account. You can view more details,
              recipients, and audit logs there.
            </Text>
          </FormSection>
        </Dialog>
      )}

      <EnvelopeRenderProvider
        version="current"
        envelope={{
          id: envelopeItems[0].envelopeId,
          status: DocumentStatus.COMPLETED,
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
  const { currentEnvelopeItem } = useCurrentEnvelopeRender();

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

        {currentEnvelopeItem && (
          <EnvelopeDownloadDialog
            envelopeId={currentEnvelopeItem.envelopeId}
            envelopeStatus={DocumentStatus.COMPLETED}
            envelopeItems={[currentEnvelopeItem]}
            token={token}
            trigger={
              <Button type="button" variant="default" className={classes.download}>
                <DownloadSimpleIcon size={20} className={classes.downloadIcon} />
                Download
              </Button>
            }
          />
        )}
      </div>

      <div className={classes.viewer}>
        <EnvelopePdfViewer
          scrollParentRef="window"
          customPageRenderer={EnvelopeGenericPageRenderer}
          errorMessage={PDF_VIEWER_ERROR_MESSAGES.preview}
        />
      </div>
    </div>
  );
};
