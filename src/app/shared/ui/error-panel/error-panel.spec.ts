import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ErrorPanel } from './error-panel';

describe('ErrorPanel', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  it('offers a retry when a retry label is given', async () => {
    const fixture = TestBed.createComponent(ErrorPanel);
    fixture.componentRef.setInput('title', 'Could not load');
    fixture.componentRef.setInput('retryLabel', 'Try again');
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement | null;
    expect(button?.textContent?.trim()).toBe('Try again');
  });

  it('shows no retry button without a retry label (a refusal is not worth retrying)', async () => {
    const fixture = TestBed.createComponent(ErrorPanel);
    fixture.componentRef.setInput('title', 'No access');
    fixture.componentRef.setInput('detail', 'Ask an admin');
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Ask an admin');
  });
});
