const MAX_ENCODED_MESSAGE_BYTES = 5 * 1024 * 1024;

// Headers, MIME boundaries and the html/text alternatives sit on top of the bodies themselves.
const MIME_OVERHEAD_BYTES = 16 * 1024;

// Base64 turns 3 bytes into 4 characters, and MIME wraps lines at 76 characters with a CRLF.
const getBase64MimeSize = (byteLength: number) => {
  const encodedLength = Math.ceil(byteLength / 3) * 4;
  const lineBreakBytes = Math.ceil(encodedLength / 76) * 2;

  return encodedLength + lineBreakBytes;
};

type FitsInMessageOptions = {
  attachmentByteLengths: Array<number>;
  bodyByteLength: number;
};

/**
 * `void/email` rejects any message above 5 MiB once encoded with `MIME_ERROR`, so decide before
 * sending whether the attachments can travel with the message.
 */
export const attachmentsFitInMessage = ({
  attachmentByteLengths,
  bodyByteLength,
}: FitsInMessageOptions) => {
  const attachmentBytes = attachmentByteLengths.reduce(
    (total, length) => total + getBase64MimeSize(length),
    0,
  );

  return attachmentBytes + bodyByteLength * 2 + MIME_OVERHEAD_BYTES <= MAX_ENCODED_MESSAGE_BYTES;
};
