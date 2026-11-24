/** A catalogue row the server has already placed with `displayOrder`. */
interface OrderedPackage {
  displayOrder: number;
}

/**
 * The server's presentation order. Equal `displayOrder` values keep the order the API sent,
 * so two packages numbered 1 stay in that sequence instead of trading places.
 */
export function sortPackagesByDisplayOrder<T extends OrderedPackage>(packages: readonly T[]): T[] {
  return packages
    .map((pkg, index) => ({ pkg, index }))
    .sort(
      (left, right) => left.pkg.displayOrder - right.pkg.displayOrder || left.index - right.index,
    )
    .map((entry) => entry.pkg);
}
