'use client';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useConfirm } from '@/store/confirm';

/** Shows what `confirmAction` asks. Mounted once, in the admin shell. */
export function ConfirmDialog() {
  const pending = useConfirm((state) => state.pending);
  if (!pending) return null;
  const { title, text, action, answer } = pending;
  return (
    <Modal title={title} onClose={() => answer(false)}>
      {text && <p className="text-sm leading-relaxed text-ink-soft">{text}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" autoFocus onClick={() => answer(false)}>
          Cancel
        </Button>
        <Button variant="danger" onClick={() => answer(true)}>
          {action}
        </Button>
      </div>
    </Modal>
  );
}
