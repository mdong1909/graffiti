import { FormRow } from "@graffiti/ui/FormRow";
import { AnswerReview } from "@graffiti/ui/forms/AnswerReview";
import { EntryList } from "@graffiti/ui/forms/EntryList";
import { FieldGroup } from "@graffiti/ui/forms/FieldGroup";
import { focusField, FormBar } from "@graffiti/ui/forms/FormBar";
import type { FormProblem } from "@graffiti/ui/forms/FormBar";
import { FormSteps } from "@graffiti/ui/forms/FormSteps";
import { RecordRow } from "@graffiti/ui/forms/RecordRow";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import {
  Box,
  Button,
  Checkbox,
  NumberInput,
  Select,
  Stack,
  Switch,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** What a form that fills a page is made of: long ones, ones in steps, lists of people, and records. */
export const FormParts = () => (
  <Stack gap={48}>
    <SectionHeader
      title="Form parts"
      description="What a form that fills a page is made of. A long one is Sections of FieldGroups with a FormBar; a short one people rarely fill in is FormSteps; a record that’s mostly read is RecordRows."
      entries={["FieldGroup", "FormBar", "FormSteps", "AnswerReview", "EntryList", "RecordRow"]}
    />

    <Entry
      name="FieldGroup"
      from="@graffiti/ui/forms/FieldGroup"
      purpose="Fields with their labels above them, spaced and inset in a Section card. FormRows (a switch, a short number) go in the card directly."
      props={[["isPair", "two fields side by side where there’s room"]]}
      insteadOf="a Stack with padding of its own"
      wide
    >
      <Variant label="A group, and a pair">
        <Column>
          <Stack gap="md">
            <Section id="demo-group" title="The work" card>
              <FieldGroup>
                <TextInput label="Title" defaultValue="Housekeeping 2027" />
                <Textarea
                  label="What the vendor will do"
                  description="Vendors price from this, so list the areas and how often."
                  autosize
                  minRows={2}
                />
              </FieldGroup>
            </Section>
            <Section id="demo-pair" title="Dates" card>
              <FieldGroup isPair>
                <TextInput type="date" label="Opens" defaultValue="2027-01-04" />
                <TextInput type="date" label="Closes" defaultValue="2027-01-22" />
              </FieldGroup>
            </Section>
          </Stack>
        </Column>
      </Variant>
    </Entry>

    <Entry
      name="FormBar"
      from="@graffiti/ui/forms/FormBar"
      purpose="How a form is going and its buttons, in view while the form scrolls. When it can’t be sent, the bar counts what’s left to fix and goes to each field in turn. Put it last in the form."
      props={[
        ["status", "how it’s going, when nothing is wrong"],
        ["problems", "what to fix, each with its field’s name, in the fields’ order"],
        ["focusField(form, name)", "goes to the first problem when a send is refused"],
      ]}
      insteadOf="buttons at the bottom of a long form, or a list of errors at the top"
      wide
    >
      <Variant label="On a long form, counting the parts filled in">
        <Column>
          <LongFormDemo />
        </Column>
      </Variant>
      <Variant label="With problems to fix">
        <Column>
          <ProblemsDemo />
        </Column>
      </Variant>
    </Entry>

    <Entry
      name="FormSteps"
      from="@graffiti/ui/forms/FormSteps"
      purpose="A form asked one question group at a time, with a bar of how far along it is. End on a step that reads the answers back."
      props={[
        ["step, count", "the step shown, from 0, and how many there are"],
        ["title", "what the step asks"],
        ["action", "the main button, named for what it does on the last step"],
        ["onBack, onContinue", "go on only once this step’s answers are good"],
      ]}
      wide
    >
      <Variant label="Three questions and a check">
        <Column>
          <StepsDemo />
        </Column>
      </Variant>
    </Entry>

    <Entry
      name="AnswerReview"
      from="@graffiti/ui/forms/AnswerReview"
      purpose="Every answer read back before a form is sent, each with a way to change it. It’s the last step of FormSteps."
      props={[["answers", "each with its label, its value in words, and onChange"]]}
      wide
    >
      <Variant label="On its own">
        <Column>
          <AnswerReview
            answers={[
              { label: "Title", value: "Lift maintenance", onChange: () => {} },
              { label: "Last day for bids", value: "Jan 22, 2027", onChange: () => {} },
              { label: "Votes needed", value: "5 of 9", onChange: () => {} },
            ]}
          />
        </Column>
      </Variant>
    </Entry>

    <Entry
      name="EntryList"
      from="@graffiti/ui/forms/EntryList"
      purpose="Something asked for more than once, like who signs: each a row of open fields that can be moved or removed, with a button that adds another."
      props={[
        ["noun", "what one is, for the buttons’ names"],
        ["entries, onChange", "each with an id; onChange gives the new order"],
        ["columns", "the fields’ widths side by side; they stack on a phone"],
        ["isUnordered", "their order means nothing: no numbers, and none can be moved"],
        ["action", "another way to add them, beside the button"],
        ["min", "the fewest it can hold, 1 unless given"],
        ["max", "the most it can hold, no limit unless given"],
        ["note", "after the button that adds one"],
      ]}
      wide
    >
      <Variant label="People, two with an email to fix">
        <Column>
          <EntriesDemo />
        </Column>
      </Variant>
    </Entry>

    <Entry
      name="RecordRow"
      from="@graffiti/ui/forms/RecordRow"
      purpose="One line of a record that’s mostly read. It turns into its own small form when it’s changed, so nothing changes by accident. Enter saves and Escape cancels."
      props={[
        ["isOpen, onOpenChange", "keep one open at a time"],
        ["onSave", "resolves to an error message, or null once it worked"],
        ["isRequired", "it can’t be saved empty"],
      ]}
      insteadOf="a form that’s always open for a record people rarely change"
      wide
    >
      <Variant label="A vendor’s contact; the phone can’t be saved">
        <Column>
          <RecordDemo />
        </Column>
      </Variant>
    </Entry>
  </Stack>
);

const LongFormDemo = () => {
  const [title, setTitle] = useState("Housekeeping 2027");
  const [scope, setScope] = useState("");
  const [closesOn, setClosesOn] = useState("2027-01-22");
  const [votes, setVotes] = useState<number | string>(5);
  const [contact, setContact] = useState<string | null>(null);

  const parts = [
    title.trim() !== "" && scope.trim() !== "",
    closesOn !== "",
    Number(votes) > 0,
    contact !== null,
  ];
  const doneCount = parts.filter(Boolean).length;
  const isReady = doneCount === parts.length;

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <Sections>
        <Section id="demo-long-work" title="The work" card>
          <FieldGroup>
            <TextInput
              label="Title"
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
            <Textarea
              label="What the vendor will do"
              autosize
              minRows={4}
              value={scope}
              onChange={(event) => setScope(event.currentTarget.value)}
            />
          </FieldGroup>
        </Section>
        <Section id="demo-long-dates" title="Dates" card>
          <FieldGroup>
            <TextInput
              type="date"
              label="Closes"
              value={closesOn}
              onChange={(event) => setClosesOn(event.currentTarget.value)}
            />
          </FieldGroup>
        </Section>
        <Section id="demo-long-voting" title="Voting" card>
          <FormRow label="Votes needed" description="Of 9 council members">
            {({ labelId, descriptionId }) => (
              <NumberInput
                w={90}
                min={1}
                max={9}
                aria-labelledby={labelId}
                aria-describedby={descriptionId}
                value={votes}
                onChange={setVotes}
              />
            )}
          </FormRow>
          <FormRow label="Keep bids sealed" description="Nobody sees a bid until the tender closes">
            {({ labelId, descriptionId }) => (
              <Switch defaultChecked aria-labelledby={labelId} aria-describedby={descriptionId} />
            )}
          </FormRow>
        </Section>
        <Section id="demo-long-contact" title="Contact" card>
          <FieldGroup>
            <Select
              label="Who answers vendors’ questions"
              placeholder="Pick someone"
              data={["Namey McFakerson", "Pat Placeholder", "Sam Sample"]}
              value={contact}
              onChange={setContact}
            />
          </FieldGroup>
        </Section>
        <FormBar
          status={isReady ? "Ready to open" : `${doneCount} of ${parts.length} parts filled in`}
        >
          <Button variant="default" size="xs">
            Save draft
          </Button>
          <Button type="submit" size="xs" disabled={!isReady}>
            Open tender
          </Button>
        </FormBar>
      </Sections>
    </form>
  );
};

