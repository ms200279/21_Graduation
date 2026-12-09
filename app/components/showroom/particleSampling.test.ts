import { describe, expect, it, vi } from "vitest";
import { collectParticleTargets, sampleTextPixels, shufflePoints } from "./particleSampling";

function pixelContext(width: number, height: number, alpha = 255) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 3; index < data.length; index += 4) data[index] = alpha;
  return { getImageData: () => ({ data }) } as unknown as CanvasRenderingContext2D;
}

describe("particle sampling", () => {
  it("samples opaque pixels on the existing two-pixel grid", () => {
    expect(collectParticleTargets(pixelContext(4, 4), 4, 4)).toEqual([
      { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 }, { x: 2, y: 2 },
    ]);
    expect(collectParticleTargets(pixelContext(4, 4, 96), 4, 4)).toEqual([]);
  });

  it("bounds GPU work to the mobile and desktop particle budgets", () => {
    expect(collectParticleTargets(pixelContext(200, 200), 200, 200)).toHaveLength(3400);
    expect(collectParticleTargets(pixelContext(800, 200), 800, 200)).toHaveLength(6800);
  });

  it("clears the submitted empty text without reading canvas pixels", () => {
    const getImageData = vi.fn();
    expect(sampleTextPixels({ getImageData } as unknown as CanvasRenderingContext2D,
      800, 600, "", "sans-serif", 300)).toEqual([]);
    expect(getImageData).not.toHaveBeenCalled();
  });

  it("shuffles without losing or duplicating target coordinates", () => {
    const points = [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }];
    expect(shufflePoints([...points])).toEqual(expect.arrayContaining(points));
    expect(shufflePoints([])).toEqual([]);
  });
});
