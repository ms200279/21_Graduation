import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { creditFragments } from "./creditData";
import { createFragment, disposeCreditFragment } from "./creditSceneFragment";

describe("credit fragment resources", () => {
  it("disposes owned resources while preserving shared scene textures", () => {
    const canvasContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(null);
    const surface = new THREE.Texture();
    const backdrop = new THREE.Texture();
    const image = new THREE.Texture();
    try {
      const fragment = createFragment(
        creditFragments[0], surface, backdrop,
        new THREE.Vector2(800, 600), new THREE.Vector4(1, 1, 0, 0), image,
      );
      const geometryDispose = vi.spyOn(fragment.mesh.geometry, "dispose");
      const materialDispose = vi.spyOn(fragment.material, "dispose");
      const sharedDisposals = [surface, backdrop, image].map((texture) =>
        vi.spyOn(texture, "dispose"),
      );

      disposeCreditFragment(fragment);

      expect(geometryDispose).toHaveBeenCalledOnce();
      expect(materialDispose).toHaveBeenCalledOnce();
      for (const dispose of sharedDisposals) expect(dispose).not.toHaveBeenCalled();
      expect(fragment.mesh.userData.fragmentId).toBe(creditFragments[0].id);
    } finally {
      canvasContext.mockRestore();
      surface.dispose();
      backdrop.dispose();
      image.dispose();
    }
  });
});
