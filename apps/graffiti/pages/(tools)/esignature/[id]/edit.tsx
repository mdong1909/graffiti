import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import { toEditorEnvelope } from "@graffiti/shared/utils/editor-envelope-record.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { EnvelopeEditorProvider } from "@graffiti/ui/providers/envelope-editor-provider";
import { Link } from "@void/react";
import { useState } from "react";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { useEnvelopeEditorTransport } from "~/tools/esignature/editor/use-envelope-editor-transport";
import { EditorEnvelopeView, editorEnvelopeRequest } from "~/tools/esignature/editor/views";
import { ESIGNATURE_PATH } from "~/tools/esignature/paths";

import { GenericErrorLayout } from "../../../../src/client/layouts/generic-error-layout";
import { useCurrentTeam } from "../../../../src/client/team/team-provider";
import { useSearchParams } from "../../../../src/client/url/use-search-params";
import { EnvelopeEditor } from "../../../../src/tools/esignature/editor/envelope-editor";
import { EnvelopeEditorRenderProviderWrapper } from "../../../../src/tools/esignature/editor/envelope-editor-renderer-provider-wrapper";
import type { Props } from "./edit.server";

export default function EnvelopeEditorPage({ envelopeId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={envelopeId} missing={<EnvelopeNotFound />}>
      {(mode) => <EnvelopeEditorPageContent envelopeId={envelopeId} mode={mode} />}
    </AppFatePage>
  );
}

const EnvelopeEditorPageContent = ({
  envelopeId,
  mode,
}: {
  envelopeId: string;
  mode: FatePageMode;
}) => {
  const { envelope: envelopeRef } = usePageRequest(editorEnvelopeRequest(envelopeId), {
    mode,
  });
  const envelopeRecord = useView(EditorEnvelopeView, envelopeRef);

  // The editor keeps its own store from here on, so the record is read once.
  const [envelope] = useState<TEditorEnvelope | null>(() =>
    envelopeRecord ? toEditorEnvelope(envelopeRecord) : null,
  );

  if (!envelope) {
    return <EnvelopeNotFound />;
  }

  return <EnvelopeEditorForTeam envelope={envelope} />;
};

const EnvelopeEditorForTeam = ({ envelope }: { envelope: TEditorEnvelope }) => {
  const team = useCurrentTeam();
  const transport = useEnvelopeEditorTransport(team.id);
  const [, setSearchParams] = useSearchParams();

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

const EnvelopeNotFound = () => (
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
        <Link href={ESIGNATURE_PATH}>Go home</Link>
      </Button>
    }
  />
);
