import * as THREE from "three";
import {
  CREDIT_FRAGMENT_POLYGONS,
  CREDIT_GEOMETRY_MAP,
  type CreditFragmentData,
  type CreditFragmentId,
  type FragmentPoint,
} from "./creditData";
import {
  getPolygonBounds,
  getPolygonCentroid,
  isPointInsidePolygon,
  scoreLabelPosition,
  type CreditLabelCorner,
} from "./creditSceneMath";
import { createCreditFragmentGeometry } from "./creditSceneGeometry";
import { createCreditFragmentMaterial } from "./creditSceneMaterial";

export const MOBILE_OVERVIEW_ROTATION_Z = Math.PI / 2;
const SEAM = 0.085;
const SIDE_FRAGMENT_SEAM_OFFSET = 0.075;
const MOBILE_LABEL_LINES: Record<CreditFragmentId, readonly string[]> = {
  "01": ["sensibility"],
  "02": ["학부장님", "한마디"],
  "03": ["21대", "준비위원회"],
  "04": ["웹사이트", "제작후기"],
  "05": ["Archive"],
};

function findLabelPosition(
  polygon: readonly FragmentPoint[],
  width: number,
  height: number,
  fallbackX: number,
  fallbackY: number,
  corner: CreditLabelCorner,
) {
  const bounds = getPolygonBounds(polygon);
  const padding = 0.13;
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const minX = bounds.minX + halfWidth + padding;
  const maxX = bounds.maxX - halfWidth - padding;
  const minY = bounds.minY + halfHeight + padding;
  const maxY = bounds.maxY - halfHeight - padding;
  const steps = 36;
  let bestPosition: THREE.Vector2 | null = null;
  let bestScore = -Infinity;

  for (let yIndex = 0; yIndex <= steps; yIndex += 1) {
    const y = THREE.MathUtils.lerp(minY, maxY, yIndex / steps);

    for (let xIndex = 0; xIndex <= steps; xIndex += 1) {
      const x = THREE.MathUtils.lerp(minX, maxX, xIndex / steps);
      const samplePoints = [
        [x - halfWidth, y - halfHeight],
        [x, y - halfHeight],
        [x + halfWidth, y - halfHeight],
        [x - halfWidth, y],
        [x, y],
        [x + halfWidth, y],
        [x - halfWidth, y + halfHeight],
        [x, y + halfHeight],
        [x + halfWidth, y + halfHeight],
      ] as const;

      if (!samplePoints.every(([sampleX, sampleY]) =>
        isPointInsidePolygon(sampleX, sampleY, polygon),
      )) {
        continue;
      }

      const score = scoreLabelPosition(x, y, corner);

      if (score > bestScore) {
        bestScore = score;
        bestPosition = new THREE.Vector2(x, y);
      }
    }
  }

  return bestPosition ?? new THREE.Vector2(fallbackX, fallbackY);
}

function createFragmentLabel(
  title: string,
  polygon: readonly FragmentPoint[],
  centroidX: number,
  centroidY: number,
  corner: "top-left" | "top-right" | "bottom-right",
  {
    lines = [title],
    fontSize = 36,
    labelHeight = 0.25,
    rotationZ = 0,
  }: {
    lines?: readonly string[];
    fontSize?: number;
    labelHeight?: number;
    rotationZ?: number;
  } = {},
) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const horizontalPadding = 20;
  const verticalPadding = 12;
  const lineHeight = Math.ceil(fontSize * 1.16);

  if (!context) {
    return null;
  }

  context.font = `600 ${fontSize}px Pretendard, sans-serif`;
  const textWidth = Math.ceil(
    Math.max(...lines.map((line) => context.measureText(line).width)),
  );
  canvas.width = textWidth + horizontalPadding * 2;
  canvas.height = lineHeight * lines.length + verticalPadding * 2;
  context.font = `600 ${fontSize}px Pretendard, sans-serif`;
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillStyle = "rgba(32, 60, 96, 0.92)";
  lines.forEach((line, index) => {
    context.fillText(
      line,
      horizontalPadding,
      verticalPadding + lineHeight * (index + 0.5),
    );
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const labelWidth = labelHeight * (canvas.width / canvas.height);
  const isQuarterTurn = Math.abs(Math.sin(rotationZ)) > 0.5;
  const labelPosition = findLabelPosition(
    polygon,
    isQuarterTurn ? labelHeight : labelWidth,
    isQuarterTurn ? labelWidth : labelHeight,
    centroidX,
    centroidY,
    corner,
  );
  const geometry = new THREE.PlaneGeometry(labelWidth, labelHeight);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);

  mesh.position.set(
    labelPosition.x - centroidX,
    labelPosition.y - centroidY,
    0.1,
  );
  mesh.rotation.z = rotationZ;
  mesh.renderOrder = 3;

  return { mesh, material, geometry, texture };
}

