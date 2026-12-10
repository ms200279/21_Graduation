import { expect, test } from "@playwright/test";

test("a single line-mode wheel tick snaps to the next project section", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/projectspage/02");
  const scroll = page.locator(".project-detail-scroll");
  const active = page.locator('.project-detail-progress [aria-current="step"]');
  await expect(active).toHaveAttribute("aria-label", "Go to project section 1");
  await scroll.dispatchEvent("wheel", { deltaMode: 1, deltaY: 1, cancelable: true });
  await expect(active).toHaveAttribute("aria-label", "Go to project section 2");
  await expect.poll(() => scroll.evaluate((node) => {
    const target = node.querySelectorAll(".project-detail-section")[1];
    return Math.abs(target.getBoundingClientRect().top - node.getBoundingClientRect().top);
  })).toBeLessThan(2);
});

test("mobile people scrolling changes the zone without scrolling the document", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto("/peoplepage");
  const scroll = page.locator(".mobile-people-scroll");
  const cards = scroll.locator(".mobile-people-card");
  await expect(cards.first()).toHaveCSS("opacity", "1");
  const initialWindowY = await page.evaluate(() => window.scrollY);
  await scroll.evaluate((node) => {
    const cards = node.querySelectorAll<HTMLElement>(".mobile-people-card");
    node.scrollTop = cards[12].offsetTop - cards[0].offsetTop;
  });
  await expect(cards.nth(12)).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  await expect(cards.first()).toHaveCSS("opacity", "0");
  await scroll.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await expect(scroll.locator("footer")).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(initialWindowY);
});

test("selecting a thumbnail promotes its film and keeps the slot focused", async ({ page }) => {
  await page.goto("/");
  const slot = page.getByRole("button", { name: "Move media to the main player" });
  await slot.focus();
  await slot.press("Enter");
  await expect(page.locator(".landing-media-item--main video")).toHaveAccessibleName("media film");
  await expect(page.getByRole("button", { name: "Move main to the main player" })).toBeFocused();
});
