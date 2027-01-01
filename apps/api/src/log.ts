// Writes one log line. Always JSON, so that a program can search it:
// "show me all lines with status 500"

// Only these two words, so a typing mistake is a red line in the editor
type Level = "info" | "error";

// facts = everything we know about this line, for example { requestId, status }
export function log(
  level: Level,
  message: string,
  facts: Record<string, unknown> = {},
) {
  // ...facts puts them next to time, level and message.
  // JSON.stringify makes one line of text out of it
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    message,
    ...facts,
  });
  // Errors go to their own channel, so that a server can treat them differently
  if (level === "error") console.error(line);
  else console.log(line);
}
