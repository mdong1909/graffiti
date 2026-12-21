import { transformImage } from './images';

export const loadLogo = async (file: Uint8Array) => {
  const content = await transformImage(file, {
    output: {
      format: 'image/png',
    },
  });

  return {
    contentType: 'image/png',
    content: new Uint8Array(content),
  };
};

/**
 * Validate and sanitise an uploaded branding logo. Re-encoding through the Images binding proves
 * the bytes are a real raster image and strips any embedded payloads.
 * Throws if the input cannot be parsed as an image.
 */
export const optimiseBrandingLogo = async (input: Buffer | Uint8Array): Promise<Buffer> => {
  const optimised = await transformImage(input, {
    transform: {
      width: 512,
      height: 512,
      fit: 'scale-down',
    },
    output: {
      format: 'image/png',
    },
  });

  return Buffer.from(optimised);
};
