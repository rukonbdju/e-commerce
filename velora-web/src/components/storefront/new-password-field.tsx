import { TextField } from '@/components/ui/field';
import { Icon } from '@/components/ui/icons';
import { PASSWORD_RULES } from '@/lib/validators';

/** A password to choose, with a live list of what it still needs. */
export function NewPasswordField({
  label,
  value,
  error,
  onValueChange,
}: {
  label: string;
  value: string;
  error?: string;
  onValueChange: (password: string) => void;
}) {
  return (
    <div>
      <TextField
        label={label}
        type="password"
        size="md"
        required
        autoComplete="new-password"
        value={value}
        error={error}
        onChange={({ target }) => onValueChange(target.value)}
      />
      <ul aria-label="Your password needs" className="mt-2 space-y-1 text-xs text-ink-soft">
        {PASSWORD_RULES.map((rule) => {
          const done = rule.test(value);
          return (
            <li
              key={rule.label}
              className={`flex items-center gap-2 ${done ? 'text-success' : ''}`}
            >
              {done ? (
                <Icon name="check" className="size-3.5" />
              ) : (
                <span aria-hidden className="mx-1 size-1.5 rounded-full bg-current" />
              )}
              <span>{rule.label}</span>
              {done && <span className="sr-only"> (done)</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
