import { DayGrid } from "@graffiti/ui/tables/DayGrid";
import { SaveNote } from "@graffiti/ui/tables/SaveNote";
import { SelectionBar } from "@graffiti/ui/tables/SelectionBar";
import { TableFrame } from "@graffiti/ui/tables/TableFrame";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { Button, Paper, Stack, Table } from "@mantine/core";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";
import { ATTENDANCE, DAYS } from "./tableData.ts";
import { EntryGridDemo, GroupedDemo, RegisterDemo, RowDetailsDemo } from "./TableDemos.tsx";

const BINDINGS = [
  ["DB", "D1", "184,204", "38 ms"],
  ["UPLOADS", "R2", "9,412", "112 ms"],
  ["SESSIONS", "KV", "1,204,881", "6 ms"],
  ["JOBS", "Queue", "48,019", "21 ms"],
] as const;

const FACTS = [
  ["Owner", "Example Team"],
  ["Tier", "Tier 2"],
  ["Repository", "example.com/example/example-service"],
] as const;

/** Tables to compare, act on and fill in, from Mantine's own to the ones made for a job. */
export function Tables() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Tables"
        description="Lists to compare, act on and fill in. DataTable suits most; Mantine’s own Table is for a few plain facts."
        entries={[
          "Table",
          "DataTable",
          "SelectionBar",
          "TablePages",
          "GroupedTable",
          "RowDetails",
          "EntryGrid",
          "SaveNote",
          "DayGrid",
          "TableFrame",
        ]}
      />

      <Entry
        name="Table"
        from="@mantine/core"
        purpose="Columns to compare across rows. Numbers are right-aligned in mono, and a table wider than a phone scrolls inside Table.ScrollContainer rather than running past the page. A list of things to open is a RowList instead."
        props={[
          ["fz", "xs in dense tables, sm elsewhere"],
          ["verticalSpacing", "4 or 6"],
          ["highlightOnHover", "when rows are compared one by one"],
          ["withRowBorders", "false for label and value pairs"],
          ["Table.ScrollContainer minWidth", "the narrowest it still reads"],
        ]}
        insteadOf="a grid of Groups lined up by hand"
        wide
      >
        <Variant label="Columns to compare, in a card">
          <Paper withBorder radius="lg" style={{ overflow: "hidden" }}>
            <Table.ScrollContainer minWidth={420}>
              <Table fz="sm" highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Binding</Table.Th>
                    <Table.Th>Type</Table.Th>
                    <Table.Th ta="right">Requests</Table.Th>
                    <Table.Th ta="right">p99</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {BINDINGS.map(([name, type, requests, latency]) => (
                    <Table.Tr key={name}>
                      <Table.Td ff="monospace">{name}</Table.Td>
                      <Table.Td>{type}</Table.Td>
                      <Table.Td ta="right" ff="monospace">
                        {requests}
                      </Table.Td>
                      <Table.Td ta="right" ff="monospace">
                        {latency}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        </Variant>
        <Variant label="Label and value, without rules">
          <Table fz="sm" verticalSpacing={6} withRowBorders={false} maw={480}>
            <Table.Tbody>
              {FACTS.map(([label, value]) => (
                <Table.Tr key={label}>
                  <Table.Td c="dimmed" w={120}>
                    {label}
                  </Table.Td>
                  <Table.Td style={{ overflowWrap: "anywhere" }}>{value}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Variant>
      </Entry>

      <Entry
        name="DataTable"
        from="@graffiti/ui/tables/DataTable"
        purpose="A list to search, sort, page through and act on. The first column names the row and stays put while a phone scrolls the rest. The caller sorts (sortRows) and pages (useTablePages) the rows, or asks the server for them."
        props={[
          [
            "columns",
            "each with a label and render; isNumber lines up on the right, isSortable sorts by its heading; width keeps it that wide whatever it holds, cutting what doesn’t fit, on all but the one that takes the rest",
          ],
          ["sort, onSortChange", "the column it’s sorted by, and which way"],
          ["selectedIds, onSelectedChange", "adds a checkbox to each row"],
          [
            "openId, onOpen",
            "a row opens its RowDetails; a button or field in a cell keeps its own click",
          ],
          ["isLinked", "a click anywhere on a row follows the link in its first column"],
          ["footer", "an EmptyNote, a SelectionBar, then TablePages"],
        ]}
        insteadOf="a Table with sorting and checkboxes of its own"
        wide
      >
        <Variant label="With search, picked rows and pages">
          <RegisterDemo />
        </Variant>
      </Entry>

      <Entry
        name="SelectionBar"
        from="@graffiti/ui/tables/SelectionBar"
        purpose="What the picked rows add up to and what can be done with them, in a DataTable’s footer. It draws nothing while none are picked."
        wide
      >
        <Variant label="Two rows picked">
          <SelectionBar count={2} note="$82,800 a year" onClear={() => {}}>
            <Button size="compact-sm" variant="default">
              Reassign
            </Button>
            <Button size="compact-sm" variant="default">
              Export
            </Button>
          </SelectionBar>
        </Variant>
      </Entry>

      <Entry
        name="TablePages"
        from="@graffiti/ui/tables/TablePages"
        purpose="How many rows show at once and which page of them, last in a DataTable’s footer. useTablePages holds both for a list that’s all in the browser."
        wide
      >
        <Variant label="On its own">
          <PagesDemo />
        </Variant>
      </Entry>

      <Entry
        name="GroupedTable"
        from="@graffiti/ui/tables/GroupedTable"
        purpose="Rows folded under what they share, each group with its count and total, to show where the money or the work sits. It takes a DataTable’s columns, but doesn’t sort."
        props={[["groups", "each with a name, its rows and what they add up to"]]}
        wide
      >
        <Variant label="Grouped by a choice above it">
          <GroupedDemo />
        </Variant>
      </Entry>

      <Entry
        name="RowDetails"
        from="@graffiti/ui/tables/RowDetails"
        purpose="What’s known about the row that’s open: a drawer over the page’s right edge, or a panel along the bottom on a phone. The table keeps its width and still works behind it. Put it right after the table."
        props={[
          ["facts", "in groups, the main ones first"],
          ["action", "the way to the row’s own page"],
          ["onPrevious, onNext", "the rows above and below; leave one out where there’s none"],
        ]}
        insteadOf="a dialog, or a side panel that squeezes the table"
        wide
      >
        <Variant label="Open a row, with long names cut short">
          <RowDetailsDemo />
        </Variant>
      </Entry>

      <Entry
        name="EntryGrid"
        from="@graffiti/ui/tables/EntryGrid"
        purpose="Many numbers typed in one go, like a price schedule. Arrows and Enter move between lines, and cells copied from a spreadsheet paste in. It saves as you type and leaves out cells that aren’t numbers."
        props={[
          ["columns", "isNumber marks what isn’t one"],
          ["lines, onChange", "cells as typed; read them with parseAmount"],
          ["result", "what each line comes to"],
          ["totals", "what they all come to"],
          ["saveState", "saved, saving or failed"],
        ]}
        insteadOf="an EntryList for more than a few lines of numbers"
        wide
      >
        <Variant label="With a cell to fix and one still empty">
          <EntryGridDemo />
        </Variant>
      </Entry>

      <Entry
        name="SaveNote"
        from="@graffiti/ui/tables/SaveNote"
        purpose="Whether what’s being typed has been saved, on a page that saves as you go."
      >
        <Variant label="Saved">
          <SaveNote state="saved" />
        </Variant>
        <Variant label="Saving">
          <SaveNote state="saving" />
        </Variant>
        <Variant label="Failed">
          <SaveNote state="failed" />
        </Variant>
      </Entry>

      <Entry
        name="DayGrid"
        from="@graffiti/ui/tables/DayGrid"
        purpose="Who came in on which day. A normal day is only a dot, so late, absent and leave stand out. The times show on hover and tap."
        props={[
          ["days", "each as YYYY-MM-DD; weekends are shaded"],
          ["people", "each with one mark a day, null for a day off"],
        ]}
        wide
      >
        <Variant label="Two weeks">
          <DayGrid label="Attendance" days={DAYS} people={ATTENDANCE} />
        </Variant>
      </Entry>

      <Entry
        name="TableFrame"
        from="@graffiti/ui/tables/TableFrame"
        purpose="The card and lines every table here has, for one none of them fit. A wide table scrolls inside it, and on a phone it runs edge to edge. TableBar is a line along its bottom."
        props={[
          ["minWidth", "the narrowest it still reads"],
          ["footer", "under the rows, never scrolled away"],
        ]}
        wide
      >
        <Variant label="Around plain rows">
          <TableFrame label="Bindings">
            <Table.Tbody>
              {BINDINGS.map(([name, type, requests]) => (
                <Table.Tr key={name}>
                  <Table.Td>{name}</Table.Td>
                  <Table.Td>{type}</Table.Td>
                  <Table.Td ta="right">{requests}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </TableFrame>
        </Variant>
      </Entry>
    </Stack>
  );
}

const PagesDemo = () => <TablePages {...useTablePages(64)} />;
