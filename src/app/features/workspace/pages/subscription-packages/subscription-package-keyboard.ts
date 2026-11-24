/** Where an arrow key moves inside the package list. */
export type PackageKeyDirection = 'previous' | 'next' | 'first' | 'last';

/**
 * Arrow keys follow reading order: Right is next in English and previous in Arabic.
 * Up and Down stay previous and next in both directions. Home and End jump.
 */
export function packageKeyDirection(key: string, rtl: boolean): PackageKeyDirection | null {
  if (key === 'Home') {
    return 'first';
  }
  if (key === 'End') {
    return 'last';
  }
  if (key === 'ArrowUp') {
    return 'previous';
  }
  if (key === 'ArrowDown') {
    return 'next';
  }
  if (key === 'ArrowLeft') {
    return rtl ? 'next' : 'previous';
  }
  if (key === 'ArrowRight') {
    return rtl ? 'previous' : 'next';
  }
  return null;
}

/** The next index in a list of selectable packages. No current selection starts at the edge. */
export function nextPackageIndex(
  current: number,
  count: number,
  direction: PackageKeyDirection,
): number {
  if (count <= 0) {
    return 0;
  }
  if (direction === 'first') {
    return 0;
  }
  if (direction === 'last') {
    return count - 1;
  }
  if (direction === 'next') {
    return current < 0 ? 0 : (current + 1) % count;
  }
  return current <= 0 ? count - 1 : current - 1;
}
