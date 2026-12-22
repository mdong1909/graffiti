// Distributes over unions, so a union of object types yields every member's value types.
export type ValueOf<T> = T extends unknown ? T[keyof T] : never;
