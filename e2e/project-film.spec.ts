import { expect, test } from "@playwright/test";

test("an optional film follows Detail and shares the section navigation", async ({ page }) => {
  await page.goto("/projectspage/02");
  const sections = page.getByRole("navigation", { name: "Project sections" });
  await expect(sections.getByRole("button")).toHaveCount(8);
  await sections.getByRole("button", { name: "Go to project section 8" }).click();
  const player = page.getByTitle("Proppick 작품 영상");
  await expect(player).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/vvdYjQ84YSs");
  await sections.getByRole("button", { name: "Go to project section 7" }).click();
  await expect(player).toHaveCount(0);

  await page.goto("/projectspage/01");
  await expect(sections.getByRole("button")).toHaveCount(7);
  await expect(page.getByRole("heading", { name: "Film", exact: true })).toHaveCount(0);
});
