/** Where contracts were before they were files. Old links still lead there. */
export const ESIGNATURE_PATH = "/esignature";

/** A contract's old address, which leads to its file. For screens that only know the contract; link to the file elsewhere. */
export const formatDocumentPath = (envelopeId: string) => `${ESIGNATURE_PATH}/${envelopeId}`;

/** The contract an old address was about, and whether it was its editor. Null for any other address. */
export const parseDocumentPath = (path: string) => {
  const match = DOCUMENT_PATH.exec(path);

  return match && { envelopeId: match[1], isEditor: match[2] === "/edit" };
};

const DOCUMENT_PATH = new RegExp(`^${ESIGNATURE_PATH}/([^/]+)(/edit|/logs)?/?$`);
