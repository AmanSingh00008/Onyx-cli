import { createTwoFilesPatch } from "diff";
import type { ActionLog } from "./types";

export function formatPatch(
  filePath: string,
  before: string,
  after: string,
): string {
  return createTwoFilesPatch(filePath, filePath, before, after, "", "", {
    context: 3,
  });
}

export function composeBeforeAfter(sorted: ActionLog[]): {
  before: string;
  after: string;
} {
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const before =
    first.type === "file_create" ? "" : (first.details.before ?? "");
  const after = last.type === "file_delete" ? "" : (last.details.after ?? "");
  return { before, after };
}