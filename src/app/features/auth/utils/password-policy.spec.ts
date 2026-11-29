import { brokenPasswordRule, passwordMessageKey } from './password-policy';

describe('password policy (ACC-006, #3110)', () => {
  it('names the first rule a password breaks, like the server', () => {
    expect(brokenPasswordRule('')).toBeNull();
    expect(brokenPasswordRule('abc')).toBe('tooShort');
    expect(brokenPasswordRule('Abcdefgh1!xyzwvut')).toBe('tooLong');
    expect(brokenPasswordRule('abcdefg1!')).toBe('upper');
    expect(brokenPasswordRule('ABCDEFG1!')).toBe('lower');
    expect(brokenPasswordRule('Abcdefgh!')).toBe('digit');
    expect(brokenPasswordRule('Abcdefgh1')).toBe('symbol');
    expect(brokenPasswordRule('Abcdefg1!')).toBeNull();
    expect(brokenPasswordRule('Abcdefgh1!xyzwvu')).toBeNull(); // 16 characters
  });

  it('shows the broken rule, or the required message when the field is empty', () => {
    expect(passwordMessageKey([{ kind: 'passwordRule.upper' }], 'x.required')).toBe(
      'auth.passwordRules.upper',
    );
    expect(passwordMessageKey([{ kind: 'required' }], 'x.required')).toBe('x.required');
  });
});
