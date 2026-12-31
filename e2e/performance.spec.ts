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
  // The edges of the map get their details last of all, after both waves of basic models (modelLoading.ts).
  const lastModel = page.waitForResponse(/\/red-line\.glb/);
  await page.goto("/en");
  await expect(page.locator("canvas")).toBeVisible();
  await lastModel;
  // Models still settling in do render. Quiet for a while means they're done.
  const quiet = () =>
    expect(async () => {
      const before = await commits();
      await page.waitForTimeout(1000);
      expect(await commits()).toBe(before);
    }).toPass();
  await quiet();

  // Up close, once the map stops, some places get their detailed version, and that does render: once each, for
  // good. So the way in is a rehearsal, and what counts is the way back, with nothing left to ask for.
  const gesture = async (wheel: number, from: [number, number], to: [number, number]) => {
    await page.mouse.move(...from);
    for (let i = 0; i < 3; i++) await page.mouse.wheel(0, wheel);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 8 });
    await page.mouse.up();
  };
  await gesture(-100, [240, 120], [180, 160]);
  await quiet();

  const before = await commits();
  expect(before).toBeGreaterThan(0);
  const view = () => page.evaluate(() => sessionStorage.getItem("one-map:camera"));
  const start = await view();

  await gesture(100, [180, 160], [240, 120]);

  // It did move, and nothing rendered.
  await expect.poll(view).not.toBe(start);
  expect(await commits()).toBe(before);
});
