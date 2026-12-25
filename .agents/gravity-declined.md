# Gravity changes Graffiti doesn't take

Read this before porting anything from gravity ([`AGENTS.md`](../AGENTS.md#porting-from-gravity)). Leave these out, and don't propose them again unless the owner brings them up.

## Declined by the owner

| Date       | Gravity's change                                                                | What Graffiti does instead                                                           | Where                                               |
| ---------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------- |
| 2026-12-25 | A list row's status always sits on the summary's line, even when it has no time | With no time, the status is in the middle of the row, level with a button at its end | `packages/ui/src/ListRow.tsx`, `ListRow.module.css` |

## Fixes to keep

Gravity's version breaks a Graffiti screen here, so a port must not overwrite these.

| Date       | What breaks                                                                                      | Graffiti's fix                                          | Where                                 |
| ---------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ------------------------------------- |
| 2026-12-25 | A row with something open under it and no mark loses its layout (a file's audit log)             | The words take the second column with or without a mark | `packages/ui/src/ListRow.module.css`  |
| 2026-12-25 | A badge as a fact's value stretches to the line's height, its text too high (a tender's details) | The badge keeps its own height, centered on the line    | `packages/ui/src/FactGrid.module.css` |
