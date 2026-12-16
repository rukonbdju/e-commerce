import { create } from 'zustand';

export interface Question {
  title: string;
  text?: string;
  /** What the button that goes ahead says. */
  action: string;
}

interface Pending extends Question {
  answer: (confirmed: boolean) => void;
}

export const useConfirm = create<{ pending: Pending | null }>(() => ({ pending: null }));

/** Asks in a dialog, for what cannot be undone. Works on every page inside the admin shell. */
export function confirmAction(question: Question): Promise<boolean> {
  useConfirm.getState().pending?.answer(false);
  return new Promise((resolve) => {
    const answer = (confirmed: boolean) => {
      useConfirm.setState({ pending: null });
      resolve(confirmed);
    };
    useConfirm.setState({ pending: { ...question, answer } });
  });
}
