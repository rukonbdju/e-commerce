import { useLayoutEffect, useRef, type SyntheticEvent } from 'react';

/** Props for a `<dialog>` that is open while mounted. The browser traps focus and gives it back. */
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  // A layout effect, because its cleanup runs while the dialog is still in the page.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return {
    ref,
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      // File inputs inside send this too when their picker is dismissed.
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onClose();
    },
  };
}
