import { Icon } from './icons';

export function DialogHeader({
  id,
  title,
  onClose,
}: {
  id: string;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 id={id} className="heading-md">
        {title}
      </h2>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="-mr-3 grid size-11 shrink-0 place-items-center hover:text-gold-text"
      >
        <Icon name="close" />
      </button>
    </div>
  );
}
