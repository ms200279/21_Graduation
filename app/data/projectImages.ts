export type ProjectImageSet = {
  thumbnail: string | null;
  background: string;
  goal: string | null;
  featureMain: string | null;
  feature2: string;
  feature3: string;
  detail1: string;
  detail2: string;
  detail3: string;
};

export function getProjectImages(projectNo: number): ProjectImageSet {
  if (!Number.isInteger(projectNo) || projectNo < 1 || projectNo > 77) {
    throw new RangeError(`Project ${projectNo} has no image set`);
  }

  const folder = `/works/${String(projectNo).padStart(2, "0")}`;
  const image = (slot: string) => `${folder}/${slot}.webp`;
  return {
    thumbnail: projectNo === 42 ? null : image("thumbnail"),
    background: image("background"),
    goal: projectNo === 42 ? null : image("goal"),
    featureMain: projectNo === 42 ? null : image("feature-main"),
    feature2: image("feature-2"),
    feature3: image("feature-3"),
    detail1: image("detail-1"),
    detail2: image("detail-2"),
    detail3: image("detail-3"),
  };
}
