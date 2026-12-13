import { useId, type ComponentProps } from 'react';
import { parseBdPhone } from '@/lib/validators';
import { controlClass, described, Field, type FieldProps } from './field';

/** A Bangladesh mobile number. Full numbers arrive as 01XXXXXXXXX, whatever form was pasted. */
export function PhoneField({
  label,
  error,
  hint,
  hideLabel,
  size = 'md',
  onValueChange,
  ...props
}: FieldProps &
  Omit<ComponentProps<'input'>, 'size' | 'value' | 'onChange' | 'type'> & {
    value: string;
    onValueChange: (phone: string) => void;
  }) {
  const id = useId();
  const field = { label, error, hint, hideLabel };
  return (
    <Field id={id} {...field}>
      <div className="flex">
        <span
          aria-hidden
          className="grid shrink-0 place-items-center rounded-l-sm border border-r-0 border-line bg-subtle px-3 text-sm text-ink-soft"
        >
          +88
        </span>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="01XXXXXXXXX"
          className={`${controlClass(size)} rounded-l-none`}
          {...props}
          onChange={({ target }) => onValueChange(parseBdPhone(target.value) ?? target.value)}
          {...described(id, field)}
        />
      </div>
    </Field>
  );
}
