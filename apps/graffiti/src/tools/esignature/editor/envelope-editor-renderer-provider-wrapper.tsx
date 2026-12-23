import { EnvelopeRenderProvider } from "~/tools/esignature/viewer/envelope-render-provider";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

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
