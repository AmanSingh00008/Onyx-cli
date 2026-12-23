/** Tool inputs may contain file contents or credentials. Never print those in progress output. */
export function safeToolLabel(name: unknown): string {
  return typeof name === "string" && /^[a-z0-9_-]{1,80}$/i.test(name) ? name : "tool";
}
