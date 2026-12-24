/** Return the safe, trimmed Markdown basename or throw a user-facing error. */
export function markdownFilename(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new Error("Required");
  const name = value.trim();
  if (name.length > 120 || new TextEncoder().encode(name).length > 240 || name.includes("..") || /[\\/:*?"<>|\p{Cc}\p{Cf}]/u.test(name)) throw new Error("Use a simple filename");
  if (/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])\s*(?:\.|$)/i.test(name)) throw new Error("Reserved filename");
  if (name.startsWith(".") || !/\.md$/i.test(name) || name.length <= 3) throw new Error("Must have a name and end with .md");
  return name;
}

/** Build a readable export while retaining Markdown in the actual answer. */
export function formatAskMarkdown(question: string,answer: string): string {
  const quotedQuestion=question.trim().split(/\r\n|\r|\n/u).map(line=>'> '+line).join('\n');
  return '# Ask Mode\n\n## Question\n\n'+quotedQuestion+'\n\n## Answer\n\n'+answer.trim()+'\n';
}
