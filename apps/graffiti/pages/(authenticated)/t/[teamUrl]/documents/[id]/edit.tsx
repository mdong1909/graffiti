import { EnvelopeType } from '@graffiti/db/enums';
import { EnvelopeEditorProvider } from '@graffiti/lib/client-only/providers/envelope-editor-provider';
import { DO_NOT_INVALIDATE_QUERY_ON_MUTATION } from '@graffiti/lib/constants/trpc';
import { formatDocumentsPath, formatTemplatesPath } from '@graffiti/lib/utils/teams';
import { trpc } from '@graffiti/trpc/react';
import { Button } from '@graffiti/ui/primitives/button';
import { Spinner } from '@graffiti/ui/primitives/spinner';
import { Link, useParams, useRouter } from '@void/react';
import { useEffect } from 'react';
import { toHref } from '~/client/href';

import { EnvelopeEditor } from '../../../../../../src/components/general/envelope-editor/envelope-editor';
import { EnvelopeEditorRenderProviderWrapper } from '../../../../../../src/components/general/envelope-editor/envelope-editor-renderer-provider-wrapper';
import { GenericErrorLayout } from '../../../../../../src/components/general/generic-error-layout';
import { useCurrentTeam } from '../../../../../../src/providers/team';

import { useSearchParams } from '../../../../../../src/client/use-search-params';

export default function EnvelopeEditorPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const team = useCurrentTeam();
  const [, setSearchParams] = useSearchParams();

  const setStepParam = (step: string | null) => {
    void setSearchParams((previous) => {
      const next = new URLSearchParams(previous);

      if (step === null) {
        next.delete('step');
      } else {
        next.set('step', step);
      }

      return next;
    });
  };

  const {
    data: envelope,
    isLoading: isLoadingEnvelope,
    isError: isErrorEnvelope,
  } = trpc.envelope.editor.get.useQuery(
    {
      envelopeId: params.id,
    },
    {
      retry: false,
      gcTime: 0,
      ...DO_NOT_INVALIDATE_QUERY_ON_MUTATION,
    },
  );

  // The envelope editor only supports V2 envelopes; V1 envelopes created through the API cannot be edited here.
  useEffect(() => {
    if (!envelope) {
      return;
    }

    const pathPrefix =
      envelope.type === EnvelopeType.DOCUMENT ? formatDocumentsPath(team.url) : formatTemplatesPath(team.url);

    if (envelope.teamId !== team.id || envelope.internalVersion !== 2) {
      void router.visit(toHref(pathPrefix), { replace: true });
    }
  }, [envelope, team, router]);

  if (envelope && (envelope.teamId !== team.id || envelope.internalVersion !== 2)) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-2 text-foreground">
        <Spinner />
        Redirecting
      </div>
    );
  }

  if (isLoadingEnvelope) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-2 text-foreground">
        <Spinner />
        Loading
      </div>
    );
  }

  if (isErrorEnvelope || !envelope) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: 'Not found',
            subHeading: '404 Not found',
            message: 'The document you are looking for may have been removed, renamed or may have never existed.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link href={`/t/${team.url}/documents`}>Go home</Link>
          </Button>
        }
      />
    );
  }

  return (
    <EnvelopeEditorProvider initialEnvelope={envelope} onStepChange={setStepParam}>
      <EnvelopeEditorRenderProviderWrapper>
        <EnvelopeEditor />
      </EnvelopeEditorRenderProviderWrapper>
    </EnvelopeEditorProvider>
  );
}
