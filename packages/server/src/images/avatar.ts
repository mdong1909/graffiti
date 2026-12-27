import { transformImage } from "./images.ts";

export const optimiseAvatar = async (bytes: string): Promise<Buffer> => {
  const optimised = await transformImage(Buffer.from(bytes, "base64"), {
    transform: {
      width: 512,
      height: 512,
      fit: "cover",
    },
    output: {
      format: "image/jpeg",
      quality: 75,
    },
  });

  return Buffer.from(optimised);
};

/** A company's logo as a square, all of it on white. */
export const optimiseLogo = async (bytes: Uint8Array): Promise<Uint8Array> =>
  await transformImage(bytes, {
    transform: {
      width: 256,
      height: 256,
      fit: "pad",
      background: "#ffffff",
    },
    output: {
      format: "image/jpeg",
      quality: 90,
    },
  });

export const loadAvatar = async (bytes: Uint8Array) => {
  const content = await transformImage(bytes, {
    output: {
      format: "image/jpeg",
    },
  });

  return {
    contentType: "image/jpeg",
    content: new Uint8Array(content),
  };
};
