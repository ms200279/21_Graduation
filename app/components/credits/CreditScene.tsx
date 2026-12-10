"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";

import "@/app/styles/credits-scene.css";
import { SITE_PATHS } from "@/app/utils/routes";
import { detectWebGLSupport } from "@/app/components/mobile-shell/webglSupport";
import CreditContentOverlay from "./CreditContentOverlay";
import {
  PANEL,
  creditFragments,
  getCreditFragmentById,
  type CreditFragmentId,
} from "./creditData";
import {
  getOffscreenFragmentPosition,
  getPerspectiveFitDistance,
  getSelectedFragmentPosition,
} from "./creditSceneMath";
import {
  createLiquidBackdropTexture,
  createLiquidSurfaceTexture,
  disposeCreditFragmentTextures,
  loadCreditFragmentTextures,
} from "./creditSceneResources";
import {
  createFragment,
  disposeCreditFragment,
  MOBILE_OVERVIEW_ROTATION_Z,
} from "./creditSceneFragment";
import {
  createCreditSceneBase,
  disposeCreditSceneBase,
} from "./creditSceneSetup";

type ScenePhase = "IDLE" | "SELECTING" | "SELECTED" | "CLOSING";
type FragmentRuntime = ReturnType<typeof createFragment>;
type CreditSceneProps = {
  initialFragmentId?: CreditFragmentId | null;
};

const MOBILE_MEDIA_QUERY = "(max-width: 767px)";
const SCENE_TRANSITION_DURATION_MS = 920;
const ASSEMBLED_POSITION = new THREE.Vector3(0, 0, 0);
const CAMERA_VERTICAL_FOV_DEG = 32;
const MOBILE_OVERVIEW_FILL_RATIO = 0.76;
const MOBILE_SELECTED_CAMERA_Z = 17.4;
const DESKTOP_CAMERA_Z = 11.8;
const PANEL_BASE_ROTATION = new THREE.Euler(
  THREE.MathUtils.degToRad(-1.2),
  THREE.MathUtils.degToRad(0.8),
  0,
);

function setSelectedTarget(
  target: THREE.Vector3,
  fragment: FragmentRuntime,
  isMobile: boolean,
) {
  const selectedScale =
    fragment.data.selectedScale * (isMobile ? 0.58 : 0.72);
  target.fromArray(
    getSelectedFragmentPosition(
      fragment.centroid.x,
      fragment.polygonBounds,
      selectedScale,
      isMobile,
    ),
  );
}

function setOffscreenTarget(target: THREE.Vector3, fragment: FragmentRuntime) {
  target.fromArray(
    getOffscreenFragmentPosition(fragment.centroid.x, fragment.centroid.y),
  );
}

