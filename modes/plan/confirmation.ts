/** Clack returns a symbol on cancellation. Only a literal Yes may start work. */
export function confirmedExecution(value: unknown): boolean {
  return value === true;
}
