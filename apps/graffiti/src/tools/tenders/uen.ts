/** What a UEN looks like: a business, a local company, or anything else registered in Singapore. */
const UEN = /^(\d{8}[A-Z]|(19|20)\d{7}[A-Z]|[RST]\d{2}[A-Z]{2}\d{4}[A-Z])$/;

export const normalizeUen = (text: string) => text.replaceAll(/\s/g, "").toUpperCase();

/** Whether it has a UEN's format. It says nothing about whether ACRA has issued it, or to whom. */
export const isUen = (text: string) => UEN.test(normalizeUen(text));

/** What to say about a UEN that can't be sent with a bid, or null. */
export const findUenProblem = (text: string) => {
  if (text.trim() === "") {
    return "Enter your company’s UEN, then send your PDF.";
  }

  return isUen(text) ? null : "That isn’t a UEN. One looks like 201912345K.";
};
