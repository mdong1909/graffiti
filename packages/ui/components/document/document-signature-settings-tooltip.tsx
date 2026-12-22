import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { InfoIcon } from "@phosphor-icons/react";

import tooltipClasses from "./settings-tooltip.module.css";

export const DocumentSignatureSettingsTooltip = () => {
  return (
    <Tooltip>
      <TooltipTrigger type="button">
        <InfoIcon size={16} className={tooltipClasses.infoIcon} />
      </TooltipTrigger>

      <TooltipContent className={tooltipClasses.tooltip}>
        <h2>
          <strong>Signature types</strong>
        </h2>

        <p>The types of signatures that recipients are allowed to use when signing the document.</p>

        <ul className={tooltipClasses.list}>
          <li>
            <strong>Drawn</strong>
            {" - "}
            A signature that is drawn using a mouse or stylus.
          </li>
          <li>
            <strong>Typed</strong>
            {" - "}
            A signature that is typed using a keyboard.
          </li>
          <li>
            <strong>Uploaded</strong>
            {" - "}
            A signature that is uploaded from a file.
          </li>
        </ul>
      </TooltipContent>
    </Tooltip>
  );
};
