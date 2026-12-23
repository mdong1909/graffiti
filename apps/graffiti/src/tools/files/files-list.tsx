import { usePhone } from "@graffiti/client/phone.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { Box, CloseButton, Stack, TextInput, Title } from "@mantine/core";
import { FolderIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { COLUMNS, getSortBy, PHONE_COLUMNS } from "./contract-columns";
import { ContractPanel } from "./contract-panel";
import { EditContractDialog } from "./edit-contract-dialog";
import { EndContractDialog } from "./end-contract-dialog";
import { matchesWords } from "./matches-words";
import type { FiledContract } from "./views";

type FilesListProps = {
  contracts: ReadonlyArray<FiledContract>;
  /** The areas of work a contract can be given. */
  areas: ReadonlyArray<string>;
};

/** Every signed contract, to search and sort. A row opens its PDF beside the table. */
export const FilesList = ({ contracts, areas }: FilesListProps) => {
  const isPhone = usePhone() === true;

  const [words, setWords] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "signedOn", isDescending: true });
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"edit" | "end" | null>(null);

  const found = sortRows(
    contracts.filter((contract) => matchesWords(contract, words)),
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

  return (
    <Box maw={1280} mx="auto" px={{ base: "md", sm: "xl" }}>
      <Stack gap="lg">
        <Title order={1}>Files</Title>

        <TextInput
          aria-label="Search files"
          placeholder="Search files"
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
              {contracts.length === 0 && (
                <EmptyNote icon={FolderIcon}>
                  Contracts appear here once everyone has signed them
                </EmptyNote>
              )}
              {contracts.length > 0 && found.length === 0 && (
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
          onPrevious={previous && (() => setOpenId(previous.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {open && dialog === "edit" && (
        <EditContractDialog
          contract={open}
          areas={areas}
          vendors={[...new Set(contracts.flatMap(({ vendor }) => vendor ?? []))].toSorted()}
          onClose={() => setDialog(null)}
        />
      )}

      {open && dialog === "end" && (
        <EndContractDialog contract={open} onClose={() => setDialog(null)} />
      )}
    </Box>
  );
};
