/** Execute only the selected mode and let users return to the menu after a failure. */
export async function runMenuChoice(
  choice: string,
  handlers: Readonly<Record<string, () => Promise<void>>>,
  report: (message: string) => void,
): Promise<void> {
  const handler = Object.hasOwn(handlers, choice) ? handlers[choice] : undefined;
  if (!handler) {
    report('Invalid mode');
    return;
  }
  try {
    await handler();
  } catch {
    // Raw provider errors can include request data; keep the interactive message generic.
    report('Mode could not complete. Returned to the menu. Run doctor to check your setup.');
  }
}
