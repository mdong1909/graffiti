import type { TDropdownFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { matchesSearch } from "@graffiti/ui/lib/search-match";
import {
  SearchDialog,
  SearchEmpty,
  SearchGroup,
  SearchList,
  SearchOption,
} from "@graffiti/ui/primitives/search-list";
import { useState } from "react";
import { createCallable } from "react-call";

export type SignFieldDropdownDialogProps = {
  fieldMeta: TDropdownFieldMeta;
};

export const SignFieldDropdownDialog = createCallable<SignFieldDropdownDialogProps, string | null>(
  ({ call, fieldMeta }) => {
    const [query, setQuery] = useState("");

    const values = fieldMeta.values?.map((value) => value.value) ?? [];
    const shownValues = values.filter((value) => matchesSearch(query, [value]));

    return (
      <SearchDialog
        label="Select an option"
        open={true}
        onOpenChange={(open) => (!open ? call.end(null) : null)}
      >
        <SearchList
          size="lg"
          label="Select an option"
          placeholder="Select an option"
          query={query}
          onQueryChange={setQuery}
          onOptionSubmit={(value) => call.end(value)}
          onEscape={() => call.end(null)}
        >
          {shownValues.length === 0 ? (
            <SearchEmpty>No results found.</SearchEmpty>
          ) : (
            <SearchGroup label="Options">
              {shownValues.map((value) => (
                <SearchOption key={value} value={value}>
                  {value}
                </SearchOption>
              ))}
            </SearchGroup>
          )}
        </SearchList>
      </SearchDialog>
    );
  },
);
