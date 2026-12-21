type AssetContext = {
  req: { url: string };
  env: { ASSETS: { fetch: (request: Request) => Promise<Response> } };
};

const toBase64 = (bytes: Uint8Array) => {
  let binary = '';

  for (let offset = 0; offset < bytes.length; offset += 0x80_00) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x80_00));
  }

  return btoa(binary);
};

const dataUrlCache = new Map<string, string>();

const fetchAsset = async (c: AssetContext, path: string) => {
  const response = await c.env.ASSETS.fetch(new Request(new URL(path, c.req.url)));

  if (!response.ok) {
    throw new Error(`Unable to load asset ${path}: ${response.status}`);
  }

  return response;
};

export const loadAssetBytes = async (c: AssetContext, path: string) => {
  return new Uint8Array(await (await fetchAsset(c, path)).arrayBuffer());
};

/**
 * Cached for the life of the isolate: the renderer cannot fetch a relative URL, so a bundled image
 * goes in as a data URL.
 */
export const loadAssetDataUrl = async (c: AssetContext, path: string, mimeType: string) => {
  const cached = dataUrlCache.get(path);

  if (cached) {
    return cached;
  }

  const bytes = await loadAssetBytes(c, path);

  const dataUrl = `data:${mimeType};base64,${toBase64(bytes)}`;

  dataUrlCache.set(path, dataUrl);

  return dataUrl;
};
