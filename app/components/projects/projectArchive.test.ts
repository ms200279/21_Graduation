import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import people from "@/app/data/people.json";
import { PROJECT_DETAILS } from "./projectData";
import { getProjectImages } from "@/app/data/projectImages";

describe("exhibition handoff", () => {
  it("ships an image for every project slot", () => {
    for (const project of PROJECT_DETAILS) {
      for (const [slot, url] of Object.entries(getProjectImages(project.id))) {
        if (url === null) {
          expect(project.id).toBe(42);
          expect(["thumbnail", "goal", "featureMain"]).toContain(slot);
          continue;
        }
        expect(url).toMatch(/^\/works\/\d{2}\/[a-z0-9-]+\.webp$/);
        expect(existsSync(join(process.cwd(), "public", url))).toBe(true);
      }
    }
  });

  it("attaches optional YouTube IDs only to submitted projects", () => {
    expect(PROJECT_DETAILS.find((p) => p.id === 1)?.youtubeId).toBeUndefined();
    expect(PROJECT_DETAILS.find((p) => p.id === 2)?.youtubeId).toBe("vvdYjQ84YSs");
    for (const p of PROJECT_DETAILS) {
      if (p.youtubeId) expect(p.youtubeId).toMatch(/^[\w-]{11}$/);
    }
  });

  it("keeps mobile numbers out of published contact data", () => {
    for (const person of people) {
      expect(person).not.toHaveProperty("phone");
      if (person.email) {
        expect(person.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
        expect(person.email).not.toMatch(/(?:01[016789]|\+82[ -]?1[016789])[ .-]?\d{3,4}[ .-]?\d{4}/);
      }
    }
  });
});
