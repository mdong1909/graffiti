import { EnvelopeType } from '@graffiti/db/enums';
import { EnvelopeEditorProvider } from '@graffiti/lib/client-only/providers/envelope-editor-provider';
import { DO_NOT_INVALIDATE_QUERY_ON_MUTATION } from '@graffiti/lib/constants/trpc';
import { formatDocumentsPath, formatTemplatesPath } from '@graffiti/lib/utils/teams';
import { trpc } from '@graffiti/trpc/react';
import { Button } from '@graffiti/ui/primitives/button';
import { Spinner } from '@graffiti/ui/primitives/spinner';
import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { EnvelopeEditor } from '~/components/general/envelope-editor/envelope-editor';
import { EnvelopeEditorRenderProviderWrapper } from '~/components/general/envelope-editor/envelope-editor-renderer-provider-wrapper';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { useCurrentTeam } from '~/providers/team';

import type { Route } from './+types/documents.$id.edit';

export default function EnvelopeEditorPage({ params }: Route.ComponentProps) {
  const navigate = useNavigate();
  const team = useCurrentTeam();
  const [, setSearchParams] = useSearchParams();

  const setStepParam = (step: string | null) => {
    setSearchParams((previous) => {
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
      void navigate(pathPrefix, { replace: true });
    }
  }, [envelope, team, navigate]);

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
            <Link to={`/t/${team.url}/documents`}>Go home</Link>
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
