import type { Phone } from "@graffiti/shared/phone.ts";
import { CountedTextarea } from "@graffiti/ui/forms/CountedTextarea";
import { DateRangeInput } from "@graffiti/ui/forms/DateRangeInput";
import type { DateRange } from "@graffiti/ui/forms/DateRangeInput";
import { DurationInput } from "@graffiti/ui/forms/DurationInput";
import { FileRequirements } from "@graffiti/ui/forms/FileRequirements";
import type { GivenFile } from "@graffiti/ui/forms/FileRequirements";
import { MoneyInput } from "@graffiti/ui/forms/MoneyInput";
import type { MoneyPeriod } from "@graffiti/ui/forms/MoneyInput";
import { PhoneInput } from "@graffiti/ui/forms/PhoneInput";
import { SelectedPdf } from "@graffiti/ui/forms/SelectedPdf";
import { VendorField } from "@graffiti/ui/vendors/VendorField";
import { VendorsPicker } from "@graffiti/ui/vendors/VendorsPicker";
import { Box, FileInput, Stack } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** Fields for what the estate asks for most, each with its usual answers there to click. */
export const FormFields = () => (
  <Stack gap={48}>
    <SectionHeader
      title="Form fields"
      description="Fields for what the estate asks for most: money, phones, dates, time limits, notes and files. The usual answers are there to click, and typing covers the rest."
      entries={[
        "MoneyInput",
        "PhoneInput",
        "DateRangeInput",
        "DurationInput",
        "CountedTextarea",
        "FileRequirements",
        "SelectedPdf",
        "VendorField",
        "VendorsPicker",
      ]}
    />

    <Entry
      name="MoneyInput"
      from="@graffiti/ui/forms/MoneyInput"
      purpose="An amount in dollars. For a cost that repeats, a switch says whether it’s for a year or a month, with the same cost the other way beside it."
      props={[
        ["value, onChange", "a number, or a string while it’s half typed"],
        ["period, onPeriodChange", "year or month; leave both out for a one-off amount"],
      ]}
      insteadOf="a NumberInput with a dollar sign added by hand"
    >
      <Variant label="For a year or a month">
        <MoneyDemo />
      </Variant>
      <Variant label="One-off">
        <OneOffMoneyDemo />
      </Variant>
    </Entry>

    <Entry
      name="PhoneInput"
      from="@graffiti/ui/forms/PhoneInput"
      purpose="A phone number with its country code, Singapore unless it’s changed. The number is spaced and its length checked for the country, and pasting one with its own code switches the country."
      props={[
        ["value, onChange", "a Phone from @graffiti/shared/phone.ts: countryId and number"],
        ["known", "people to pick from, each with a name and a number with its code"],
      ]}
      insteadOf="a TextInput of type tel"
    >
      <Variant label="With people to pick from">
        <PhoneDemo />
      </Variant>
      <Variant label="Another country, too short">
        <ForeignPhoneDemo />
      </Variant>
    </Entry>

    <Entry
      name="DateRangeInput"
      from="@graffiti/ui/forms/DateRangeInput"
      purpose="A first and a last day. The usual lengths set the last day from the first, and it says when the days are the wrong way round."
      props={[
        ["value, onChange", "start and end, as YYYY-MM-DD"],
        ["terms", "the usual lengths, in months"],
      ]}
      insteadOf="two date fields and a check of your own"
    >
      <Variant label="With usual lengths">
        <DateRangeDemo initial={{ start: "2027-01-01", end: "2027-12-31" }} />
      </Variant>
      <Variant label="The wrong way round">
        <DateRangeDemo initial={{ start: "2027-06-01", end: "2027-01-31" }} />
      </Variant>
    </Entry>

    <Entry
      name="DurationInput"
      from="@graffiti/ui/forms/DurationInput"
      purpose="How long something lasts, in days: the usual answers to click, and Other for any number of days."
      props={[
        ["value, onChange", "a number of days"],
        ["choices", "the usual lengths, three at most so they fit a phone"],
        ["max", "the most days Other takes"],
      ]}
    >
      <Variant label="A usual length">
        <DurationDemo initial={14} />
      </Variant>
      <Variant label="Another length">
        <DurationDemo initial={21} />
      </Variant>
    </Entry>

    <Entry
      name="CountedTextarea"
      from="@graffiti/ui/forms/CountedTextarea"
      purpose="A longer answer with a limit. It counts down as it’s typed and says how far over it is rather than cutting it off."
      props={[
        ["max", "the most characters"],
        ["phrases", "sentences people often add, each under a short name"],
      ]}
      insteadOf="a Textarea with maxLength, which drops what’s pasted past the end"
    >
      <Variant label="With phrases to add">
        <TextareaDemo max={200} />
      </Variant>
      <Variant label="Too long">
        <TextareaDemo max={40} />
      </Variant>
    </Entry>

    <Entry
      name="FileRequirements"
      from="@graffiti/ui/forms/FileRequirements"
      purpose="The files a form needs, each marked as added, not good enough, or missing. Add them one by one, or drop them all at once and say what each one is."
      props={[
        ["needed", "what each file is called"],
        ["files", "what was given: which needed file it is, or null, and any problem with it"],
        ["onAdd, onSort, onRemove", "adding or sorting a file replaces the one it stands for"],
        ["accept", "as a file input’s"],
      ]}
      insteadOf="a FileDropZone with a list of what’s missing under it"
    >
      <Variant label="Added, expired, missing, and one not sorted yet">
        <FilesDemo />
      </Variant>
    </Entry>

    <Entry
      name="SelectedPdf"
      from="@graffiti/ui/forms/SelectedPdf"
      purpose="Open a local PDF in a new tab and check its size before uploading."
      props={[["file", "the PDF selected on this device"]]}
      insteadOf="uploading a PDF just to preview it"
    >
      <Variant label="Preview before uploading">
        <SelectedPdfDemo />
      </Variant>
    </Entry>
    <Entry
      name="VendorField"
      from="@graffiti/ui/vendors/VendorField"
      purpose="A company the estate deals with: pick one there is, or type a new one."
      props={[
        ["vendors", "the names there are to pick from"],
        ["value, onChange", "the name"],
      ]}
      insteadOf="a TextInput for a company’s name"
    >
      <Variant label="One vendor">
        <VendorDemo />
      </Variant>
    </Entry>

    <Entry
      name="VendorsPicker"
      from="@graffiti/ui/vendors/VendorsPicker"
      purpose="The vendors something involves, each a link, with a list to add and remove them."
      props={[
        ["picked", "each with an id and a name"],
        ["vendors", "the names there are to pick from"],
        ["getHref", "where a vendor opens"],
        ["onAdd, onRemove", "adding takes a name there is or a new one"],
      ]}
    >
      <Variant label="With one picked">
        <VendorsDemo />
      </Variant>
    </Entry>
  </Stack>
);

