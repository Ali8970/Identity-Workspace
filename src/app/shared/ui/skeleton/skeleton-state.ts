import { DestroyRef, effect, inject, signal, untracked, type Signal } from '@angular/core';

/** On a reload, what is on screen stays this long before it turns into its skeleton. */
export const SKELETON_RELOAD_DELAY_MS = 150;
/** A skeleton shown for a reload stays at least this long, so it never blinks. */
export const SKELETON_MIN_VISIBLE_MS = 300;

/**
 * Whether a region shows its skeleton, from its loading flag (the same timing as CRM and
 * Administration):
 *
 * - First load: the skeleton shows at once.
 * - Reload (the region has shown content): the content stays {@link SKELETON_RELOAD_DELAY_MS}; if the
 *   reply is slower the skeleton shows, and then stays at least {@link SKELETON_MIN_VISIBLE_MS}.
 *
 * `hasContent` defaults to "a load has finished before". Call in an injection context.
 */
export function skeletonState(loading: () => boolean, hasContent?: () => boolean): Signal<boolean> {
  let loadedOnce = false;
  // A flag that starts false and turns true after the first render is still a first load.
  let loadingSeen = false;
  const contentShown = hasContent ?? (() => loadedOnce);
  const shown = signal(untracked(loading) && !untracked(contentShown));
  let showTimer: ReturnType<typeof setTimeout> | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;
  let shownAt = 0;
  let forReload = false;

  const show = (reload: boolean): void => {
    showTimer = null;
    forReload = reload;
    shownAt = performance.now();
    shown.set(true);
  };
  const hide = (): void => {
    hideTimer = null;
    shown.set(false);
  };

  const onLoading = (): void => {
    loadingSeen = true;
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (shown() || showTimer !== null) return;
    if (!untracked(contentShown)) {
      show(false);
      return;
    }
    showTimer = setTimeout(() => show(true), SKELETON_RELOAD_DELAY_MS);
  };
  const onSettled = (): void => {
    loadedOnce = loadedOnce || loadingSeen;
    if (showTimer !== null) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    if (!shown() || hideTimer !== null) return;
    const remaining = forReload ? SKELETON_MIN_VISIBLE_MS - (performance.now() - shownAt) : 0;
    if (remaining <= 0) {
      hide();
      return;
    }
    hideTimer = setTimeout(hide, remaining);
  };

  effect(() => {
    const isLoading = loading();
    untracked(() => (isLoading ? onLoading() : onSettled()));
  });
  inject(DestroyRef).onDestroy(() => {
    if (showTimer !== null) clearTimeout(showTimer);
    if (hideTimer !== null) clearTimeout(hideTimer);
  });

  return shown.asReadonly();
}
