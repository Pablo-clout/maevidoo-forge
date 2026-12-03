// Opening and closing a native modal `<dialog>` the same way in every dialog wrapper: the rest of the
// page is inert while it is open; on close the focus goes back to the element that opened it.

/**
 * Opens `dialog` as a modal (unless it is open already), moves the focus to `focus`, and returns the
 * element that had the focus before — give it back to `closeModal`.
 */
export function openModal(dialog: HTMLDialogElement, focus: () => void): HTMLElement | null {
  if (dialog.open) return null;
  const doc = dialog.ownerDocument;
  const opener = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  focus();
  return opener;
}

/** Closes `dialog` (when open) and puts the focus back on `opener` when it is still on the page. */
export function closeModal(dialog: HTMLDialogElement, opener: HTMLElement | null): void {
  if (!dialog.open) return;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
  if (opener?.isConnected) opener.focus();
}
