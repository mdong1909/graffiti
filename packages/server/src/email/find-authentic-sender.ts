/** One header as it came, name included, folded over several lines or not. In the order of the email. */
type HeaderLine = {
  key: string;
  line: string;
};

const CLOUDFLARE = "mx.cloudflare.net";

/**
 * The address in an email's From line, or null unless Cloudflare found that its domain really sent it (DMARC). Anyone
 * can write any From line, and the envelope's sender says nothing about it.
 *
 * Cloudflare puts its answer above whatever came with the email, so only the first `Authentication-Results` counts: the
 * sender may have written the others.
 */
export const findAuthenticSender = (headers: ReadonlyArray<HeaderLine>): string | null => {
  const [results] = readHeader(headers, "authentication-results");
  const fromLines = readHeader(headers, "from");

  // Two From lines, or two people in one, leave open which of them was checked.
  if (results === undefined || fromLines.length !== 1) {
    return null;
  }

  const address = readOnlyAddress(fromLines[0]);

  if (!address || !isPassedByCloudflare(results, address.slice(address.indexOf("@") + 1))) {
    return null;
  }

  return address;
};

const readHeader = (headers: ReadonlyArray<HeaderLine>, name: string) =>
  headers.flatMap(({ key, line }) =>
    key.toLowerCase() === name
      ? [line.slice(line.indexOf(":") + 1).replaceAll(/\r?\n(?=[ \t])/g, "")]
      : [],
  );

const isPassedByCloudflare = (results: string, domain: string) => {
  const [server, ...checks] = splitOutsideQuotes(results, ";") ?? [];

  if (server?.split(/\s/)[0].toLowerCase() !== CLOUDFLARE) {
    return false;
  }

  const dmarcChecks = checks.filter((check) => /^dmarc\b/i.test(check));

  if (dmarcChecks.length !== 1 || !/^dmarc\s*=\s*pass(?:\s|$)/i.test(dmarcChecks[0])) {
    return false;
  }

  const checkedDomain = /\sheader\.from\s*=\s*"?([^\s"]+)/i.exec(dmarcChecks[0])?.[1];

  return checkedDomain === undefined || checkedDomain.toLowerCase() === domain.toLowerCase();
};

const readOnlyAddress = (from: string) => {
  const [mailbox, ...others] = splitOutsideQuotes(from, ",") ?? [];

  if (mailbox === undefined || others.length > 0) {
    return null;
  }

  const match =
    /^(?:"(?:[^"\\]|\\.)*"|[^<>@"])*<\s*([^\s<>@"]+@[^\s<>@"]+)\s*>$/.exec(mailbox) ??
    /^([^\s<>@"]+@[^\s<>@"]+)$/.exec(mailbox);

  return match?.[1] ?? null;
};

/** The parts of a header without its comments, or null when a quote or a comment never ends. */
const splitOutsideQuotes = (text: string, separator: string) => {
  const parts = [""];
  let isQuoted = false;
  let commentDepth = 0;

  for (let index = 0; index < text.length; index += 1) {
    const isEscape = text[index] === "\\" && (isQuoted || commentDepth > 0);
    const token = isEscape ? text.slice(index, index + 2) : text[index];

    if (isEscape) {
      index += 1;
    }

    if (commentDepth === 0 && token === '"') {
      isQuoted = !isQuoted;
    }

    if (!isQuoted && token === "(") {
      commentDepth += 1;
    } else if (commentDepth > 0) {
      commentDepth -= token === ")" ? 1 : 0;
    } else if (!isQuoted && token === separator) {
      parts.push("");
    } else {
      parts[parts.length - 1] += token;
    }
  }

  return isQuoted || commentDepth > 0 ? null : parts.map((part) => part.trim());
};
