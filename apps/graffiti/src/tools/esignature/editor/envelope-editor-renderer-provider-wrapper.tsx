import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";

import { EnvelopeRenderProvider } from "~/tools/esignature/viewer/envelope-render-provider";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

export const EnvelopeEditorRenderProviderWrapper = ({
  children,
  token,
}: {
  children: React.ReactNode;
  token?: string;
}) => {
  const { envelope, isEditable } = useCurrentEnvelopeEditor();

  return (
    <EnvelopeRenderProvider
      version="current"
      envelope={envelope}
      envelopeItems={envelope.envelopeItems}
      fields={envelope.fields}
      recipients={isEditable ? envelope.recipients : envelope.recipients.map(asBeforeTheySigned)}
      token={token}
    >
      {children}
    </EnvelopeRenderProvider>
  );
};

/** A sent document shows every field as it was set up, whoever has filled theirs in since. */
const asBeforeTheySigned = (recipient: TRecipientLite) => ({
  ...recipient,
  signingStatus: SigningStatus.NOT_SIGNED,
});
