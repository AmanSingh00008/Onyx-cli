/** Return the safe, trimmed Markdown basename or throw a user-facing error. */
export function markdownFilename(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new Error("Required");
  const name = value.trim();
  if (name.length > 120 || name.includes("..") || /[\\/:*?"<>|\x00-\x1f]/.test(name)) throw new Error("Use a simple filename");
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) throw new Error("Reserved filename");
  if (name.startsWith(".") || !/\.md$/i.test(name) || name.length <= 3) throw new Error("Must have a name and end with .md");
  return name;
}
