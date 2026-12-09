export type Point = {
  x: number;
  y: number;
};

export function collectParticleTargets(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const pixels = context.getImageData(0, 0, width, height).data;
  const sampleGap = 2;
  const points: Point[] = [];

  for (let y = 0; y < height; y += sampleGap) {
    for (let x = 0; x < width; x += sampleGap) {
      if (pixels[(y * width + x) * 4 + 3] > 96) {
        points.push({ x, y });
      }
    }
  }

  const limit = width < 768 ? 3400 : 6800;
  if (points.length <= limit) {
    return points;
  }

  const step = points.length / limit;
  return Array.from({ length: limit }, (_, index) => points[Math.floor(index * step)]);
}

export function sampleTextPixels(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  fontFamily: string,
  originY: number,
) {
  if (!text) {
    return [];
  }

  context.clearRect(0, 0, width, height);
  context.fillStyle = "#ffffff";
  context.textAlign = "center";
  context.textBaseline = "middle";

  const maxTextWidth = width * (width < 768 ? 0.86 : 0.82);
  let fontSize = Math.min(width < 768 ? 50 : 96, width * 0.11);

  while (fontSize > 22) {
    context.font = `600 ${fontSize}px ${fontFamily}`;
    if (context.measureText(text).width <= maxTextWidth) {
      break;
    }
    fontSize -= 2;
  }

  context.fillText(text, width / 2, originY);
  return collectParticleTargets(context, width, height);
}

export function sampleJellyfishPixels(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  originY: number,
) {
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#ffffff";
  context.strokeStyle = "#ffffff";
  context.lineCap = "round";
  context.lineJoin = "round";

  const centerX = width / 2;
  const centerY = originY;
  const radius = Math.min(width * (width < 768 ? 0.2 : 0.14), height * 0.18);

  context.beginPath();
  context.moveTo(centerX - radius, centerY);
  context.bezierCurveTo(
    centerX - radius * 0.92,
    centerY - radius * 0.72,
    centerX - radius * 0.45,
    centerY - radius,
    centerX,
    centerY - radius,
  );
  context.bezierCurveTo(
    centerX + radius * 0.45,
    centerY - radius,
    centerX + radius * 0.92,
    centerY - radius * 0.72,
    centerX + radius,
    centerY,
  );
  context.lineTo(centerX + radius * 0.9, centerY + radius * 0.24);
  context.quadraticCurveTo(
    centerX + radius * 0.68,
    centerY + radius * 0.08,
    centerX + radius * 0.46,
    centerY + radius * 0.25,
  );
  context.quadraticCurveTo(
    centerX + radius * 0.23,
    centerY + radius * 0.08,
    centerX,
    centerY + radius * 0.25,
  );
  context.quadraticCurveTo(
    centerX - radius * 0.23,
    centerY + radius * 0.08,
    centerX - radius * 0.46,
    centerY + radius * 0.25,
  );
  context.quadraticCurveTo(
    centerX - radius * 0.68,
    centerY + radius * 0.08,
    centerX - radius * 0.9,
    centerY + radius * 0.24,
  );
  context.closePath();
  context.fill();

  const tentacleOffsets = [-0.7, -0.46, -0.23, 0, 0.23, 0.46, 0.7];
  context.lineWidth = Math.max(3, radius * 0.045);

  tentacleOffsets.forEach((offset, index) => {
    const startX = centerX + radius * offset;
    const startY = centerY + radius * 0.2;
    const direction = index % 2 === 0 ? -1 : 1;
    const endY = centerY + radius * (1.28 + (index % 3) * 0.15);

    context.beginPath();
    context.moveTo(startX, startY);
    context.bezierCurveTo(
      startX + radius * 0.18 * direction,
      centerY + radius * 0.58,
      startX - radius * 0.2 * direction,
      centerY + radius * 0.9,
      startX + radius * 0.12 * direction,
      endY,
    );
    context.stroke();
  });

  return collectParticleTargets(context, width, height);
}

export function shufflePoints(points: Point[]) {
  for (let index = points.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [points[index], points[randomIndex]] = [points[randomIndex], points[index]];
  }
  return points;
}