const ProblemsDemo = () => {
  const [email, setEmail] = useState("bids@shiny");
  const [price, setPrice] = useState("");
  const [isAgreed, setIsAgreed] = useState(false);

  const problems: Array<FormProblem> = [
    { name: "email", message: "Enter a full email address", isFixed: isEmail(email) },
    { name: "price", message: "Enter a price above $0", isFixed: Number(price) > 0 },
    { name: "isAgreed", message: "Agree to hold the price", isFixed: isAgreed },
  ].filter((check) => !check.isFixed);

  const errorFor = (name: string) => problems.find((problem) => problem.name === name)?.message;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();

        if (problems[0]) {
          focusField(event.currentTarget, problems[0].name);
        }
      }}
    >
      <Stack gap="md">
        <Section card>
          <FieldGroup>
            <TextInput
              name="email"
              type="email"
              label="Email"
              error={errorFor("email")}
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
            />
            <TextInput
              name="price"
              label="Price for a year, before GST"
              inputMode="decimal"
              leftSection="$"
              error={errorFor("price")}
              value={price}
              onChange={(event) => setPrice(event.currentTarget.value)}
            />
            <Checkbox
              name="isAgreed"
              label="This price holds for 90 days"
              error={errorFor("isAgreed")}
              checked={isAgreed}
              onChange={(event) => setIsAgreed(event.currentTarget.checked)}
            />
          </FieldGroup>
        </Section>
        <FormBar status="Ready to send" problems={problems}>
          <Button type="submit" size="xs">
            Send bid
          </Button>
        </FormBar>
      </Stack>
    </form>
  );
};

