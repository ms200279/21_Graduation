import type { PeopleCarouselItem } from "./items";
import {
  VISIBLE_CAROUSEL_SLOTS,
  shouldOmitWrappedCarouselSlot,
  isMobileCarouselSlotVisible,
  isSlotInGlassEffectWindow,
  isCarouselCardFacingFront,
} from "./peopleCarouselModel";

export function getVisiblePeopleCarouselSlots({
  items,
  batchIndex,
  zoneSlotInBatch,
  displayRotation,
  isMobile,
}: {
  items: readonly PeopleCarouselItem[];
  batchIndex: number;
  zoneSlotInBatch: number;
  displayRotation: number;
  isMobile: boolean;
}) {
  const slotAngleStep = 360 / VISIBLE_CAROUSEL_SLOTS;
  const startIndex = batchIndex * VISIBLE_CAROUSEL_SLOTS;

  return Array.from({ length: VISIBLE_CAROUSEL_SLOTS }, (_, slotIndex) => {
    const itemIndex = startIndex + slotIndex;

    if (
      shouldOmitWrappedCarouselSlot({
        batchIndex,
        slotIndex,
        zoneSlotInBatch,
        itemCount: items.length,
        batchSize: VISIBLE_CAROUSEL_SLOTS,
      }) ||
      (isMobile &&
        !isMobileCarouselSlotVisible(
          slotIndex,
          zoneSlotInBatch,
          VISIBLE_CAROUSEL_SLOTS,
        ))
    ) {
      return null;
    }

    const item = items[itemIndex];

    return {
      slotIndex,
      item,
      itemIndex,
      isActive: slotIndex === zoneSlotInBatch,
      isVisibleGlass: isSlotInGlassEffectWindow(
        slotIndex,
        zoneSlotInBatch,
        VISIBLE_CAROUSEL_SLOTS,
      ),
      isInZone: slotIndex === zoneSlotInBatch,
      angle: -slotIndex * slotAngleStep,
      isFacingFront: isCarouselCardFacingFront(
        displayRotation - slotIndex * slotAngleStep,
      ),
    };
  }).filter((slot): slot is NonNullable<typeof slot> => slot !== null);
}
