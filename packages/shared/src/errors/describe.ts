/*
 * What of an error is safe to log, on the server and from a browser. An error's own message can
 * quote anything, so only its class, its place in our code, and a few known wordings are kept.
 */

/** What an error is and where it's from, safe to log. */
export interface FailureDescription {
  message: string;
  stack: string;
}

const NOT_AN_ERROR = "Something other than an error was thrown";

/** How many causes deep a description goes, since an error can name itself as its own. */
const CAUSES_TOLD = 4;

/**
 * What the runtime says of a mistake in our code, which names our code and never what it was given.
 * The same classes also quote values ("Failed to parse URL from …"), so each wording is listed.
 */
const CODE_MISTAKES = [
  /^Cannot (read|set) properties of (undefined|null)( \((reading|setting) '[\w$]+'\))?$/,
  /^[\w$.]+ is not (a function|a constructor|defined|iterable)$/,
  /^Maximum call stack size exceeded$/,
];

/** React's production message for one of its own errors, whose arguments can hold a page's text. */
const REACT_ERROR = /^Minified React error #(\d+)/;

/** What each browser says when a script it needs is gone, as after a deploy. */
const SCRIPT_MISSING =
  /^(Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module)/;

/** Whether `error` is a script the browser couldn't load, which only loading the page again fixes. */
export function isMissingScript(error: unknown): boolean {
  return error instanceof Error && SCRIPT_MISSING.test(error.message);
}

/** What `error` is, from words that name only our code, or its class alone. */
function nameFailure({ name, message }: Error): string {
  const react = REACT_ERROR.exec(message)?.[1];
  if (react !== undefined) {
    return `${name}: React error #${react}`;
  }
  if (SCRIPT_MISSING.test(message)) {
    return `${name}: a script didn’t load`;
  }
  return CODE_MISTAKES.some((mistake) => mistake.test(message)) ? `${name}: ${message}` : name;
}

/**
 * What an error is and where it's from, without what was asked for: its class and stack, and what
 * caused it. An error's own message can quote anything (a private repository's address, the text
 * being read), so it's left out but for what's known to hold none of that: a mistake in our code,
 * and what the database said of a query, whose values went to it apart. Drizzle's own message is
 * the query with its values, and heads its stack.
 */
export function describeFailure(error: unknown, depth = 0): FailureDescription {
  if (!(error instanceof Error)) {
    return { message: NOT_AN_ERROR, stack: "" };
  }
  const isQuery = "query" in error && "params" in error;
  const { cause } = error;
  let caused = "";
  if (isQuery && cause instanceof Error) {
    // It quotes what it stumbled on, which can be a search someone typed.
    caused = `: ${cause.message.replaceAll(/"[^"]*"|'[^']*'/g, '"…"')}`;
  } else if (cause !== undefined && depth < CAUSES_TOLD) {
    caused = `, caused by ${describeFailure(cause, depth + 1).message}`;
  }
  const own = isQuery ? "A database query failed" : nameFailure(error);
  return {
    message: `${own}${caused}`,
    stack: framesOf(error),
  };
}

/**
 * Where an error is from, without its message, which heads its stack: that can hold a stack someone
 * pasted, whose lines look the same. None when the message isn't there to cut off, having changed
 * since the stack was made.
 */
function framesOf({ message, stack = "" }: Error): string {
  const at = stack.indexOf(message);
  return at === -1
    ? ""
    : stack
        .slice(at + message.length)
        .split("\n")
        .filter((line) => /^\s+at /.test(line))
        .join("\n");
}

/**
 * Whether `message` is one `describeFailure` gives for an error in a browser, whose reports anyone
 * signed in could make up: classes, and words that name only our code.
 */
export function isFailureMessage(message: string): boolean {
  return message.split(", caused by ").every((part) => {
    if (part === NOT_AN_ERROR) {
      return true;
    }
    const [name = "", ...words] = part.split(": ");
    const said = words.join(": ");
    return (
      /^[A-Za-z_$][\w$]{0,60}$/.test(name) &&
      (words.length === 0 ||
        /^React error #\d{1,4}$/.test(said) ||
        said === "a script didn’t load" ||
        CODE_MISTAKES.some((mistake) => mistake.test(said)))
    );
  });
}
