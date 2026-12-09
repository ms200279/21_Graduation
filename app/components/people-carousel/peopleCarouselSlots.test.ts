import { describe, expect, it } from "vitest";
import { getVisiblePeopleCarouselSlots } from "./peopleCarouselSlots";
import { VISIBLE_CAROUSEL_SLOTS } from "./peopleCarouselModel";
import type { PeopleCarouselItem } from "./items";

const items: PeopleCarouselItem[] = Array.from({ length: 98 }, (_, index) => ({
  id: String(index + 1),
  name: `Member ${index + 1}`,
  projectNo: index + 1,
  projectTitle: `Project ${index + 1}`,
  projectHref: `/projectspage/${index + 1}`,
  memberHref: `/peoplepage/${index + 1}`,
  authorOrder: 1,
  isGraduationCommittee: false,
}));

const defaults = {
  items,
  batchIndex: 0,
  zoneSlotInBatch: 0,
  displayRotation: 0,
  isMobile: false,
};

describe("visible people carousel slots", () => {
  it("keeps the batch boundary on member 12 instead of wrapping to member 1", () => {
    const slots = getVisiblePeopleCarouselSlots({ ...defaults, batchIndex: 1 });
    expect(slots.find((slot) => slot.isInZone)?.item.id).toBe("12");
    expect(slots).toHaveLength(VISIBLE_CAROUSEL_SLOTS);
  });

  it("does not render missing members in a partial final batch", () => {
    const slots = getVisiblePeopleCarouselSlots({
      ...defaults,
      batchIndex: 8,
      zoneSlotInBatch: 9,
    });
    expect(slots.every((slot) => slot.item !== undefined)).toBe(true);
    expect(slots.find((slot) => slot.isInZone)?.item.id).toBe("98");
    expect(slots.some((slot) => slot.slotIndex === 0)).toBe(false);
  });

  it("keeps one filtered result selectable and handles empty results", () => {
    expect(getVisiblePeopleCarouselSlots({ ...defaults, items: [] })).toEqual([]);
    const slots = getVisiblePeopleCarouselSlots({ ...defaults, items: items.slice(0, 1) });
    expect(slots).toHaveLength(1);
    expect(slots[0].isActive).toBe(true);
  });

  it("omits hidden mobile slots without duplicating members", () => {
    const slots = getVisiblePeopleCarouselSlots({ ...defaults, isMobile: true });
    expect(slots.map((slot) => slot.slotIndex)).toEqual([0, 1, 2]);
    expect(new Set(slots.map((slot) => slot.item.id)).size).toBe(slots.length);
  });
});
