/**
 * The password rules the server enforces when a password is set or reset, checked on the page so
 * the user learns about them under the field before anything is sent. Keep in step with the
 * server's policy (8–16 characters today — the 16 limit is tracked as backend bug #3109).
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 16;

export type PasswordRule = 'tooShort' | 'tooLong' | 'upper' | 'lower' | 'digit' | 'symbol';

/** The first rule the password breaks, in the order the server reports them; null when it is fine. */
export function brokenPasswordRule(value: string): PasswordRule | null {
  if (value.length === 0) {
    return null; // "required" covers an empty field
  }
  if (value.length < PASSWORD_MIN_LENGTH) return 'tooShort';
  if (value.length > PASSWORD_MAX_LENGTH) return 'tooLong';
  if (!/[A-Z]/.test(value)) return 'upper';
  if (!/[a-z]/.test(value)) return 'lower';
  if (!/[0-9]/.test(value)) return 'digit';
  if (!/[\W_]/.test(value)) return 'symbol';
  return null;
}

/** A Signal Forms validation error for the first broken rule. */
export function passwordRuleError(value: string): { kind: string } | undefined {
  const rule = brokenPasswordRule(value);
  return rule ? { kind: `passwordRule.${rule}` } : undefined;
}

/** Translation key for the message under the password field. */
export function passwordMessageKey(
  errors: readonly { kind: string }[],
  requiredKey: string,
): string {
  const rule = errors.find((error) => error.kind.startsWith('passwordRule.'));
  return rule ? `auth.passwordRules.${rule.kind.slice('passwordRule.'.length)}` : requiredKey;
}
