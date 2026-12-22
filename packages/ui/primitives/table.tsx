import { Table as MantineTable } from "@mantine/core";
import * as React from "react";

import { cn } from "../lib/utils";

import classes from "./table.module.css";

const Table = React.forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement> & {
    overflowHidden?: boolean;
  }
>(({ className, overflowHidden, ...props }, ref) => (
  <div className={cn(classes.container, overflowHidden && classes.overflowHidden)}>
    <MantineTable
      ref={ref}
      highlightOnHover
      verticalSpacing="sm"
      horizontalSpacing="md"
      className={cn(classes.table, className)}
      {...props}
    />
  </div>
));

Table.displayName = "Table";

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>((props, ref) => <MantineTable.Thead ref={ref} {...props} />);

TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>((props, ref) => <MantineTable.Tbody ref={ref} {...props} />);

TableBody.displayName = "TableBody";

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <MantineTable.Tr ref={ref} className={cn(classes.row, className)} {...props} />
  ),
);

TableRow.displayName = "TableRow";

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <MantineTable.Th ref={ref} className={cn(classes.head, className)} {...props} />
));

TableHead.displayName = "TableHead";

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement> & {
    truncate?: boolean;
  }
>(({ className, truncate = true, ...props }, ref) => (
  <MantineTable.Td
    ref={ref}
    className={cn(classes.cell, truncate && classes.truncate, className)}
    {...props}
  />
));

TableCell.displayName = "TableCell";

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };
