import { Icon } from '@/components/ui/icons';
import { formatDateTime, formatEnum } from '@/lib/formatters';
import type { OrderStatus, TrackedOrder } from '@/types/order';

const STEPS: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
];

/** How far an order is. One that was cancelled, returned or not delivered ends with that. */
export function OrderProgress({ status, timeline }: Pick<TrackedOrder, 'status' | 'timeline'>) {
  const isNormal = STEPS.includes(status);
  const steps = isNormal ? STEPS : timeline.map((change) => change.status);
  const current = steps.lastIndexOf(status);
  return (
    <ol aria-label="Progress" className="sm:flex">
      {steps.map((step, index) => {
        const isDone = index <= current;
        const ended = !isNormal && index === current;
        const reachedAt = timeline.find((change) => change.status === step)?.createdAt;
        const reached = ended ? 'bg-danger text-white' : 'bg-success text-white';
        return (
          <li
            key={step}
            aria-current={index === current ? 'step' : undefined}
            className="relative flex gap-3 pb-5 last:pb-0 sm:flex-1 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center"
          >
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className={`absolute top-7 bottom-0 left-3.5 w-px sm:top-3.5 sm:bottom-auto sm:left-1/2 sm:h-px sm:w-full ${index < current ? 'bg-success' : 'bg-line'}`}
              />
            )}
            <span
              aria-hidden
              className={`relative grid size-7 shrink-0 place-items-center rounded-full ${isDone ? reached : 'border border-line bg-surface'}`}
            >
              {isDone && <Icon name={ended ? 'close' : 'check'} className="size-4" />}
            </span>
            <div className="pt-0.5 sm:px-2 sm:pt-0">
              <p className={`body-sm ${isDone ? 'font-medium' : 'text-ink-soft'}`}>
                {formatEnum(step)}
              </p>
              {!isDone && <span className="sr-only">Not yet</span>}
              {isDone && reachedAt && (
                <p className="text-xs text-ink-soft">{formatDateTime(reachedAt)}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
