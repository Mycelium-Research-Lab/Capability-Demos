/** Sanitize a CSV cell against spreadsheet formula injection. */
export function sanitizeCsvCell(value: string | number): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r\t]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}
