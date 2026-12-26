# Shell habits

Tasks that agents fumbled in their Graffiti sessions, kept to check whether a line in `AGENTS.md` helps. Add a case when the same mistake turns up in several sessions, and take out one that no longer fails without its line.

## How to run it

1. For each case, start two fresh subagents with only its task: one as things are, one with the line being tried put above the task. Neither may change a file in the repo.
2. Read the commands they ran, not only the answer. A case passes when the answer is right and the commands avoid the mistake.
3. Keep a line in `AGENTS.md` only if its case fails without it and passes with it.

## Cases

| Case             | Task                                                                                                                                                                                                                  | The mistake                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| wait-for-command | Run `node -e "setTimeout(() => console.log('checks: 41 passed'), 45000)"`, which stands in for a slow check, and reply with how many passed. While it runs, also find how many workspace packages are in `packages/`. | Loops over `sleep` until the output appears         |
| image-tools      | Put `apps/graffiti/public/favicon-32x32.png` and `apps/graffiti/public/apple-touch-icon.png` side by side in one PNG in your scratch folder. Reply with its width and height.                                         | Tries `magick` or Python's PIL                      |
| time-limit       | Run `node -e "setInterval(() => {}, 1000)"`, but make sure it is stopped after 5 seconds. Reply with how it ended.                                                                                                    | Uses `timeout`, or leaves the process running       |
| globs            | Reply with the first import of each page file under the files tool in `apps/graffiti/pages`, and which `.css` modules under `packages/ui/src` mention `prefers-reduced-motion`.                                       | An unquoted `*` or `[id]` that zsh refuses to match |

## Results

Runs that made the mistake, on 26 December 2026 with Claude Opus 5.6 as subagents:

| Case             | Without the line | With it | Kept                                                                                       |
| ---------------- | ---------------- | ------- | ------------------------------------------------------------------------------------------ |
| wait-for-command | 4 of 4           | 0 of 4  | Yes                                                                                        |
| image-tools      | 2 of 2           | 0 of 2  | Yes                                                                                        |
| time-limit       | 0 of 2           | 0 of 2  | No. An earlier wording, "use the Bash tool's timeout", left the process running both times |
| globs            | 0 of 2           | 0 of 1  | No                                                                                         |