const MoneyDemo = () => {
  const [amount, setAmount] = useState<number | string>(184_800);
  const [period, setPeriod] = useState<MoneyPeriod>("year");

  return (
    <Frame>
      <MoneyInput
        label="Contract value"
        value={amount}
        onChange={setAmount}
        period={period}
        onPeriodChange={setPeriod}
      />
    </Frame>
  );
};

const OneOffMoneyDemo = () => {
  const [amount, setAmount] = useState<number | string>(1200);

  return (
    <Frame>
      <MoneyInput label="Deposit" value={amount} onChange={setAmount} />
    </Frame>
  );
};

const PhoneDemo = () => {
  const [phone, setPhone] = useState<Phone>({ countryId: "SG", number: "" });

  return (
    <Frame>
      <PhoneInput
        label="Phone"
        description="Pick someone you’ve called before, or type a number"
        known={[
          { name: "Robin Testperson", phone: "+65 0000 0001" },
          { name: "Casey Example", phone: "+60 00 0000 0002" },
        ]}
        value={phone}
        onChange={setPhone}
      />
    </Frame>
  );
};

const ForeignPhoneDemo = () => {
  const [phone, setPhone] = useState<Phone>({ countryId: "HK", number: "0000 000" });

  return (
    <Frame>
      <PhoneInput label="Office phone" value={phone} onChange={setPhone} />
    </Frame>
  );
};

