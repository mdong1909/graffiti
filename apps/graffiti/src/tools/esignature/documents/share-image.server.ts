type ShareImageSender = {
  email: string;
  name: string | null;
  signature: string | null;
};

type ShareImageRecipient = {
  email: string;
  name: string;
  signatures: Array<{ signatureImageAsBase64: string | null }>;
};

// A signature is stored as a data URL. Anything else would make the renderer fetch a URL someone chose.
const SAFE_IMAGE_DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

const toSafeDataUrl = (value: string | null | undefined) => {
  if (!value || !SAFE_IMAGE_DATA_URL.test(value)) {
    return null;
  }

  return value;
};

// Anyone with the share link sees the image, so someone without a name is not shown by their email.
const UNNAMED = "Someone";

export const getShareImageSignature = (
  recipientOrSender: ShareImageSender | ShareImageRecipient,
) => {
  if ("signatures" in recipientOrSender) {
    return {
      isRecipient: true,
      signatureImage: toSafeDataUrl(recipientOrSender.signatures[0]?.signatureImageAsBase64),
      signatureName: recipientOrSender.name || UNNAMED,
    };
  }

  return {
    isRecipient: false,
    signatureImage: toSafeDataUrl(recipientOrSender.signature),
    signatureName: recipientOrSender.name || UNNAMED,
  };
};
