import { nextPackageIndex, packageKeyDirection } from './subscription-package-keyboard';

describe('packageKeyDirection', () => {
  it('follows reading order, and ignores keys that do not move the choice', () => {
    expect(packageKeyDirection('ArrowRight', false)).toBe('next');
    expect(packageKeyDirection('ArrowLeft', false)).toBe('previous');
    expect(packageKeyDirection('ArrowRight', true)).toBe('previous');
    expect(packageKeyDirection('ArrowLeft', true)).toBe('next');
    expect(packageKeyDirection('ArrowDown', true)).toBe('next');
    expect(packageKeyDirection('ArrowUp', false)).toBe('previous');
    expect(packageKeyDirection('Home', false)).toBe('first');
    expect(packageKeyDirection('End', true)).toBe('last');
    expect(packageKeyDirection('Enter', false)).toBeNull();
  });
});

describe('nextPackageIndex', () => {
  it('wraps, and treats no current choice as the start of the list', () => {
    expect(nextPackageIndex(-1, 3, 'next')).toBe(0);
    expect(nextPackageIndex(2, 3, 'next')).toBe(0);
    expect(nextPackageIndex(0, 3, 'previous')).toBe(2);
    expect(nextPackageIndex(-1, 3, 'previous')).toBe(2);
    expect(nextPackageIndex(1, 3, 'first')).toBe(0);
    expect(nextPackageIndex(1, 3, 'last')).toBe(2);
    expect(nextPackageIndex(0, 0, 'next')).toBe(0);
  });
});
