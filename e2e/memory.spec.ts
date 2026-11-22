import { expect, Page, test } from '@playwright/test';
import { installApiMocks } from './api-mocks';

/**
 * Leak guard for in-app navigation (Chromium only — uses the DevTools protocol).
 * Visits every workspace page 25 times through the sidebar. After a warm-up of 5 cycles, DOM
 * nodes and event listeners must not increase at all and the JS heap only a little: on 21 Nov 2026
 * (production build) nodes and listeners were flat and the heap levelled off.
 */

const ROUTES = ['/members', '/roles', '/teams', '/my-access', '/account', '/applications'];
const WARM_UP = 5;
const CYCLES = 25;
/** Heap growth allowed between the warm-up and the last cycle. */
const MAX_HEAP_GROWTH_KB = 3_072;

async function counters(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  await page.waitForTimeout(250);
  await cdp.send('HeapProfiler.collectGarbage');
  const heap = await cdp.send('Runtime.getHeapUsage');
  const dom = await cdp.send('Memory.getDOMCounters');
  await cdp.detach();
  return {
    heapKB: Math.round(heap.usedSize / 1024),
    nodes: dom.nodes,
    listeners: dom.jsEventListeners,
  };
}

test('sidebar navigation does not leak DOM nodes, listeners or memory', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'needs the Chromium DevTools protocol');
  test.setTimeout(300_000);
  await page.addInitScript(() => {
    localStorage.setItem('brooch.lang', 'en');
    document.cookie = 'brooch.lang=en; path=/';
  });
  await installApiMocks(page, 'active');
  await page.goto('/applications');
  await expect(page.locator('#main-content-header, h1').first()).toBeVisible();

  let warm: Awaited<ReturnType<typeof counters>> | null = null;
  for (let cycle = 1; cycle <= CYCLES; cycle++) {
    for (const route of ROUTES) {
      await page.click(`a[href="${route}"]`);
      await page.waitForURL(`**${route}`);
      await expect(page.locator('.ui-skeleton')).toHaveCount(0);
    }
    if (cycle === WARM_UP) {
      warm = await counters(page);
    }
  }
  const end = await counters(page);
  const report = `after warm-up ${JSON.stringify(warm)}, after ${CYCLES} cycles ${JSON.stringify(end)}`;
  test.info().annotations.push({ type: 'memory', description: report });
  expect(end.nodes, report).toBeLessThanOrEqual(warm!.nodes);
  expect(end.listeners, report).toBeLessThanOrEqual(warm!.listeners);
  expect(end.heapKB - warm!.heapKB, report).toBeLessThan(MAX_HEAP_GROWTH_KB);
});