export default function CreditScene({
  initialFragmentId = null,
}: CreditSceneProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<ScenePhase>(
    initialFragmentId ? "SELECTED" : "IDLE",
  );
  const selectedIdRef = useRef<CreditFragmentId | null>(initialFragmentId);
  const hoveredIdRef = useRef<CreditFragmentId | null>(null);
  const pointerRef = useRef(new THREE.Vector2(0, 0));
  const pointerTargetRef = useRef(new THREE.Vector2(0, 0));
  const isMobileRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const transitionStartedAtRef = useRef<number | null>(null);
  const routeFragmentIdRef = useRef<CreditFragmentId | null>(initialFragmentId);
  const mountedFragmentIdRef = useRef(initialFragmentId);
  const selectFragmentRef = useRef<(id: CreditFragmentId) => void>(() => {});
  const closeFragmentRef = useRef<() => void>(() => {});
  const [selectedId, setSelectedId] = useState<CreditFragmentId | null>(
    initialFragmentId,
  );
  const [contentVisible, setContentVisible] = useState(Boolean(initialFragmentId));
  const [webglSupport, setWebglSupport] = useState<"ok" | "fallback" | null>(
    null,
  );
  const webglSupportRef = useRef<"ok" | "fallback">("ok");

  const selectFragmentFallback = useCallback((id: CreditFragmentId) => {
    const fragment = getCreditFragmentById(id);

    if (!fragment) {
      return;
    }

    selectedIdRef.current = id;
    phaseRef.current = "SELECTED";
    setSelectedId(id);
    setContentVisible(true);
    router.push(`${SITE_PATHS.credits}/${fragment.slug}`, { scroll: false });
  }, [router]);

  const selectFragment = useCallback((id: CreditFragmentId) => {
    if (phaseRef.current !== "IDLE") {
      return;
    }

    selectedIdRef.current = id;
    phaseRef.current = "SELECTING";
    transitionStartedAtRef.current = performance.now();
    setSelectedId(id);
    setContentVisible(false);

    const fragment = getCreditFragmentById(id);

    if (!fragment) {
      return;
    }

    router.push(`${SITE_PATHS.credits}/${fragment.slug}`, { scroll: false });
  }, [router]);

  const closeFragment = useCallback(() => {
    if (!selectedIdRef.current || phaseRef.current === "CLOSING") {
      return;
    }

    if (webglSupportRef.current === "fallback") {
      selectedIdRef.current = null;
      phaseRef.current = "IDLE";
      setSelectedId(null);
      setContentVisible(false);
      router.push(SITE_PATHS.credits, { scroll: false });
      return;
    }

    phaseRef.current = "CLOSING";
    transitionStartedAtRef.current = performance.now();
    setContentVisible(false);
    router.push(SITE_PATHS.credits, { scroll: false });
  }, [router]);

  useEffect(() => {
    const support = detectWebGLSupport();
    webglSupportRef.current = support;
    // Client-only capability detection must update the rendered fallback immediately.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWebglSupport(support);
  }, []);

  useEffect(() => {
    selectFragmentRef.current = selectFragment;
    closeFragmentRef.current = closeFragment;
  }, [selectFragment, closeFragment]);

  useEffect(() => {
    routeFragmentIdRef.current = initialFragmentId;
    hoveredIdRef.current = null;

    const isActiveSelectionRoute =
      initialFragmentId !== null &&
      selectedIdRef.current === initialFragmentId &&
      phaseRef.current === "SELECTING";
    const isActiveClosingRoute =
      initialFragmentId === null && phaseRef.current === "CLOSING";

    if (isActiveSelectionRoute || isActiveClosingRoute) {
      return;
    }

    selectedIdRef.current = initialFragmentId;
    phaseRef.current = initialFragmentId ? "SELECTED" : "IDLE";
    transitionStartedAtRef.current = null;

    const contentFrame = window.requestAnimationFrame(() => {
      setSelectedId(initialFragmentId);
      setContentVisible(Boolean(initialFragmentId));
    });

    return () => {
      window.cancelAnimationFrame(contentFrame);
    };
  }, [initialFragmentId]);

  useEffect(() => {
    creditFragments.forEach((fragment) => {
      router.prefetch(`${SITE_PATHS.credits}/${fragment.slug}`);
    });
  }, [router]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeFragmentRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;

    if (webglSupport !== "ok" || !container) {
      return;
    }

    const sceneBase = createCreditSceneBase(container);
    const { renderer, scene, camera, sceneRoot } = sceneBase;
    const liquidSurfaceTexture = createLiquidSurfaceTexture();
    const backgroundTexture = createLiquidBackdropTexture();
    const fragmentTextures = loadCreditFragmentTextures(
      renderer,
      creditFragments.map((fragment) => fragment.id),
    );
    const liquidResolution = new THREE.Vector2(1, 1);
    const liquidCoverTransform = new THREE.Vector4(1, 1, 0, 0);
    backgroundTexture.colorSpace = THREE.SRGBColorSpace;
    sceneRoot.rotation.copy(PANEL_BASE_ROTATION);
    const raycaster = new THREE.Raycaster();
    const rayPointer = new THREE.Vector2(10, 10);
    const mobileQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const fragments = creditFragments.map((fragment) =>
      createFragment(
        fragment,
        liquidSurfaceTexture,
        backgroundTexture,
        liquidResolution,
        liquidCoverTransform,
        fragmentTextures[fragment.id],
      ),
    );
    let animationFrame = 0;
    let mobileOverviewCameraDistance = MOBILE_SELECTED_CAMERA_Z;

    const updateEnvironmentFlags = () => {
      isMobileRef.current = mobileQuery.matches;
      reducedMotionRef.current = reducedMotionQuery.matches;
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();

      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      camera.aspect = width / height;
      mobileOverviewCameraDistance = getPerspectiveFitDistance({
        viewportWidth: width,
        viewportHeight: height,
        contentWidth: PANEL.top - PANEL.bottom,
        contentHeight: PANEL.right - PANEL.left,
        verticalFovDeg: CAMERA_VERTICAL_FOV_DEG,
        fillRatio: MOBILE_OVERVIEW_FILL_RATIO,
      });
      const isMobileOverview =
        isMobileRef.current && phaseRef.current === "IDLE";
      camera.position.set(
        0,
        0,
        isMobileOverview
          ? mobileOverviewCameraDistance
          : isMobileRef.current
            ? MOBILE_SELECTED_CAMERA_Z
            : DESKTOP_CAMERA_Z,
      );
      camera.updateProjectionMatrix();
      renderer.transmissionResolutionScale = isMobileRef.current ? 0.5 : 0.75;
      renderer.setSize(width, height, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.getDrawingBufferSize(liquidResolution);
    };

    const findFragmentAtPointer = () => {
      raycaster.setFromCamera(rayPointer, camera);

      const intersects = raycaster.intersectObjects(
        fragments.map((fragment) => fragment.mesh),
        false,
      );

      return intersects[0]?.object.userData.fragmentId as
        | CreditFragmentId
        | undefined;
    };

    const updateHoverFromPointer = () => {
      if (phaseRef.current !== "IDLE") {
        hoveredIdRef.current = null;
        renderer.domElement.style.cursor = "";
        return;
      }

      const hoveredId = findFragmentAtPointer();

      hoveredIdRef.current = hoveredId ?? null;
      renderer.domElement.style.cursor = hoveredId ? "pointer" : "";
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (isMobileRef.current) {
        pointerTargetRef.current.set(0, 0);
        hoveredIdRef.current = null;
        renderer.domElement.style.cursor = "";
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);

      pointerTargetRef.current.set(x, y);
      rayPointer.set(x, y);
      updateHoverFromPointer();
    };

    const handlePointerLeave = () => {
      pointerTargetRef.current.set(0, 0);
      rayPointer.set(10, 10);
      hoveredIdRef.current = null;
      renderer.domElement.style.cursor = "";
    };

    const handleClick = (event: MouseEvent) => {
      if (phaseRef.current !== "IDLE") {
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      rayPointer.set(x, y);
      const selectedFragmentId = findFragmentAtPointer();

      if (selectedFragmentId) {
        pointerTargetRef.current.set(0, 0);
        rayPointer.set(10, 10);
        hoveredIdRef.current = null;
        selectFragmentRef.current(selectedFragmentId);
      }
    };
    const handleMobileQueryChange = () => {
      updateEnvironmentFlags();
      resize();
    };

    updateEnvironmentFlags();

    const mountedFragmentId = mountedFragmentIdRef.current;
    const startsInMobileOverview =
      isMobileRef.current && mountedFragmentId === null;
    sceneRoot.rotation.z = startsInMobileOverview
      ? MOBILE_OVERVIEW_ROTATION_Z
      : PANEL_BASE_ROTATION.z;

    fragments.forEach((fragment) => {
      if (fragment.label) {
        fragment.label.material.opacity = startsInMobileOverview ? 0 : 0.82;
      }
      if (fragment.mobileLabel) {
        fragment.mobileLabel.material.opacity = startsInMobileOverview
          ? 0.96
          : 0;
      }

      if (mountedFragmentId) {
        if (fragment.data.id === mountedFragmentId) {
          setSelectedTarget(fragment.group.position, fragment, isMobileRef.current);
          fragment.group.scale.setScalar(
            fragment.data.selectedScale * (isMobileRef.current ? 0.58 : 0.72),
          );
          fragment.group.rotation.set(0.025, -0.025, 0.008);
          fragment.material.opacity = 0.8;
          if (fragment.label) fragment.label.material.opacity = 0.88;
          if (fragment.mobileLabel) fragment.mobileLabel.material.opacity = 0;
        } else {
          setOffscreenTarget(fragment.group.position, fragment);
          fragment.group.scale.setScalar(fragment.data.scale * 0.68);
          fragment.material.opacity = 0;
          if (fragment.label) fragment.label.material.opacity = 0;
          if (fragment.mobileLabel) fragment.mobileLabel.material.opacity = 0;
        }
      } else {
        setOffscreenTarget(fragment.group.position, fragment);
        fragment.group.scale.setScalar(
          fragment.data.scale * (reducedMotionRef.current ? 0.9 : 0.78),
        );
        fragment.material.opacity = reducedMotionRef.current ? 0.3 : 0.05;
        if (fragment.label) {
          fragment.label.material.opacity = startsInMobileOverview
            ? 0
            : reducedMotionRef.current
              ? 0.3
              : 0.05;
        }
        if (fragment.mobileLabel) {
          fragment.mobileLabel.material.opacity = startsInMobileOverview
            ? reducedMotionRef.current
              ? 0.96
              : 0.08
            : 0;
        }
      }
    });

    sceneRoot.add(...fragments.map((fragment) => fragment.group));

    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    mobileQuery.addEventListener("change", handleMobileQueryChange);
    reducedMotionQuery.addEventListener("change", updateEnvironmentFlags);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerleave", handlePointerLeave);
    renderer.domElement.addEventListener("click", handleClick);

    let previousFrameTime: number | null = null;
    let elapsed = 0;

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        previousFrameTime = null;
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    const animate = (timestamp: number) => {
      const rawDelta =
        previousFrameTime === null ? 0 : (timestamp - previousFrameTime) / 1000;
      previousFrameTime = timestamp;
      const delta = Math.min(Math.max(rawDelta, 0), 0.05);
      elapsed += delta;
      const reducedMotion = reducedMotionRef.current;
      const motionScale = reducedMotion ? 0.4 : 1;
      const isMobile = isMobileRef.current;
      const selectedIdValue = selectedIdRef.current;
      const isSelectedMode =
        phaseRef.current === "SELECTING" || phaseRef.current === "SELECTED";
      const isMobileOverview = isMobile && !isSelectedMode;
      const transitionDuration = reducedMotion
        ? Math.max(420, SCENE_TRANSITION_DURATION_MS * 0.55)
        : SCENE_TRANSITION_DURATION_MS;
      const transitionComplete =
        transitionStartedAtRef.current !== null &&
        performance.now() - transitionStartedAtRef.current >= transitionDuration;
      const transitionDampRate =
        phaseRef.current === "SELECTING" || phaseRef.current === "CLOSING"
          ? 6.4
          : 3.8;
      const damp = transitionComplete
        ? 1
        : 1 - Math.exp(-delta * transitionDampRate);
      const pointerDamp = 1 - Math.exp(-delta * (reducedMotion ? 5.4 : 4.2));
      const clusterFloatX = Math.cos(elapsed * 0.16) * 0.018 * motionScale;
      const clusterFloatY = Math.sin(elapsed * 0.19) * 0.026 * motionScale;
      const scenePointerX =
        isSelectedMode || isMobile ? 0 : pointerRef.current.x;
      const scenePointerY =
        isSelectedMode || isMobile ? 0 : pointerRef.current.y;
      const clusterTiltZ = isSelectedMode
        ? 0
        : Math.sin(elapsed * 0.14) * 0.012 * motionScale;

      liquidSurfaceTexture.offset.x = (elapsed * 0.008 * motionScale) % 1;
      liquidSurfaceTexture.offset.y =
        (1 + Math.sin(elapsed * 0.09) * 0.025 * motionScale) % 1;

      pointerRef.current.lerp(pointerTargetRef.current, pointerDamp);
      sceneRoot.rotation.y = THREE.MathUtils.lerp(
        sceneRoot.rotation.y,
        PANEL_BASE_ROTATION.y + scenePointerX * 0.018 * motionScale,
        damp,
      );
      sceneRoot.rotation.x = THREE.MathUtils.lerp(
        sceneRoot.rotation.x,
        PANEL_BASE_ROTATION.x - scenePointerY * 0.012 * motionScale,
        damp,
      );
      sceneRoot.rotation.z = THREE.MathUtils.lerp(
        sceneRoot.rotation.z,
        (isMobileOverview
          ? MOBILE_OVERVIEW_ROTATION_Z
          : PANEL_BASE_ROTATION.z) + clusterTiltZ,
        damp,
      );
      camera.position.x = THREE.MathUtils.lerp(
        camera.position.x,
        scenePointerX * 0.08 * motionScale,
        damp,
      );
      camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        scenePointerY * 0.06 * motionScale,
        damp,
      );
      camera.position.z = THREE.MathUtils.lerp(
        camera.position.z,
        isMobile
          ? isMobileOverview
            ? mobileOverviewCameraDistance
            : MOBILE_SELECTED_CAMERA_Z
          : DESKTOP_CAMERA_Z,
        damp,
      );
      camera.lookAt(0, 0, 0);

      fragments.forEach((fragment: FragmentRuntime, index) => {
        const isSelected = selectedIdValue === fragment.data.id;
        const isHovered =
          !isMobile && hoveredIdRef.current === fragment.data.id;
        const basePosition = fragment.basePosition
          .copy(ASSEMBLED_POSITION)
          .add(fragment.seamOffset);
        const targetPosition = fragment.targetPosition;
        const targetRotation = fragment.targetRotation;
        let targetScale = fragment.data.scale;
        let targetOpacity = 0.76;
        let targetLabelOpacity = 0.82;

        if (isSelectedMode && isSelected) {
          setSelectedTarget(targetPosition, fragment, isMobile);
          targetScale =
            fragment.data.selectedScale * (isMobile ? 0.58 : 0.72);
          targetOpacity = 0.82;
          targetLabelOpacity = 0.88;
          targetRotation.set(0.025, -0.025, 0.008);
        } else if (isSelectedMode) {
          setOffscreenTarget(targetPosition, fragment);
          targetScale = fragment.data.scale * 0.68;
          targetOpacity = 0;
          targetLabelOpacity = 0;
          targetRotation.set(
            fragment.baseRotation.x + (index < 2 ? 0.08 : -0.08),
            fragment.baseRotation.y + (index % 2 === 0 ? 0.12 : -0.12),
            fragment.baseRotation.z + (index < 2 ? 0.04 : -0.04),
          );
        } else {
          const floatA = Math.sin(elapsed * (0.22 + index * 0.01) + fragment.data.seed);
          const floatB = Math.cos(elapsed * (0.18 + index * 0.008) - fragment.data.seed);
          const floatC = Math.sin(elapsed * 0.12 + fragment.data.seed * 1.7);
          const depthFactor = 1 + Math.abs(basePosition.z) * 0.16;

          targetPosition.copy(basePosition);
          targetPosition.x += clusterFloatX + floatB * 0.008 * motionScale;
          targetPosition.y += clusterFloatY + floatA * 0.01 * motionScale;
          targetPosition.z += floatC * 0.006 * motionScale;
          targetPosition.x += scenePointerX * 0.028 * depthFactor * motionScale;
          targetPosition.y += scenePointerY * 0.018 * depthFactor * motionScale;
          targetPosition.z += isHovered ? 0.075 : 0;
          targetScale = fragment.data.scale * (isHovered ? 1.045 : 1);
          targetRotation.set(
            fragment.baseRotation.x + floatA * 0.008 * motionScale,
            fragment.baseRotation.y + floatB * 0.01 * motionScale,
            fragment.baseRotation.z + floatC * 0.006 * motionScale,
          );
        }

        fragment.group.position.lerp(targetPosition, damp);
        fragment.group.scale.lerp(
          fragment.targetScaleVector.set(targetScale, targetScale, targetScale),
          damp,
        );
        fragment.group.rotation.x = THREE.MathUtils.lerp(
          fragment.group.rotation.x,
          targetRotation.x,
          damp,
        );
        fragment.group.rotation.y = THREE.MathUtils.lerp(
          fragment.group.rotation.y,
          targetRotation.y,
          damp,
        );
        fragment.group.rotation.z = THREE.MathUtils.lerp(
          fragment.group.rotation.z,
          targetRotation.z,
          damp,
        );
        const hoverTiltX =
          !isMobile && isHovered && !isSelectedMode
            ? -pointerRef.current.y * 0.38 * motionScale
            : 0;
        const hoverTiltY =
          !isMobile && isHovered && !isSelectedMode
            ? pointerRef.current.x * 0.46 * motionScale
            : 0;
        fragment.hoverPivot.rotation.x = THREE.MathUtils.lerp(
          fragment.hoverPivot.rotation.x,
          hoverTiltX,
          damp,
        );
        fragment.hoverPivot.rotation.y = THREE.MathUtils.lerp(
          fragment.hoverPivot.rotation.y,
          hoverTiltY,
          damp,
        );
        fragment.material.opacity = THREE.MathUtils.lerp(
          fragment.material.opacity,
          targetOpacity,
          damp,
        );
        if (fragment.label) {
          fragment.label.material.opacity = THREE.MathUtils.lerp(
            fragment.label.material.opacity,
            isMobileOverview ? 0 : targetLabelOpacity,
            damp,
          );
        }
        if (fragment.mobileLabel) {
          fragment.mobileLabel.material.opacity = THREE.MathUtils.lerp(
            fragment.mobileLabel.material.opacity,
            isMobileOverview ? 0.96 : 0,
            damp,
          );
        }
        fragment.liquidUniforms.time.value = elapsed * motionScale;
        fragment.liquidUniforms.hover.value = THREE.MathUtils.lerp(
          fragment.liquidUniforms.hover.value,
          isHovered && !isSelectedMode ? 1 : 0,
          damp,
        );
        const targetColorAmount = isMobile
          ? 1
          : isSelectedMode
            ? isSelected
              ? 1
              : 0
            : isHovered
              ? 1
              : 0;
        fragment.liquidUniforms.colorAmount.value = THREE.MathUtils.lerp(
          fragment.liquidUniforms.colorAmount.value,
          targetColorAmount,
          damp,
        );
      });

      if (transitionComplete) {
        transitionStartedAtRef.current = null;

        if (phaseRef.current === "SELECTING") {
          phaseRef.current = "SELECTED";

          if (routeFragmentIdRef.current === selectedIdRef.current) {
            setContentVisible(true);
          }
        } else if (phaseRef.current === "CLOSING") {
          phaseRef.current = "IDLE";
          selectedIdRef.current = null;
          setSelectedId(null);
        }
      }

      renderer.render(scene, camera);
      animationFrame = window.requestAnimationFrame(animate);
    };

    animationFrame = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerleave", handlePointerLeave);
      renderer.domElement.removeEventListener("click", handleClick);
      mobileQuery.removeEventListener("change", handleMobileQueryChange);
      reducedMotionQuery.removeEventListener("change", updateEnvironmentFlags);
      renderer.domElement.remove();
      fragments.forEach(disposeCreditFragment);
      liquidSurfaceTexture.dispose();
      backgroundTexture.dispose();
      disposeCreditFragmentTextures(fragmentTextures);
      disposeCreditSceneBase(sceneBase);
    };
  }, [webglSupport]);

  return (
    <section
      className={[
        "credits-scene",
        initialFragmentId ? "credits-scene--detail" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Credits"
    >
      {webglSupport === "ok" ? (
        <div ref={containerRef} className="credits-scene__canvas-wrap" />
      ) : null}
      {webglSupport === "fallback" && !selectedId ? (
        <div className="credits-scene__fallback">
          {creditFragments.map((fragment) => (
            <button
              key={fragment.id}
              type="button"
              className="credits-scene__fallback-button"
              onClick={() => selectFragmentFallback(fragment.id)}
            >
              {fragment.label}
            </button>
          ))}
        </div>
      ) : null}
      <CreditContentOverlay
        selectedId={selectedId}
        isVisible={contentVisible}
        onClose={closeFragment}
      />
    </section>
  );
}
