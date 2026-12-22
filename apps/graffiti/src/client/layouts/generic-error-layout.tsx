import backgroundPattern from "@graffiti/assets/images/background-pattern.png";
import { Button } from "@graffiti/ui/primitives/button";
import { Text, Title } from "@mantine/core";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { motion } from "framer-motion";

import classes from "./generic-error-layout.module.css";

type ErrorCodeMap = Record<number, { subHeading: string; heading: string; message: string }>;

export type GenericErrorLayoutProps = {
  children?: React.ReactNode;
  errorCode?: number;
  errorCodeMap?: ErrorCodeMap;
  /**
   * The primary button to display. If left as undefined, the default home link will be displayed.
   *
   * Set to null if you want no button.
   */
  primaryButton?: React.ReactNode | null;

  /**
   * The secondary button to display. If left as undefined, the default back button will be displayed.
   *
   * Set to null if you want no button.
   */
  secondaryButton?: React.ReactNode | null;
};

const defaultErrorCodeMap: ErrorCodeMap = {
  404: {
    subHeading: "404 not found",
    heading: "Oops! Something went wrong.",
    message:
      "The page you are looking for was moved, removed, renamed or might never have existed.",
  },
  500: {
    subHeading: "500 Internal Server Error",
    heading: "Oops! Something went wrong.",
    message: "An unexpected error occurred.",
  },
};

export const GenericErrorLayout = ({
  children,
  errorCode,
  errorCodeMap = defaultErrorCodeMap,
  primaryButton,
  secondaryButton,
}: GenericErrorLayoutProps) => {
  const { subHeading, heading, message } =
    errorCodeMap[errorCode || 500] ?? defaultErrorCodeMap[500];

  return (
    <div className={classes.root}>
      <div className={classes.pattern}>
        <motion.div
          className={classes.patternInner}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.8, transition: { duration: 0.5, delay: 0.5 } }}
        >
          <img src={backgroundPattern} alt="background pattern" className={classes.patternImage} />
        </motion.div>
      </div>

      <div className={classes.content}>
        <div>
          <Text fw={600} c="dimmed">
            {subHeading}
          </Text>

          <Title order={1} className={classes.heading}>
            {heading}
          </Title>

          <Text mt="md" size="sm" c="dimmed">
            {message}
          </Text>

          <div className={classes.actions}>
            {secondaryButton ||
              (secondaryButton !== null && (
                <Button
                  variant="ghost"
                  className={classes.back}
                  onClick={() => {
                    void window.history.back();
                  }}
                >
                  <CaretLeftIcon size={16} className={classes.backIcon} />
                  Go Back
                </Button>
              ))}

            {primaryButton ||
              (primaryButton !== null && (
                <Button asChild>
                  <Link href="/">Home</Link>
                </Button>
              ))}

            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
