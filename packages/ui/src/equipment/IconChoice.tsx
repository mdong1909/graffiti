import { EQUIPMENT_ICONS } from "@graffiti/shared/equipment/icons.ts";
import { ActionIcon, Input, Tooltip } from "@mantine/core";

import { getEquipmentIcon } from "./equipmentIcons.ts";

import classes from "./equipment.module.css";

type IconChoiceProps = {
  value: string;
  onChange: (name: string) => void;
};

/** Picks the icon a tile has. */
export const IconChoice = ({ value, onChange }: IconChoiceProps) => (
  <Input.Wrapper label="Icon" labelElement="div">
    <div className={classes.icons} role="radiogroup" aria-label="Icon">
      {Object.entries(EQUIPMENT_ICONS).map(([name, label]) => {
        const Icon = getEquipmentIcon(name);
        const isPicked = name === value;

        return (
          <Tooltip key={name} label={label}>
            <ActionIcon
              className={classes.icon}
              variant="subtle"
              color="gray"
              size="lg"
              role="radio"
              aria-checked={isPicked}
              aria-label={label}
              data-picked={isPicked || undefined}
              onClick={() => onChange(name)}
            >
              <Icon size={18} weight={isPicked ? "fill" : "regular"} />
            </ActionIcon>
          </Tooltip>
        );
      })}
    </div>
  </Input.Wrapper>
);
