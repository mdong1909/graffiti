import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { FileCategoriesDialog } from "@graffiti/ui/files/FileCategoriesDialog";
import { InlineFileTags } from "@graffiti/ui/files/InlineFileTags";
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
import { FileDateDialog } from "./file-date-dialog";
import { FilePanel } from "./file-panel";
import { getFilePicturePath } from "./file-picture";
import { canRequestSignatures, isBeingSigned } from "./file-status";
import { FileVendorDialog } from "./file-vendor-dialog";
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

/** The panel with the file that's open, and the dialog it opens. */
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
  const [isEditingCategories, setIsEditingCategories] = useState(false);
  const [isEditingVendor, setIsEditingVendor] = useState(false);
  const [isEditingDate, setIsEditingDate] = useState(false);
  // Not behind a dialog, where the arrow keys would change which file it is about.
  const canStep = !isEditingCategories && !isEditingVendor && !isEditingDate && !isBehindDialog;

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
              {file.envelopeId && <FileSigningActions envelopeId={file.envelopeId} />}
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
          tagEditor={
            details && !details.deletedOn && hasPermission(team.access, "files.manage") ? (
              <InlineFileTags
                key={file.id}
                categories={categories}
                current={details.categories}
                suggested={details.unsureCategories}
                onSave={async (change) => await categoryActions.setOnFile(file.id, change)}
                onCreate={categoryActions.create}
              />
            ) : null
          }
          onEditCategories={() => setIsEditingCategories(true)}
          onEditVendor={() => setIsEditingVendor(true)}
          onEditDate={() => setIsEditingDate(true)}
          onPrevious={canStep ? onPrevious : undefined}
          onNext={canStep ? onNext : undefined}
          onClose={onClose}
        />
      </FileSigningProvider>

      {details && isEditingVendor && (
        <FileVendorDialog
          file={details}
          onChanged={onChanged}
          onClose={() => setIsEditingVendor(false)}
        />
      )}
      {details && isEditingDate && (
        <FileDateDialog
          file={details}
          onChanged={onChanged}
          onClose={() => setIsEditingDate(false)}
        />
      )}
      {details && isEditingCategories && (
        <FileCategoriesDialog
          fileName={file.name}
          description={
            hasPermission(team.access, "files.tag") && !details.tenderId
              ? details.description
              : undefined
          }
          categories={categories}
          current={details.categories}
          unsure={details.unsureCategories}
          onSave={async (changes) => await categoryActions.setOnFile(file.id, changes)}
          onCreate={categoryActions.create}
          onClose={() => setIsEditingCategories(false)}
        />
      )}
    </>
  );
};
