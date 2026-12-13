import { useId, type ComponentProps, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  /** Keeps the label for screen readers only, as in table cells. */
  hideLabel?: boolean;
}

const CONTROL =
  'min-h-11 w-full rounded border border-line bg-surface px-3 py-1.5 text-sm placeholder:text-ink-muted disabled:bg-subtle aria-invalid:border-danger md:min-h-9';

function Field({
  id,
  label,
  error,
  hint,
  hideLabel,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1 block text-sm font-medium'}>
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1 text-xs ${error ? 'text-danger' : 'text-ink-soft'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

const described = (id: string, { error, hint }: FieldProps) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error || hint ? `${id}-note` : undefined,
});

export function TextField({
  label,
  error,
  hint,
  hideLabel,
  ...props
}: FieldProps & ComponentProps<'input'>) {
  const id = useId();
  const field = { label, error, hint, hideLabel };
  return (
    <Field id={id} {...field}>
      <input className={CONTROL} {...props} {...described(id, field)} />
    </Field>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  hideLabel,
  ...props
}: FieldProps & ComponentProps<'textarea'>) {
  const id = useId();
  const field = { label, error, hint, hideLabel };
  return (
    <Field id={id} {...field}>
      <textarea className={CONTROL} rows={3} {...props} {...described(id, field)} />
    </Field>
  );
}

export interface Option {
  value: string | number;
  label: string;
}

export function SelectField({
  label,
  error,
  hint,
  hideLabel,
  options,
  ...props
}: FieldProps & ComponentProps<'select'> & { options: readonly Option[] }) {
  const id = useId();
  const field = { label, error, hint, hideLabel };
  return (
    <Field id={id} {...field}>
      <select className={CONTROL} {...props} {...described(id, field)}>
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function CheckboxField({
  label,
  hideLabel,
  ...props
}: Pick<FieldProps, 'label' | 'hideLabel'> & ComponentProps<'input'>) {
  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-sm md:min-h-9">
      <input type="checkbox" className="size-4 accent-ink" {...props} />
      <span className={hideLabel ? 'sr-only' : ''}>{label}</span>
    </label>
  );
}
