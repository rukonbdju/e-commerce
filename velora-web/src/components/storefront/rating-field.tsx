import { useId } from 'react';

/** Chooses 1 to 5 stars. */
export function RatingField({
  value,
  error,
  onChange,
}: {
  /** 0 until chosen. */
  value: number;
  error?: string;
  onChange: (rating: number) => void;
}) {
  const name = useId();
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="text-sm font-medium">Your rating</legend>
      <div className="-ml-2 flex">
        {[1, 2, 3, 4, 5].map((stars) => (
          <label
            key={stars}
            className={`grid size-11 cursor-pointer place-items-center rounded-sm text-2xl outline-gold-dark has-focus-visible:outline-2 ${
              stars <= value ? 'text-gold' : 'text-line'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={stars}
              checked={stars === value}
              onChange={() => onChange(stars)}
              aria-label={stars === 1 ? '1 star' : `${stars} stars`}
              className="sr-only"
            />
            <span aria-hidden>★</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
