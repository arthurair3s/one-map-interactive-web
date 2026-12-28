import { expect, test } from "@playwright/test";

type Counter = { commits: number };

// The camera used to be React state, and every mouse move rendered 431 components again. Whatever brings that
// back — state in a parent, a setState in useFrame, a context that changes with the view — shows up here.
test("dragging and zooming the map renders nothing", async ({ page }) => {
  // React tells this hook about every commit, in production too. Next's dev overlay is a React app of its
  // own: only the page and the 3D scene count.
  await page.addInitScript(() => {
    const counter: Counter = { commits: 0 };
    Object.assign(window, {
      counter,
      __REACT_DEVTOOLS_GLOBAL_HOOK__: {
        renderers: new Map(),
        supportsFiber: true,
        checkDCE() {},
        inject: () => 1,
        onCommitFiberUnmount() {},
        onPostCommitFiberRoot() {},
        onCommitFiberRoot(_: number, root: { containerInfo?: { getState?: unknown } }) {
          if (root.containerInfo === document || root.containerInfo?.getState) counter.commits++;
        },
      },
    });
  });
  const commits = () => page.evaluate(() => (window as unknown as { counter: Counter }).counter.commits);

  // A small window: without a graphics card the map is drawn on the CPU, pixel by pixel.
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto("/en");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForLoadState("networkidle");
  // Models still settling in do render. Quiet for a while means they're done.
  await expect(async () => {
    const before = await commits();
    await page.waitForTimeout(1000);
    expect(await commits()).toBe(before);
  }).toPass();

  const before = await commits();
  expect(before).toBeGreaterThan(0);
  const view = () => page.evaluate(() => sessionStorage.getItem("one-map:camera"));
  const start = await view();

  await page.mouse.move(240, 120);
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -100);
  await page.mouse.down();
  await page.mouse.move(180, 160, { steps: 8 });
  await page.mouse.up();

  // It did move, and nothing rendered.
  await expect.poll(view).not.toBe(start);
  expect(await commits()).toBe(before);
});
