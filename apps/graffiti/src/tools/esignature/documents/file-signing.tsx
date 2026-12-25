import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { SkeletonRows } from "@graffiti/ui/loading/Skeletons";
import { Button, Skeleton, Stack } from "@mantine/core";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { useRefetch } from "react-fate";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";

import { formatFileEditPath } from "../../files/paths";
import { documentRendererRequest } from "../editor/views";
import { DocumentPageViewButton } from "./document-page-view-button";
import { DocumentPageViewDropdown } from "./document-page-view-dropdown";
import { DocumentPageViewRecentActivity } from "./document-page-view-recent-activity";
import { DocumentPageViewRecipients } from "./document-page-view-recipients";
import { EnvelopeScreenRefreshProvider } from "./envelope-screen-refresh";
import { useDocumentEnvelope } from "./use-document-envelope";
import { envelopeRequest } from "./views";

type FileSigningProps = {
  /** The file's last request for signatures. */
  envelopeId: string;
};

type FileSigningProviderProps = {
  /** The file's last request for signatures, if there was one. */
  envelopeId: string | null;
  /** The request changed, so what the page says of the file may be out of date. */
  onChanged: () => Promise<void>;
  children: ReactNode;
};

/** Around the whole panel, so an action beside the tabs also reloads the activity under Details. */
export const FileSigningProvider = ({
  envelopeId,
  onChanged,
  children,
}: FileSigningProviderProps) => {
  const refetch = useRefetch(envelopeRequest(envelopeId ?? ""));
  const refetchPdf = useRefetch(documentRendererRequest(envelopeId ?? ""));

  const refresh = async () => {
    await Promise.all([...(envelopeId === null ? [] : [refetch(), refetchPdf()]), onChanged()]);
  };

  return (
    <EnvelopeScreenRefreshProvider refresh={refresh}>{children}</EnvelopeScreenRefreshProvider>
  );
};

/** Who has to sign a file and what has happened to its request, for the file's panel. */
export const FileSigning = (props: FileSigningProps) => (
  <Suspense
    key={props.envelopeId}
    fallback={<SkeletonRows columns={1} count={3} avatar={28} lines={[180, 120]} />}
  >
    <FileSigningContent {...props} />
  </Suspense>
);

const FileSigningContent = ({ envelopeId }: FileSigningProps) => {
  const { user } = useSession();
  const { envelope } = useDocumentEnvelope(envelopeId);

  if (!envelope) {
    return null;
  }

  return (
    <Stack gap="lg">
      <DocumentPageViewRecipients envelope={envelope} />
      <DocumentPageViewRecentActivity envelopeId={envelope.id} userId={user.id} />
    </Stack>
  );
};

/** The next thing to do with a file's request, and a menu with the rest. */
export const FileSigningActions = (props: FileSigningProps) => (
  <Suspense key={props.envelopeId} fallback={<Skeleton w={36} h={36} />}>
    <FileSigningActionsContent {...props} />
  </Suspense>
);

const FileSigningActionsContent = ({ envelopeId }: FileSigningProps) => {
  const team = useCurrentTeam();
  const { envelope } = useDocumentEnvelope(envelopeId);

  if (!envelope) {
    return null;
  }

  const canContinue =
    envelope.status === DocumentStatus.DRAFT &&
    hasPermission(team.currentTeamRole, "esignature.send");

  return (
    <>
      {canContinue ? (
        <Button component={AppLink} href={formatFileEditPath(envelope.fileId)}>
          Continue draft
        </Button>
      ) : (
        <DocumentPageViewButton envelope={envelope} />
      )}
      <DocumentPageViewDropdown envelope={envelope} />
    </>
  );
};
