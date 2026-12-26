import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { useState } from "react";
import { FateClient } from "react-fate";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { createAnsweredFate } from "../fate/answer-fate";
import { useSearchLog } from "./use-search-log";

const READ_MS = 2000;

const SearchBox = ({ isAnswered }: { isAnswered: boolean }) => {
  const [words, setWords] = useState("");
  const { onFocus, onBlur, onPick } = useSearchLog({ words, resultCount: 3, isAnswered });

  return (
    <>
      <input
        aria-label="Search"
        value={words}
        onChange={(event) => setWords(event.currentTarget.value)}
        onFocus={onFocus}
        onBlur={onBlur}
      />
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          onPick({ kind: "page", id: "/files" });
          setWords("");
        }}
      >
        Open
      </button>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onPick({ kind: "page", id: "/files" })}
      >
        Open in a new tab
      </button>
    </>
  );
};

const drawSearch = ({ isAnswered = true } = {}) => {
  const logged: Array<unknown> = [];
  const fate = createAnsweredFate({
    "search.log": (input) => {
      logged.push(input);

      return { id: logged.length };
    },
  });

  renderInBrowser(
    <FateClient client={fate}>
      <SearchBox isAnswered={isAnswered} />
    </FateClient>,
  );

  return logged;
};

const type = async (words: string) => await page.getByLabelText("Search").fill(words);

const leave = () => page.getByLabelText("Search").element().blur();

const read = async () =>
  await new Promise((resolve) => {
    setTimeout(resolve, READ_MS + 100);
  });

describe("useSearchLog", () => {
  it("logs what was picked once, and not the words typed on the way", async () => {
    const logged = drawSearch();

    await type("li");
    await type("lift");
    await page.getByRole("button", { name: "Open", exact: true }).click();
    leave();

    await vi.waitFor(() =>
      expect(logged).toEqual([
        { query: "lift", resultCount: 3, picked: { kind: "page", id: "/files" } },
      ]),
    );
  });

  it("logs a search whose results were read and led nowhere, when the words change or the box is left", async () => {
    const logged = drawSearch();

    await type("orchids");
    await read();
    expect(logged).toEqual([]);

    await type("gate");
    await read();
    leave();

    await vi.waitFor(() =>
      expect(logged).toEqual([
        { query: "orchids", resultCount: 3, picked: null },
        { query: "gate", resultCount: 3, picked: null },
      ]),
    );
  });

  it("logs a search that was left early and read once the box was used again", async () => {
    const logged = drawSearch();

    await type("orchids");
    leave();
    await page.getByLabelText("Search").click();
    await read();
    leave();

    await vi.waitFor(() =>
      expect(logged).toEqual([{ query: "orchids", resultCount: 3, picked: null }]),
    );
  });

  it("logs a search once when its results opened in new tabs and the box is used again", async () => {
    const logged = drawSearch();

    await type("lift");
    await page.getByRole("button", { name: "Open in a new tab" }).click();
    await page.getByRole("button", { name: "Open in a new tab" }).click();
    leave();
    await page.getByLabelText("Search").click();
    await read();
    leave();
    await type("gate");
    await page.getByRole("button", { name: "Open", exact: true }).click();

    const picked = { kind: "page", id: "/files" };

    await vi.waitFor(() =>
      expect(logged).toEqual([
        { query: "lift", resultCount: 3, picked },
        { query: "gate", resultCount: 3, picked },
      ]),
    );
  });

  it("logs nothing before the search has answered, when the count would be wrong", async () => {
    const logged = drawSearch({ isAnswered: false });

    await type("lift");
    await read();
    await page.getByRole("button", { name: "Open", exact: true }).click();
    await read();

    expect(logged).toEqual([]);
  });
});