const STEP_TITLES = [
  "What needs doing?",
  "When does it close?",
  "How is it decided?",
  "Check and open",
];

const StepsDemo = () => {
  const [step, setStep] = useState(0);
  const [hasTried, setHasTried] = useState(false);
  const [title, setTitle] = useState("Lift maintenance");
  const [closesOn, setClosesOn] = useState("2027-01-22");
  const [votes, setVotes] = useState<number | string>(5);

  const isDone = [title.trim() !== "", closesOn !== "", Number(votes) > 0][step] ?? true;
  const missing = hasTried && !isDone && "Fill this in to continue";

  const goTo = (next: number) => {
    setHasTried(false);
    setStep(next);
  };

  return (
    <FormSteps
      step={step}
      count={STEP_TITLES.length}
      title={STEP_TITLES[step] ?? ""}
      action={step === 3 ? "Open tender" : "Continue"}
      onBack={() => goTo(step - 1)}
      onContinue={() => {
        if (!isDone) {
          setHasTried(true);
          return;
        }

        goTo(Math.min(step + 1, 3));
      }}
    >
      {step === 0 && (
        <TextInput
          label="Title"
          error={missing}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
      )}
      {step === 1 && (
        <TextInput
          type="date"
          label="Last day for bids"
          description="Vendors can change their bid until the end of this day."
          error={missing}
          value={closesOn}
          onChange={(event) => setClosesOn(event.currentTarget.value)}
        />
      )}
      {step === 2 && (
        <NumberInput
          label="Votes needed"
          description="Of 9 council members"
          min={1}
          max={9}
          error={missing}
          value={votes}
          onChange={setVotes}
        />
      )}
      {step === 3 && (
        <AnswerReview
          answers={[
            { label: "Title", value: title, onChange: () => goTo(0) },
            { label: "Last day for bids", value: closesOn, onChange: () => goTo(1) },
            { label: "Votes needed", value: `${votes} of 9`, onChange: () => goTo(2) },
          ]}
        />
      )}
    </FormSteps>
  );
};

