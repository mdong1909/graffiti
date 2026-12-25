import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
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
import type { FileRow } from "./views";

type OpenFileProps = {
  file: FileRow;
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

  const [isEnding, setIsEnding] = useState(false);
  // Not behind a dialog, where the arrow keys would change which file it is about.
  const canStep = !isEnding && !isBehindDialog;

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
          onEnd={() => setIsEnding(true)}
          onPrevious={canStep ? onPrevious : undefined}
          onNext={canStep ? onNext : undefined}
          onClose={onClose}
        />
      </FileSigningProvider>

      {isEnding && (
        <EndContractDialog file={file} onChanged={onChanged} onClose={() => setIsEnding(false)} />
      )}
    </>
  );
};
