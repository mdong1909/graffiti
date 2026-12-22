/**
 * The tool's address. The rest of the app reads it from `tool.ts`; the tool's own code, emails included, builds its
 * links here, so a job needn't load the icon.
 */
export const ESIGNATURE_PATH = "/esignature";

export const formatDocumentPath = (envelopeId: string) => `${ESIGNATURE_PATH}/${envelopeId}`;

export const formatDocumentEditPath = (envelopeId: string) =>
  `${formatDocumentPath(envelopeId)}/edit`;
