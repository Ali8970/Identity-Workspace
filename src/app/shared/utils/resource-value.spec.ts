import { valueOr } from './resource-value';

describe('valueOr', () => {
  it('returns the value while the resource has one', () => {
    const resource = { hasValue: () => true, value: () => ['a'] };
    expect(valueOr(resource, [])).toEqual(['a']);
  });

  it('returns the fallback, without reading value(), when the resource has none', () => {
    const resource = {
      hasValue: () => false,
      value: (): string[] => {
        throw new Error('value() must not be read in the error state');
      },
    };
    expect(valueOr(resource, [])).toEqual([]);
  });
});
