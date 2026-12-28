import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { FileTagRow, FileTagRowWaiting } from "@graffiti/ui/files/FileTagRow";
import { Menu } from "@mantine/core";
import { StorefrontIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { useReadWhileOpen } from "../../client/notifications/notifications-provider";
import { useCurrentTeam } from "../../client/team/team-provider";
import { EarlierRequests } from "../esignature/documents/earlier-requests";
import {
  FileSigning,
  FileSigningActions,
  FileSigningProvider,
} from "../esignature/documents/file-signing";
import { FileSigningPdf } from "../esignature/documents/file-signing-pdf";
import { RequestSignaturesButton } from "../esignature/documents/request-signatures-button";
import { FilePanel } from "./file-panel";
import { getFilePicturePath } from "./file-picture";
import { canRequestSignatures, isBeingSigned } from "./file-status";
import { FileVendorDialog } from "./file-vendor-dialog";
import { DownloadFileItem, PanelMenu } from "./panel-menu";
import { useCategoryActions } from "./use-category-actions";
import type { BriefFileRow, CategoryRow, FileRow } from "./views";

type OpenFileProps = {
  file: BriefFileRow;
  /** The rest of it, or null until it's in. */
  details: FileRow | null;
  /** In place of the details until then. */
  waiting?: ReactNode;
  categories: ReadonlyArray<CategoryRow>;
  /** One of the page's own dialogs is over it. */
  isBehindDialog: boolean;
  /** It or its request changed, so what the page says of it is out of date. */
  onChanged: () => Promise<void>;
  /** Left out at the first and last file. */
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
};

/** The panel with the file that's open, and the dialog that says who it's from. */
export const OpenFile = ({
  file,
  details,
  waiting,
  categories,
  isBehindDialog,
  onChanged,
  onPrevious,
  onNext,
  onClose,
}: OpenFileProps) => {
  const team = useCurrentTeam();
  const canSend = hasPermission(team.access, "esignature.send");

  useReadWhileOpen(file.envelopeId && `contract:${file.envelopeId}`);

  const categoryActions = useCategoryActions(onChanged);
  const [isSettingVendor, setIsSettingVendor] = useState(false);
  // Not behind a dialog, where the arrow keys would change which file it is about.
  const canStep = !isSettingVendor && !isBehindDialog;
  const isSealed = file.lockedUntil !== null;

  // Once it's known, it's changed under Details.
  const setVendorItem = file.vendor === null &&
    file.tenderId === null &&
    hasPermission(team.access, "files.tag") && (
      <Menu.Item
        leftSection={<StorefrontIcon size={14} />}
        onClick={() => setIsSettingVendor(true)}
      >
        Set vendor
      </Menu.Item>
    );

  return (
    <>
      <FileSigningProvider envelopeId={file.envelopeId} onChanged={onChanged}>
        <FilePanel
          file={file}
          details={details}
          waiting={waiting}
          isBehindDialog={!canStep}
          pdf={
            file.envelopeId && isBeingSigned(file) ? (
              <FileSigningPdf
                pdfId={file.pdfId}
                picture={getFilePicturePath(file)}
                envelopeId={file.envelopeId}
              />
            ) : undefined
          }
          actions={
            <>
              {canSend && canRequestSignatures(file) && (
                <RequestSignaturesButton fileId={file.id} />
              )}
              {file.envelopeId && (
                <FileSigningActions
                  envelopeId={file.envelopeId}
                  pdfId={file.pdfId}
                  menuItems={setVendorItem}
                />
              )}
              {!file.envelopeId && !isSealed && (
                <PanelMenu>
                  <DownloadFileItem pdfId={file.pdfId} />
                  {setVendorItem}
                </PanelMenu>
              )}
            </>
          }
          signing={
            file.envelopeId && (
              <>
                <FileSigning envelopeId={file.envelopeId} />
                {file.earlierEnvelopeIds.length > 0 && (
                  <EarlierRequests envelopeIds={file.earlierEnvelopeIds} />
                )}
              </>
            )
          }
          tags={
            isSealed ? null : details ? (
              <FileTagRow
                key={file.id}
                categories={categories}
                current={details.categories}
                suggested={details.unsureCategories}
                edit={
                  hasPermission(team.access, "files.manage")
                    ? {
                        onSave: async (changes) =>
                          await categoryActions.setOnFile(file.id, changes),
                        onCreate: categoryActions.create,
                      }
                    : undefined
                }
              />
            ) : (
              <FileTagRowWaiting />
            )
          }
          onChanged={onChanged}
          onPrevious={canStep ? onPrevious : undefined}
          onNext={canStep ? onNext : undefined}
          onClose={onClose}
        />
      </FileSigningProvider>

      {isSettingVendor && (
        <FileVendorDialog
          file={file}
          onChanged={onChanged}
          onClose={() => setIsSettingVendor(false)}
        />
      )}
    </>
  );
};
