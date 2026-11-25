import { ElementRef, Injector, afterNextRender, inject } from '@angular/core';

/**
 * Moves the cursor to the first field a submit found wrong, once its message is on screen.
 * Call it from the submit handler; when every field is valid there is nothing to focus.
 */
export function injectFocusFirstInvalid(selector = '.auth-field__input--invalid'): () => void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef);
  const injector = inject(Injector);
  return () =>
    afterNextRender(() => host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector,
    });
}
