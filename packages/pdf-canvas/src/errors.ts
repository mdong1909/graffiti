export type FontNotLoadedError = Error & { file: string };

export const createFontNotLoadedError = (file: string): FontNotLoadedError => {
  return Object.assign(new Error(`Font ${file} is not loaded. Wrap the render in withFonts().`), {
    name: "FontNotLoadedError",
    file,
  });
};

export const isFontNotLoadedError = (error: unknown): error is FontNotLoadedError => {
  return error instanceof Error && error.name === "FontNotLoadedError" && "file" in error;
};

export const unsupported = (feature: string): never => {
  throw new Error(`@graffiti/pdf-canvas does not support ${feature}`);
};
