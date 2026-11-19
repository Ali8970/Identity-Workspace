import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SKELETON_MIN_VISIBLE_MS, SKELETON_RELOAD_DELAY_MS, skeletonState } from './skeleton-state';

describe('skeletonState', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setUp(initialLoading: boolean, initialContent?: boolean) {
    const loading = signal(initialLoading);
    const content = signal(initialContent ?? false);
    const skeleton = TestBed.runInInjectionContext(() =>
      initialContent === undefined ? skeletonState(loading) : skeletonState(loading, content),
    );
    TestBed.tick();
    const advance = (ms: number) => {
      vi.advanceTimersByTime(ms);
      TestBed.tick();
    };
    const set = (value: boolean) => {
      loading.set(value);
      TestBed.tick();
    };
    return { loading: set, skeleton, advance };
  }

  it('shows the skeleton at once on a first load', () => {
    const { skeleton } = setUp(true);
    expect(skeleton()).toBe(true);
  });

  it('treats a flag that turns on after the first render as a first load', () => {
    const { loading, skeleton } = setUp(false);
    expect(skeleton()).toBe(false);
    loading(true);
    expect(skeleton()).toBe(true);
  });

  it('drops a first-load skeleton as soon as loading ends', () => {
    const { loading, skeleton } = setUp(true);
    loading(false);
    expect(skeleton()).toBe(false);
  });

  it('keeps content on screen when a reload answers fast', () => {
    const { loading, skeleton, advance } = setUp(true);
    loading(false);
    loading(true);
    advance(SKELETON_RELOAD_DELAY_MS - 1);
    expect(skeleton()).toBe(false);
    loading(false);
    advance(1000);
    expect(skeleton()).toBe(false);
  });

  it('shows the skeleton for a slow reload and keeps it the minimum time', () => {
    const { loading, skeleton, advance } = setUp(false, true);
    loading(true);
    advance(SKELETON_RELOAD_DELAY_MS);
    expect(skeleton()).toBe(true);
    advance(50);
    loading(false);
    expect(skeleton()).toBe(true);
    advance(SKELETON_MIN_VISIBLE_MS - 50 - 1);
    expect(skeleton()).toBe(true);
    advance(1);
    expect(skeleton()).toBe(false);
  });

  it('keeps a skeleton up when loading restarts inside the minimum time', () => {
    const { loading, skeleton, advance } = setUp(false, true);
    loading(true);
    advance(SKELETON_RELOAD_DELAY_MS);
    loading(false);
    loading(true);
    advance(SKELETON_MIN_VISIBLE_MS * 2);
    expect(skeleton()).toBe(true);
  });
});
