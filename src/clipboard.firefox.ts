// Firefox: the event page has a DOM, and clipboardWrite allows writeText there.
export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text)
}
