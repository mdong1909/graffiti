import { useCurrentEnvelopeEditor } from '@graffiti/lib/client-only/providers/envelope-editor-provider';
import { EnvelopeRenderProvider } from '@graffiti/lib/client-only/providers/envelope-render-provider';

export const EnvelopeEditorRenderProviderWrapper = ({
  children,
  token,
}: {
  children: React.ReactNode;
  token?: string;
}) => {
  const { envelope } = useCurrentEnvelopeEditor();

  return (
    <EnvelopeRenderProvider
      version="current"
      envelope={envelope}
      envelopeItems={envelope.envelopeItems}
      fields={envelope.fields}
      contents={envelope.contents}
      recipients={envelope.recipients}
      token={token}
    >
      {children}
    </EnvelopeRenderProvider>
  );
};
