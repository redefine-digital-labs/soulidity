import { language } from "./editor.js";
export function mailbox(rows, address) {
  const key = address.toLowerCase();
  return rows
    .filter((t) => [t.from, t.to].some((v) => v?.toLowerCase() === key))
    .map((t) => ({
      ...t,
      lang: language(t.text),
      sent: t.from?.toLowerCase() === key,
      received: t.to?.toLowerCase() === key,
    }));
}
