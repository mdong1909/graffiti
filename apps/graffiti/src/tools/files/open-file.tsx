import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { FileCategoriesDialog } from "@graffiti/ui/files/FileCategoriesDialog";
import { useState } from "react";

import { useCurrentTeam } from "../../client/team/team-provider";
import { useSearchParams } from "../../client/url/use-search-params";
import { EarlierRequests } from "../esignature/documents/earlier-requests";
import {
  FileSigning,
  FileSigningActions,
  FileSigningProvider,
} from "../esignature/documents/file-signing";
import { FileSigningPdf } from "../esignature/documents/file-signing-pdf";
import { RequestSignaturesButton } from "../esignature/documents/request-signatures-button";
import { EndContractDialog } from "./end-contract-dialog";
import { FilePanel } from "./file-panel";
import { canRequestSignatures, isBeingSigned } from "./file-status";
import { useCategoryActions } from "./use-category-actions";
import type { CategoryRow, FileRow } from "./views";

type OpenFileProps = {
  file: FileRow;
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
  categories,
  isBehindDialog,
  onChanged,
  onPrevious,
  onNext,
  onClose,
}: OpenFileProps) => {
  const team = useCurrentTeam();
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  const [searchParams] = useSearchParams();
  // Sent without emails, so the signing links under Details are what comes next.
  const hasLinksToCopy = searchParams.get("action") === "copy-links";

  const categoryActions = useCategoryActions(onChanged);
  const [dialog, setDialog] = useState<"end" | "categories" | null>(null);
  // Not behind a dialog, where the arrow keys would change which file it is about.
  const canStep = dialog === null && !isBehindDialog;

  return (
    <>
      <FileSigningProvider envelopeId={file.envelopeId} onChanged={onChanged}>
        <FilePanel
          file={file}
          isBehindDialog={!canStep}
          startsOn={hasLinksToCopy ? "details" : "pdf"}
          pdf={
            file.envelopeId && isBeingSigned(file) ? (
              <FileSigningPdf pdfId={file.pdfId} envelopeId={file.envelopeId} />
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
          onEditCategories={() => setDialog("categories")}
          onEnd={() => setDialog("end")}
          onPrevious={canStep ? onPrevious : undefined}
          onNext={canStep ? onNext : undefined}
          onClose={onClose}
        />
      </FileSigningProvider>

      {dialog === "end" && (
        <EndContractDialog file={file} onChanged={onChanged} onClose={() => setDialog(null)} />
      )}
      {dialog === "categories" && (
        <FileCategoriesDialog
          fileName={file.name}
          categories={categories}
          current={file.categories}
          unsure={file.unsureCategories}
          onSave={async (changes) => await categoryActions.setOnFile(file.id, changes)}
          onCreate={categoryActions.create}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
};
