import { marked } from "marked";
import { markedTerminal } from "marked-terminal";
import { terminalWidth } from "./width.ts";

let ready = false;

function ensureMarked(): void {
  if (ready) return;
  const w = terminalWidth(process.stdout.columns);
  //   @ts-ignore
  marked.use(markedTerminal({ width: w, reflowText: true }, {}));
  ready = true;
}

export function renderTerminalMarkdown(source: string): string {
  ensureMarked();
  return marked.parse(source.trimEnd(), { async: false }) as string;
}