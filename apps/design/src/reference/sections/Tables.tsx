import { Paper, Stack, Table } from "@mantine/core";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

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

/** Mantine's Table, for rows of facts and dense comparisons. */
export function Tables() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Tables"
        description="Rows of facts and dense comparisons, as Mantine draws them."
        entries={["Table"]}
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
    </Stack>
  );
}
