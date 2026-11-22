/**
 * A resource's value, or `fallback` while it has none.
 *
 * Reading `value()` of a resource in the error state throws (`ResourceValueError`); inside a
 * template that error stops the view from ever rendering again, which is how pages froze on
 * their skeleton (ACC-011). `hasValue()` is false in the error state and never throws.
 */
export function valueOr<T>(resource: { hasValue(): boolean; value(): T }, fallback: T): T {
  return resource.hasValue() ? resource.value() : fallback;
}
