import { cn } from "@graffiti/ui/lib/utils";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import classes from "./animated-document-scanner.module.css";

export type AnimatedDocumentScannerProps = {
  className?: string;
  interval?: number;
};

export const AnimatedDocumentScanner = ({
  className,
  interval = 2500,
}: AnimatedDocumentScannerProps) => {
  const [magPosition, setMagPosition] = useState({ x: 0, y: 0, page: 0 });

  useEffect(() => {
    const moveInterval = setInterval(() => {
      setMagPosition({
        x: Math.random() * 60 - 30,
        y: Math.random() * 50 - 25,
        page: Math.random() > 0.5 ? 1 : 0,
      });
    }, interval);

    return () => clearInterval(moveInterval);
  }, [interval]);

  return (
    <div className={cn(classes.root, className)}>
      <div
        className={classes.magnifier}
        style={{
          left: magPosition.page === 0 ? "25%" : "75%",
          top: "50%",
          transform: `translate(calc(-50% + ${magPosition.x}px), calc(-50% + ${magPosition.y}px))`,
        }}
      >
        <MagnifyingGlassIcon size={32} />
      </div>

      <div className={classes.book}>
        <div className={classes.spread}>
          <div className={cn(classes.page, classes.leftPage)}>
            <div className={classes.lines}>
              {LEFT_PAGE_LINE_WIDTHS.map((width) => (
                <div key={width} className={classes.line} style={{ width }} />
              ))}
              <div className={classes.field} style={{ width: "75%" }} />
            </div>
          </div>

          <div className={cn(classes.page, classes.rightPage)}>
            <div className={classes.lines}>
              {RIGHT_PAGE_LINE_WIDTHS.map((width, index) => (
                <div key={index} className={classes.line} style={{ width }} />
              ))}
              <div className={classes.field} style={{ width: "66.67%" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const LEFT_PAGE_LINE_WIDTHS = ["75%", "100%", "83.33%", "66.67%"];
const RIGHT_PAGE_LINE_WIDTHS = ["100%", "80%", "100%", "60%"];