type Signer = {
  id: string;
  name: string;
  email: string;
  role: string;
};

const EntriesDemo = () => {
  const [signers, setSigners] = useState<ReadonlyArray<Signer>>([
    { id: "1", name: "Casey Example", email: "casey@example.com", role: "Signs" },
    { id: "2", name: "Spotless Example Cleaning", email: "casey@example.com", role: "Signs" },
    { id: "3", name: "Namey McFakerson", email: "namey@", role: "Gets a copy" },
  ]);

  const onChange = (id: string, change: Partial<Signer>) =>
    setSigners(signers.map((signer) => (signer.id === id ? { ...signer, ...change } : signer)));

  const getEmailError = ({ email }: Signer, index: number) => {
    const firstIndex = signers.findIndex((signer) => signer.email === email);

    if (email === "") {
      return undefined;
    }

    if (!isEmail(email)) {
      return "Enter a full email address";
    }

    return firstIndex < index ? `Same email as person ${firstIndex + 1}` : undefined;
  };

  return (
    <EntryList
      noun="person"
      entries={signers}
      onChange={setSigners}
      onAdd={() =>
        setSigners([...signers, { id: crypto.randomUUID(), name: "", email: "", role: "Signs" }])
      }
      columns="minmax(0, 1fr) minmax(0, 1.3fr) 130px"
      note={`${signers.filter((signer) => signer.role === "Signs").length} to sign`}
    >
      {(signer, index) => (
        <>
          <TextInput
            aria-label="Name"
            placeholder="Name"
            value={signer.name}
            onChange={(event) => onChange(signer.id, { name: event.currentTarget.value })}
          />
          <TextInput
            type="email"
            aria-label="Email"
            placeholder="Email"
            error={getEmailError(signer, index)}
            value={signer.email}
            onChange={(event) => onChange(signer.id, { email: event.currentTarget.value })}
          />
          <Select
            aria-label="Role"
            data={["Signs", "Approves", "Gets a copy"]}
            allowDeselect={false}
            value={signer.role}
            onChange={(role) => onChange(signer.id, { role: role ?? signer.role })}
          />
        </>
      )}
    </EntryList>
  );
};

const RecordDemo = () => {
  const [open, setOpen] = useState<string | null>(null);
  const [person, setPerson] = useState("Robin Testperson");
  const [email, setEmail] = useState("robin@example.com");

  const row = (label: string) => ({
    label,
    isOpen: open === label,
    onOpenChange: (isOpen: boolean) => setOpen(isOpen ? label : null),
  });

  return (
    <Section id="demo-record" title="Contact" card>
      <RecordRow
        {...row("Person")}
        isRequired
        value={person}
        onSave={(value) => {
          setPerson(value);
          return saveSlowly(null);
        }}
      />
      <RecordRow
        {...row("Email")}
        type="email"
        isRequired
        value={email}
        onSave={(value) => {
          setEmail(value);
          return saveSlowly(null);
        }}
      />
      <RecordRow
        {...row("Phone")}
        type="tel"
        value=""
        onSave={() => saveSlowly("Couldn’t save the phone. Try again.")}
      />
    </Section>
  );
};

/** Long enough to see the row while it saves. */
const saveSlowly = (problem: string | null) =>
  new Promise<string | null>((resolve) => {
    setTimeout(() => resolve(problem), 700);
  });

const isEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text);

/** A form page's column. */
const Column = ({ children }: { children: ReactNode }) => (
  <Box w={680} maw="100%">
    {children}
  </Box>
);
