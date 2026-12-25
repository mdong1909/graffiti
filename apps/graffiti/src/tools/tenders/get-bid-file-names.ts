import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";

type BidFile = {
  vendor: string;
  fileName: string;
};

/** A name for each bid's PDF when they are kept together: whose it is, then what they called it. */
export const getBidFileNames = (bids: ReadonlyArray<BidFile>) => {
  const taken = new Set<string>();

  return bids.map(({ vendor, fileName }) => {
    const name = toFileName(`${vendor} - ${removePdfExtension(fileName)}`);
    let unique = name;

    for (let copy = 2; taken.has(unique.toLowerCase()); copy += 1) {
      unique = `${name} (${copy})`;
    }

    taken.add(unique.toLowerCase());

    return `${unique}.pdf`;
  });
};

/** Without what Windows or macOS refuses in a file's name, or reads as a folder. */
export const toFileName = (name: string) =>
  name
    .replaceAll(/[\\/:*?"<>|\p{Cc}]/gu, "-")
    .replace(/^[.\s]+/, "")
    .trim();