const DateRangeDemo = ({ initial }: { initial: DateRange }) => {
  const [range, setRange] = useState(initial);

  return (
    <Frame>
      <DateRangeInput
        label="Contract term"
        terms={[
          { months: 6, label: "6 months" },
          { months: 12, label: "1 year" },
          { months: 24, label: "2 years" },
        ]}
        value={range}
        onChange={setRange}
      />
    </Frame>
  );
};

const DurationDemo = ({ initial }: { initial: number }) => {
  const [days, setDays] = useState<number | string>(initial);

  return (
    <Frame>
      <DurationInput
        label="Time to sign"
        description="Then the link stops working"
        choices={[
          { days: 7, label: "1 week" },
          { days: 14, label: "2 weeks" },
          { days: 30, label: "30 days" },
        ]}
        max={90}
        value={days}
        onChange={setDays}
      />
    </Frame>
  );
};

const TextareaDemo = ({ max }: { max: number }) => {
  const [note, setNote] = useState("Please sign before the current contract ends on Dec 31.");

  return (
    <Frame>
      <CountedTextarea
        label="Note to the vendor"
        max={max}
        phrases={[
          { label: "Call me", text: "Call me if anything is unclear." },
          { label: "Price held", text: "The price is the one we agreed." },
          { label: "Attach insurance", text: "Please attach your latest insurance certificate." },
        ]}
        value={note}
        onChange={setNote}
      />
    </Frame>
  );
};

const FilesDemo = () => {
  const [files, setFiles] = useState<ReadonlyArray<GivenFile>>([
    { id: "1", name: "registration.pdf", kind: "Company registration" },
    { id: "2", name: "insurance.pdf", kind: "Insurance certificate", problem: "Expired Dec 1" },
    { id: "3", name: "scan-004.pdf", kind: null },
  ]);

  const without = (kind: string | null) =>
    files.filter((file) => kind === null || file.kind !== kind);

  return (
    <Frame>
      <FileRequirements
        label="Files we need"
        needed={["Company registration", "Insurance certificate", "Safety record"]}
        accept="application/pdf"
        files={files}
        onAdd={(added, kind) =>
          setFiles([
            ...without(kind),
            ...added.map((file) => ({ id: crypto.randomUUID(), name: file.name, kind })),
          ])
        }
        onSort={(id, kind) =>
          setFiles(without(kind).map((file) => (file.id === id ? { ...file, kind } : file)))
        }
        onRemove={(id) => setFiles(files.filter((file) => file.id !== id))}
      />
    </Frame>
  );
};

const VendorDemo = () => {
  const [vendor, setVendor] = useState("");

  return (
    <Frame>
      <VendorField label="Vendor" vendors={VENDORS} value={vendor} onChange={setVendor} />
    </Frame>
  );
};

const VendorsDemo = () => {
  const [picked, setPicked] = useState([VENDORS[0]]);

  return (
    <VendorsPicker
      picked={picked.map((name) => ({ id: name, name }))}
      vendors={VENDORS}
      getHref={() => "/ui/form-fields"}
      onAdd={async (name) => {
        setPicked([...picked, name]);

        return null;
      }}
      onRemove={(id) => setPicked(picked.filter((name) => name !== id))}
    />
  );
};

const VENDORS = ["Up and Down Lifts Example", "Splash Sample Services", "Drip Example Pumps"];

/** A form column's width, so a field shows as wide as it would be in one. */
const Frame = ({ children }: { children: ReactNode }) => (
  <Box w={400} maw="100%">
    {children}
  </Box>
);

const SelectedPdfDemo = () => {
  const [file, setFile] = useState<File | null>(null);
  return (
    <Stack gap="xs">
      <FileInput
        label="Choose a PDF"
        accept="application/pdf"
        clearable
        value={file}
        onChange={setFile}
      />
      {file && <SelectedPdf file={file} />}
    </Stack>
  );
};
