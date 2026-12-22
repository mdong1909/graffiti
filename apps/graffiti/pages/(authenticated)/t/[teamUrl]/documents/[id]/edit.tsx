import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import { toEditorEnvelope } from "@graffiti/shared/utils/editor-envelope-record.ts";
import { formatDocumentsPath, formatTemplatesPath } from "@graffiti/shared/utils/teams.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { Spinner } from "@graffiti/ui/primitives/spinner";
import { EnvelopeEditorProvider } from "@graffiti/ui/providers/envelope-editor-provider";
import { Link, useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { EditorEnvelopeView, editorEnvelopeRequest } from "~/client/envelope/editor-views";
import { useEnvelopeEditorTransport } from "~/client/envelope/use-envelope-editor-transport";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { toHref } from "~/client/href";

import { useSearchParams } from "../../../../../../src/client/use-search-params";
import { EnvelopeEditor } from "../../../../../../src/components/general/envelope-editor/envelope-editor";
import { EnvelopeEditorRenderProviderWrapper } from "../../../../../../src/components/general/envelope-editor/envelope-editor-renderer-provider-wrapper";
import { GenericErrorLayout } from "../../../../../../src/components/general/generic-error-layout";
import { useCurrentTeam } from "../../../../../../src/providers/team";
import type { Props } from "./edit.server";

import classes from "~/components/pages/team/team-settings.module.css";

export default function EnvelopeEditorPage({ teamUrl, envelopeId, ...page }: Props) {
  return (
    <AppFatePage
      {...page}
      record={`${teamUrl}:${envelopeId}`}
      missing={<EnvelopeNotFound teamUrl={teamUrl} />}
    >
      {(mode) => (
        <EnvelopeEditorPageContent teamUrl={teamUrl} envelopeId={envelopeId} mode={mode} />
      )}
    </AppFatePage>
  );
}

const EnvelopeEditorPageContent = ({
  teamUrl,
  envelopeId,
  mode,
}: {
  teamUrl: string;
  envelopeId: string;
  mode: FatePageMode;
}) => {
  const team = useCurrentTeam();

  const { envelope: envelopeRef } = usePageRequest(editorEnvelopeRequest(teamUrl, envelopeId), {
    mode,
  });
  const envelopeRecord = useView(EditorEnvelopeView, envelopeRef);

  // The editor keeps its own store from here on, so the record is read once.
  const [envelope] = useState<TEditorEnvelope | null>(() =>
    envelopeRecord ? toEditorEnvelope(envelopeRecord) : null,
  );

  if (!envelope) {
    return <EnvelopeNotFound teamUrl={team.url} />;
  }

  return <EnvelopeEditorForTeam envelope={envelope} />;
};

const EnvelopeEditorForTeam = ({ envelope }: { envelope: TEditorEnvelope }) => {
  const router = useRouter();
  const team = useCurrentTeam();
  const transport = useEnvelopeEditorTransport({
    teamId: team.id,
    teamUrl: team.url,
  });
  const [, setSearchParams] = useSearchParams();

  const isOtherTeam = envelope.teamId !== team.id;

  useEffect(() => {
    if (!isOtherTeam) {
      return;
    }

    const pathPrefix =
      envelope.type === EnvelopeType.DOCUMENT
        ? formatDocumentsPath(team.url)
        : formatTemplatesPath(team.url);

    void router.visit(toHref(pathPrefix), { replace: true });
  }, [isOtherTeam, envelope.type, team.url, router]);

  const setStepParam = (step: string | null) => {
    void setSearchParams((previous) => {
      const next = new URLSearchParams(previous);

      if (step === null) {
        next.delete("step");
      } else {
        next.set("step", step);
      }

      return next;
    });
  };

  if (isOtherTeam) {
    return (
      <div className={classes.redirecting}>
        <Spinner />
        Redirecting
      </div>
    );
  }

  return (
    <EnvelopeEditorProvider
      initialEnvelope={envelope}
      transport={transport}
      onStepChange={setStepParam}
    >
      <EnvelopeEditorRenderProviderWrapper>
        <EnvelopeEditor />
      </EnvelopeEditorRenderProviderWrapper>
    </EnvelopeEditorProvider>
  );
};

const EnvelopeNotFound = ({ teamUrl }: { teamUrl: string }) => (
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
        <Link href={`/t/${teamUrl}/documents`}>Go home</Link>
      </Button>
    }
  />
);
