import { describe, expect, it } from "vite-plus/test";

import { inlineQuote, notedWords } from "./quotedWords.ts";

describe("notedWords", () => {
  it("drops the quote marks someone typed around the whole note", () => {
    expect(notedWords(' "Moving to Slack." ')).toBe("Moving to Slack.");
    expect(notedWords("“Moving to Slack”")).toBe("Moving to Slack");
  });

  it("keeps marks that aren't around all of it", () => {
    expect(notedWords("“Slow” and “flaky”")).toBe("“Slow” and “flaky”");
    expect(notedWords("It's the hosts'")).toBe("It's the hosts'");
    expect(notedWords('"')).toBe('"');
  });

  it("keeps the line breaks", () => {
    expect(notedWords("Moving hosts.\nBack Monday.")).toBe("Moving hosts.\nBack Monday.");
  });
});

describe("inlineQuote", () => {
  it("quotes a note on one line", () => {
    expect(inlineQuote("Moving hosts.\n\nBack Monday.")).toBe("“Moving hosts. Back Monday.”");
  });

  it("puts a quote inside it in single marks", () => {
    expect(inlineQuote('Ada said "wait" and “not yet”')).toBe("“Ada said ‘wait’ and ‘not yet’”");
  });
});