export function createFragment(
  data: CreditFragmentData,
  liquidSurfaceTexture: THREE.Texture,
  backgroundTexture: THREE.Texture,
  liquidResolution: THREE.Vector2,
  liquidCoverTransform: THREE.Vector4,
  fragmentTexture: THREE.Texture,
) {
  const polygon = CREDIT_FRAGMENT_POLYGONS[CREDIT_GEOMETRY_MAP[data.id]];
  const geometry = createCreditFragmentGeometry(polygon);
  const [centroidX, centroidY] = getPolygonCentroid(polygon);
  const polygonBounds = getPolygonBounds(polygon);
  const seamDirection = new THREE.Vector2(centroidX, centroidY);

  if (seamDirection.lengthSq() > 0) {
    seamDirection.normalize().multiplyScalar(SEAM);
  }

  if (data.id === "01") {
    seamDirection.x -= SIDE_FRAGMENT_SEAM_OFFSET;
  } else if (data.id === "04") {
    seamDirection.x += SIDE_FRAGMENT_SEAM_OFFSET;
  }

  const material = createCreditFragmentMaterial(
    fragmentTexture,
    liquidSurfaceTexture,
    data.seed,
  );
  const liquidUniforms = {
    backdrop: { value: backgroundTexture },
    resolution: { value: liquidResolution },
    coverTransform: { value: liquidCoverTransform },
    time: { value: 0 },
    hover: { value: 0 },
    colorAmount: { value: 0 },
    seed: { value: data.seed },
  };

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLiquidBackdrop = liquidUniforms.backdrop;
    shader.uniforms.uLiquidResolution = liquidUniforms.resolution;
    shader.uniforms.uLiquidCoverTransform = liquidUniforms.coverTransform;
    shader.uniforms.uLiquidTime = liquidUniforms.time;
    shader.uniforms.uLiquidHover = liquidUniforms.hover;
    shader.uniforms.uLiquidColorAmount = liquidUniforms.colorAmount;
    shader.uniforms.uLiquidSeed = liquidUniforms.seed;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        `uniform sampler2D uLiquidBackdrop;
uniform vec2 uLiquidResolution;
uniform vec4 uLiquidCoverTransform;
uniform float uLiquidTime;
uniform float uLiquidHover;
uniform float uLiquidColorAmount;
uniform float uLiquidSeed;

vec3 sampleLiquidBackdrop(vec2 screenUv, vec2 offset) {
  vec2 uv = (screenUv + offset) * uLiquidCoverTransform.xy +
    uLiquidCoverTransform.zw;
  return texture2D(uLiquidBackdrop, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
}

void main() {`,
      )
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>

vec2 liquidScreenUv = gl_FragCoord.xy / max(uLiquidResolution, vec2(1.0));
float liquidPhase = uLiquidTime * 0.28 + uLiquidSeed * 2.4;
vec2 liquidFlow = vec2(
  sin(liquidScreenUv.y * 21.0 + liquidPhase) +
    sin((liquidScreenUv.x + liquidScreenUv.y) * 15.0 - liquidPhase * 0.72),
  cos(liquidScreenUv.x * 19.0 - liquidPhase * 0.84) +
    cos((liquidScreenUv.x - liquidScreenUv.y) * 17.0 + liquidPhase * 0.58)
) * 0.5;
float liquidEdge = pow(1.0 - clamp(abs(normal.z), 0.0, 1.0), 1.35);
vec2 liquidDistortion = (
  liquidFlow * (0.005 + uLiquidHover * 0.0025) +
  normal.xy * (0.016 + uLiquidHover * 0.007)
) * liquidEdge;
vec2 liquidChromaAxis = length(normal.xy) > 0.001
  ? normalize(normal.xy)
  : vec2(1.0, 0.0);
