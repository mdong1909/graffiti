// Checks shape rather than `instanceof Window`: the opener belongs to another realm, so its
// Window constructor is not ours. `postMessage` is readable even on cross-origin windows.
export const getOpenerWindow = (): Window | null => {
  const opener: unknown = window.opener;

  if (typeof opener !== 'object' || opener === null || !('postMessage' in opener)) {
    return null;
  }

  return opener as Window;
};
