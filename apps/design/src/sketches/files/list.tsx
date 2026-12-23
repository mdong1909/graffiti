import { usePhone } from "@graffiti/client/phone.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { Box, CloseButton, Stack, TextInput, Title } from "@mantine/core";
import { FlagCheckeredIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import {
  AREA,
  ENDS,
  getSortBy,
  NAME,
  NAME_AND_VENDOR,
  SIGNED,
  STATUS,
  VENDOR,
} from "./parts/contract-columns";
import { ContractPanel } from "./parts/contract-panel";
import { EditContractDialog } from "./parts/edit-contract-dialog";
import { AREAS, FILED_CONTRACTS } from "./parts/filed-contracts";
import type { FiledContract } from "./parts/filed-contracts";
import { matchesWords } from "./parts/matches-words";
import { usePdfText } from "./parts/use-pdf-text";

export const sketch: SketchInfo = {
  title: "Files list",
  summary:
    "Every signed contract in one table, with one search over everything in it and inside the PDFs. A row opens its PDF in a panel beside the table, with its details on a second tab. A click outside closes it, and another row changes what’s in it.",
  tradeOff:
    "Nothing to learn but a search box, though there is no list of the contracts that need checking.",
  status: "approved",
  order: 1,
};

export const Sketch = () => {
  const isPhone = usePhone() === true;
  const pdfText = usePdfText(FILED_CONTRACTS);

  const [contracts, setContracts] = useState(FILED_CONTRACTS);
  const [words, setWords] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "signedOn", isDescending: true });
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"edit" | "end" | null>(null);

  const found = sortRows(
    contracts.filter((contract) => matchesWords(contract, pdfText.get(contract.id) ?? "", words)),
    getSortBy(sort.key),
    sort.isDescending,
  );
  const pages = useTablePages(found.length);

  const open = contracts.find(({ id }) => id === openId);
  const openIndex = found.findIndex(({ id }) => id === openId);
  // Not behind a dialog, where the arrow keys would change which contract it is about.
  const canStep = dialog === null && openIndex !== -1;
  const previous = canStep ? found[openIndex - 1] : undefined;
  const next = canStep ? found[openIndex + 1] : undefined;

  const onChange = (id: string, changes: Partial<FiledContract>) =>
    setContracts((all) => all.map((each) => (each.id === id ? { ...each, ...changes } : each)));

  return (
    <Box p={{ base: "md", sm: "xl" }}>
      <Stack gap="lg">
        <Title order={1}>Files</Title>

        <TextInput
          aria-label="Search files"
          placeholder="Search anything, even inside PDFs"
          maw={480}
          leftSection={<MagnifyingGlassIcon size={16} />}
          rightSection={
            words && (
              <CloseButton size="sm" aria-label="Clear search" onClick={() => setWords("")} />
            )
          }
          value={words}
          onChange={(event) => setWords(event.currentTarget.value)}
        />

        <DataTable
          label="Files"
          columns={isPhone ? PHONE_COLUMNS : COLUMNS}
          rows={found.slice((pages.page - 1) * pages.perPage, pages.page * pages.perPage)}
          getName={({ name }) => name}
          sort={sort}
          onSortChange={setSort}
          openId={openId}
          onOpen={(id) => setOpenId(id === openId ? null : id)}
          footer={
            <>
              {found.length === 0 && (
                <EmptyNote icon={MagnifyingGlassIcon}>Nothing matches “{words.trim()}”</EmptyNote>
              )}
              <TablePages {...pages} />
            </>
          }
        />
      </Stack>

      {open && (
        <ContractPanel
          contract={open}
          isBehindDialog={dialog !== null}
          onEdit={() => setDialog("edit")}
          onEnd={() => setDialog("end")}
          onChange={(changes) => onChange(open.id, changes)}
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {open && dialog === "edit" && (
        <EditContractDialog
          contract={open}
          areas={[...new Set([...AREAS, ...contracts.map(({ area }) => area)])]}
          vendors={[...new Set(contracts.flatMap(({ vendor }) => vendor ?? []))].toSorted()}
          onSave={(changes) => {
            onChange(open.id, changes);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {open && dialog === "end" && (
        <ConfirmModal
          opened
          onClose={() => setDialog(null)}
          icon={FlagCheckeredIcon}
          title="Mark this contract ended?"
          action="Mark ended"
          onConfirm={async () => {
            onChange(open.id, { endedBy: "You" });
          }}
        >
          {open.name} moves to Ended from today. Its file stays here.
        </ConfirmModal>
      )}
    </Box>
  );
};

const COLUMNS = [NAME, STATUS, VENDOR, AREA, SIGNED, ENDS];
const PHONE_COLUMNS = [NAME_AND_VENDOR, STATUS];