float liquidChromaSpread = liquidEdge * (0.0035 + uLiquidHover * 0.0025);
vec3 liquidRefracted = vec3(
  sampleLiquidBackdrop(
    liquidScreenUv,
    liquidDistortion + liquidChromaAxis * liquidChromaSpread
  ).r,
  sampleLiquidBackdrop(liquidScreenUv, liquidDistortion).g,
  sampleLiquidBackdrop(
    liquidScreenUv,
    liquidDistortion - liquidChromaAxis * liquidChromaSpread
  ).b
);
liquidRefracted = mix(
  liquidRefracted,
  vec3(0.125, 0.235, 0.376),
  0.07
);
float liquidMix = clamp(
  liquidEdge * (0.46 + uLiquidHover * 0.16),
  0.0,
  0.68
);
#ifdef USE_MAP
  vec2 liquidImageUv = clamp(
    vMapUv + liquidDistortion * 0.32,
    vec2(0.001),
    vec2(0.999)
  );
  vec2 liquidImageChroma = liquidChromaAxis * liquidChromaSpread * 0.72;
  vec3 liquidImageRefracted = vec3(
    texture2D(map, clamp(liquidImageUv + liquidImageChroma, vec2(0.001), vec2(0.999))).r,
    texture2D(map, liquidImageUv).g,
    texture2D(map, clamp(liquidImageUv - liquidImageChroma, vec2(0.001), vec2(0.999))).b
  );
  float liquidImageMix = clamp(
    liquidEdge * (0.42 + uLiquidHover * 0.14),
    0.0,
    0.58
  );
  gl_FragColor.rgb = mix(gl_FragColor.rgb, liquidImageRefracted, liquidImageMix);
#endif
gl_FragColor.rgb = mix(gl_FragColor.rgb, liquidRefracted, liquidMix);
float liquidLuminance = dot(
  gl_FragColor.rgb,
  vec3(0.2126, 0.7152, 0.0722)
);
gl_FragColor.rgb = mix(
  vec3(liquidLuminance),
  gl_FragColor.rgb,
  uLiquidColorAmount
);`,
      );
  };
  material.customProgramCacheKey = () => "credits-liquid-glass-v3";
  const mesh = new THREE.Mesh(geometry, material);
  const group = new THREE.Group();
  const hoverPivot = new THREE.Group();
  const baseRotation = new THREE.Euler(
    data.rotation[0],
    data.rotation[1],
    data.rotation[2],
  );
  const label = createFragmentLabel(
    data.title,
    polygon,
    centroidX,
    centroidY,
    data.id === "02"
      ? "top-left"
      : data.id === "03"
        ? "top-right"
        : "bottom-right",
  );
  const mobileLabelLines = MOBILE_LABEL_LINES[data.id];
  const mobileLabel = createFragmentLabel(
    data.title,
    polygon,
    centroidX,
    centroidY,
    data.id === "02"
      ? "top-left"
      : data.id === "03"
        ? "top-right"
        : "bottom-right",
    {
      lines: mobileLabelLines,
      fontSize: 46,
      labelHeight: mobileLabelLines.length === 1 ? 0.5 : 0.84,
      rotationZ: -MOBILE_OVERVIEW_ROTATION_Z,
    },
  );

  mesh.renderOrder = 2;
  hoverPivot.position.set(centroidX, centroidY, 0);
  mesh.position.set(-centroidX, -centroidY, 0);
  mesh.userData.fragmentId = data.id;
  hoverPivot.add(mesh);

  if (label) {
    hoverPivot.add(label.mesh);
  }
  if (mobileLabel) {
    mobileLabel.material.opacity = 0;
    hoverPivot.add(mobileLabel.mesh);
  }

  group.add(hoverPivot);
  group.scale.setScalar(data.scale);
  group.rotation.copy(baseRotation);

  return {
    data,
    group,
    hoverPivot,
    mesh,
    material,
    label,
    mobileLabel,
    liquidUniforms,
    baseRotation,
    centroid: new THREE.Vector3(centroidX, centroidY, 0),
    polygonBounds,
    seamOffset: new THREE.Vector3(seamDirection.x, seamDirection.y, 0),
    basePosition: new THREE.Vector3(),
    targetPosition: new THREE.Vector3(),
    targetRotation: new THREE.Euler(),
    targetScaleVector: new THREE.Vector3(),
  };
}

export function disposeCreditFragment(fragment: ReturnType<typeof createFragment>) {
  fragment.mesh.geometry.dispose();
  fragment.material.dispose();
  for (const label of [fragment.label, fragment.mobileLabel]) {
    label?.geometry.dispose();
    label?.material.dispose();
    label?.texture.dispose();
  }
}
