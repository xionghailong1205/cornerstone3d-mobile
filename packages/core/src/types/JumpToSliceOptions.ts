import type Point3 from './Point3';

type JumpToSliceOptions = {
  imageIndex?: number;
  referencedImageId?: string;
  debounceLoading?: boolean;
  volumeId?: string;
  worldPos?: Point3;
  viewPlaneNormal?: Point3;
};

export type { JumpToSliceOptions as default };
