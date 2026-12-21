import { DocumentStatus, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import type { TDocumentMany as TDocumentRow } from '@graffiti/lib/types/document';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { findRecipientByEmail, isRecipientExpired } from '@graffiti/lib/utils/recipients';
import { formatDocumentsPath } from '@graffiti/lib/utils/teams';
import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';
import { CheckCircle, Download, Edit, EyeIcon, Pencil, TimerOffIcon } from 'lucide-react';
import { match } from 'ts-pattern';
import { toHref } from '~/client/href';

import { useCurrentTeam } from '~/providers/team';

import { EnvelopeDownloadDialog } from '../dialogs/envelope-download-dialog';

export type DocumentsTableActionButtonProps = {
  row: TDocumentRow;
};

export const DocumentsTableActionButton = ({ row }: DocumentsTableActionButtonProps) => {
  const { user } = useSession();

  const team = useCurrentTeam();

  const recipient = findRecipientByEmail({
    recipients: row.recipients,
    userEmail: user.email,
    teamEmail: team.teamEmail?.email,
  });

  const isOwner = row.user.id === user.id;
  const isRecipient = !!recipient;
  const isDraft = row.status === DocumentStatus.DRAFT;
  const isPending = row.status === DocumentStatus.PENDING;
  const isComplete = isDocumentCompleted(row.status);
  const isSigned = recipient?.signingStatus === SigningStatus.SIGNED;
  const isExpired = recipient ? isRecipientExpired(recipient) : false;
  const role = recipient?.role;
  const isCurrentTeamDocument = team && row.team?.url === team.url;

  const documentsPath = formatDocumentsPath(team.url);
  const formatPath = `${documentsPath}/${row.envelopeId}/edit`;

  // TODO: Consider if want to keep this logic for hiding viewing for CC'ers
  if (recipient?.role === RecipientRole.CC && isComplete === false) {
    return null;
  }

  return match({
    isOwner,
    isRecipient,
    isDraft,
    isPending,
    isComplete,
    isSigned,
    isExpired,
    isCurrentTeamDocument,
    internalVersion: row.internalVersion,
  })
    .with(isOwner ? { isDraft: true, isOwner: true } : { isDraft: true, isCurrentTeamDocument: true }, () => (
      <Button className="w-32" asChild>
        <Link href={toHref(formatPath)}>
          <Edit className="mr-2 -ml-1 h-4 w-4" />
          Edit
        </Link>
      </Button>
    ))
    .with({ isRecipient: true, isPending: true, isSigned: false, isExpired: true }, () => (
      <Button className="w-32" disabled={true}>
        <TimerOffIcon className="mr-2 -ml-1 h-4 w-4" />
        Expired
      </Button>
    ))
    .with({ isRecipient: true, isPending: true, isSigned: false }, () => (
      <Button className="w-32" asChild>
        <a href={`/sign/${recipient?.token}`}>
          {match(role)
            .with(RecipientRole.SIGNER, () => (
              <>
                <Pencil className="mr-2 -ml-1 h-4 w-4" />
                Sign
              </>
            ))
            .with(RecipientRole.APPROVER, () => (
              <>
                <CheckCircle className="mr-2 -ml-1 h-4 w-4" />
                Approve
              </>
            ))
            .otherwise(() => (
              <>
                <EyeIcon className="mr-2 -ml-1 h-4 w-4" />
                View
              </>
            ))}
        </a>
      </Button>
    ))
    .with({ isPending: true, isSigned: true }, () => (
      <Button className="w-32" disabled={true}>
        <EyeIcon className="mr-2 -ml-1 h-4 w-4" />
        View
      </Button>
    ))
    .with({ isComplete: true }, () => (
      <EnvelopeDownloadDialog
        envelopeId={row.envelopeId}
        envelopeStatus={row.status}
        token={recipient?.token}
        trigger={
          <Button className="w-32">
            <Download className="mr-2 -ml-1 inline h-4 w-4" />
            Download
          </Button>
        }
      />
    ))
    .otherwise(() => <div></div>);
};
