import { useId, type ComponentProps, type ReactNode } from 'react';

export interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  /** Keeps the label for screen readers only, as in table cells. */
  hideLabel?: boolean;
  size?: keyof typeof SIZES;
}

const SIZES = {
  /** Compact, for the admin pages. */
  sm: 'min-h-11 text-sm md:min-h-9',
  /** iOS zooms into inputs with text under 16px. */
  md: 'min-h-12 text-base md:min-h-11 md:text-[0.9375rem]',
};

export const controlClass = (size: keyof typeof SIZES = 'sm') =>
  `w-full rounded-sm border border-line bg-surface px-3 py-1.5 placeholder:text-ink-muted focus:border-ink disabled:bg-subtle aria-invalid:border-danger ${SIZES[size]}`;

export function Field({
  id,
  label,
  error,
  hint,
  hideLabel,
  children,
}: Omit<FieldProps, 'size'> & { id: string; children: ReactNode }) {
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

/** Connects a control to its label and note. */
export const described = (id: string, { error, hint }: FieldProps) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error || hint ? `${id}-note` : undefined,
});

export function TextField({
  label,
  error,
  hint,
  hideLabel,
  size,
  ...props
}: FieldProps & Omit<ComponentProps<'input'>, 'size'>) {
  const id = useId();
  const field = { label, error, hint, hideLabel };
  return (
    <Field id={id} {...field}>
      <input className={controlClass(size)} {...props} {...described(id, field)} />
    </Field>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  hideLabel,
  size,
  ...props
}: FieldProps & Omit<ComponentProps<'textarea'>, 'size'>) {
  const id = useId();
  const field = { label, error, hint, hideLabel };
  return (
    <Field id={id} {...field}>
      <textarea className={controlClass(size)} rows={3} {...props} {...described(id, field)} />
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
  size,
  options,
  ...props
}: FieldProps & Omit<ComponentProps<'select'>, 'size'> & { options: readonly Option[] }) {
  const id = useId();
  const field = { label, error, hint, hideLabel };
  return (
    <Field id={id} {...field}>
      <select className={controlClass(size)} {...props} {...described(id, field)}>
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
