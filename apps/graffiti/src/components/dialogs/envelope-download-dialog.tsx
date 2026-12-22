import { downloadPDF } from "@graffiti/client/download-pdf.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeItem } from "@graffiti/shared/records/rows.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { SkeletonAvatar, SkeletonLine, SkeletonLines } from "@graffiti/ui/primitives/skeletons";
import { Text } from "@mantine/core";
import { DownloadSimpleIcon, FileTextIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { useFateClient } from "react-fate";

import { loadEnvelopeItems } from "~/client/envelope/envelope-items";
import { fetchEnvelopeItemsByToken } from "~/client/signing/sign-routes";
import { useOptionalCurrentTeam } from "~/providers/team";

import classes from "./envelope-download-dialog.module.css";

type EnvelopeItemToDownload = Pick<EnvelopeItem, "id" | "envelopeId" | "title" | "order">;

type EnvelopeDownloadDialogProps = {
  envelopeId: string;
  envelopeStatus: DocumentStatus;
  envelopeItems?: Array<EnvelopeItemToDownload>;

  /**
   * The recipient token to download the document.
   *
   * If not provided, it will be assumed that the current user can access the document.
   */
  token?: string;
  trigger: React.ReactNode;
};

const generateDownloadKey = (envelopeItemId: string, version: "original" | "signed" | "pending") =>
  `${envelopeItemId}-${version}`;

export const EnvelopeDownloadDialog = ({
  envelopeId,
  envelopeStatus,
  envelopeItems: initialEnvelopeItems,
  token,
  trigger,
}: EnvelopeDownloadDialogProps) => {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isDownloadingState, setIsDownloadingState] = useState<{
    [envelopeItemIdAndVersion: string]: boolean;
  }>({});

  // The dialog shows the original document alongside one of:
  //   - "Signed" (when the envelope is COMPLETED)
  //   - "Partial" (when the envelope is PENDING and we are on the team/owner side;
  //     recipients are intentionally not offered this since the partial PDF carries
  //     no PKI signature and would create a leak vector for half-executed contracts)
  //   - nothing (DRAFT, REJECTED, or PENDING with recipient token)
  const secondaryDownload = useMemo<{ version: "signed" | "pending"; label: string } | null>(() => {
    if (envelopeStatus === DocumentStatus.COMPLETED) {
      return {
        version: "signed",
        label: "Signed",
      };
    }

    if (envelopeStatus === DocumentStatus.PENDING && !token) {
      return {
        version: "pending",
        label: "Partial",
      };
    }

    return null;
  }, [envelopeStatus, token]);

  const { envelopeItems, isLoadingEnvelopeItems } = useEnvelopeItemsToDownload({
    envelopeId,
    token,
    initialEnvelopeItems,
    isOpen: open,
  });

  const onDownload = async (
    envelopeItem: EnvelopeItemToDownload,
    version: "original" | "signed" | "pending",
  ) => {
    const { id: envelopeItemId } = envelopeItem;

    if (isDownloadingState[generateDownloadKey(envelopeItemId, version)]) {
      return;
    }

    setIsDownloadingState((prev) => ({
      ...prev,
      [generateDownloadKey(envelopeItemId, version)]: true,
    }));
    setError(null);

    try {
      await downloadPDF({
        envelopeItem,
        token,
        fileName: envelopeItem.title,
        version,
      });

      setIsDownloadingState((prev) => ({
        ...prev,
        [generateDownloadKey(envelopeItemId, version)]: false,
      }));
    } catch (error) {
      setIsDownloadingState((prev) => ({
        ...prev,
        [generateDownloadKey(envelopeItemId, version)]: false,
      }));

      logger.error(error);

      setError("This document could not be downloaded at this time. Please try again.");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setError(null);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Download Files</DialogTitle>
          <DialogDescription>Select the files you would like to download.</DialogDescription>
        </DialogHeader>

        <div className={classes.list}>
          {isLoadingEnvelopeItems
            ? Array.from({ length: 1 }).map((_, index) => (
                <div key={index} className={classes.item}>
                  <SkeletonAvatar size={40} />

                  <div className={classes.details}>
                    <SkeletonLines widths={[112, 80]} />
                  </div>

                  <SkeletonLine width={96} height={36} />
                </div>
              ))
            : envelopeItems.map((item) => (
                <div key={item.id} className={classes.item}>
                  <div className={classes.fileIcon}>
                    <FileTextIcon size={20} />
                  </div>

                  <div className={classes.details}>
                    {/* Todo: Envelopes - Fix overflow */}
                    <Text component="h4" size="sm" fw={500} truncate title={item.title}>
                      {item.title}
                    </Text>
                    <Text c="dimmed" size="xs" mt={2}>
                      PDF Document
                    </Text>
                  </div>

                  <div className={classes.actions}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => onDownload(item, "original")}
                      loading={isDownloadingState[generateDownloadKey(item.id, "original")]}
                    >
                      {!isDownloadingState[generateDownloadKey(item.id, "original")] && (
                        <DownloadSimpleIcon size={16} className={classes.buttonIcon} />
                      )}
                      Original
                    </Button>

                    {secondaryDownload && (
                      <Button
                        variant="default"
                        size="sm"
                        onClick={async () => onDownload(item, secondaryDownload.version)}
                        loading={
                          isDownloadingState[
                            generateDownloadKey(item.id, secondaryDownload.version)
                          ]
                        }
                      >
                        {!isDownloadingState[
                          generateDownloadKey(item.id, secondaryDownload.version)
                        ] && <DownloadSimpleIcon size={16} className={classes.buttonIcon} />}
                        {secondaryDownload.label}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
        </div>

        <ControlNote>{error}</ControlNote>
      </DialogContent>
    </Dialog>
  );
};

type UseEnvelopeItemsToDownloadOptions = {
  envelopeId: string;
  token?: string;
  initialEnvelopeItems?: Array<EnvelopeItemToDownload>;
  isOpen: boolean;
};

/**
 * The items to offer, read once the dialog opens: by the recipient's token, or as the signed-in viewer in the team
 * they have open. Items the caller already has are shown until then.
 */
const useEnvelopeItemsToDownload = ({
  envelopeId,
  token,
  initialEnvelopeItems,
  isOpen,
}: UseEnvelopeItemsToDownloadOptions) => {
  const fate = useFateClient();
  const teamUrl = useOptionalCurrentTeam()?.url;

  const [envelopeItems, setEnvelopeItems] = useState<Array<EnvelopeItemToDownload> | undefined>(
    initialEnvelopeItems,
  );
  const [settledRequest, setSettledRequest] = useState<string | null>(null);

  const request = JSON.stringify([envelopeId, token, teamUrl]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let isCurrent = true;

    const load = async () => {
      if (token) {
        return await fetchEnvelopeItemsByToken(token, envelopeId);
      }

      if (!teamUrl) {
        throw new Error("Downloading without a token needs the team the envelope is in");
      }

      return await loadEnvelopeItems(fate, teamUrl, envelopeId);
    };

    load()
      .then((items) => {
        if (isCurrent) {
          setEnvelopeItems(items);
        }
      })
      .catch((error: unknown) => {
        logger.error(error);
      })
      .finally(() => {
        if (isCurrent) {
          setSettledRequest(request);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [isOpen, envelopeId, token, teamUrl, fate, request]);

  return {
    envelopeItems: envelopeItems ?? [],
    isLoadingEnvelopeItems: isOpen && settledRequest !== request && !envelopeItems,
  };
};
