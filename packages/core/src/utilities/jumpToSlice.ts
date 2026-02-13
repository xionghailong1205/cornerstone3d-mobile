import { vec3 } from 'gl-matrix';
import * as metaData from '../metaData';
import clip from './clip';
import type {
  IImageVolume,
  ImageSliceData,
  IStackViewport,
  IVolumeViewport,
  JumpToSliceOptions,
  Point3,
  VolumeActor,
} from '../types';
import scroll from './scroll';
import getEnabledElement from '../getEnabledElement';
import StackViewport from '../RenderingEngine/StackViewport';
import VolumeViewport from '../RenderingEngine/VolumeViewport';
import getTargetVolumeAndSpacingInNormalDir from './getTargetVolumeAndSpacingInNormalDir';
import getSliceRange from './getSliceRange';
import getClosestStackImageIndexForPoint from './getClosestStackImageIndexForPoint';

/**
 * It uses the imageIndex in the Options to scroll to the slice that is intended.
 * It works for both Stack and Volume viewports. In VolumeViewports, the imageIndex
 * should be given with respect to the index in the 3D image in the view direction
 * (i.e. the index of the slice in Axial, Sagittal, Coronal, or Oblique).
 *
 * @param element - the HTML Div element scrolling inside
 * @param options - the options used for jumping to a slice
 * @returns Promise that resolves to ImageIdIndex
 */
async function jumpToSlice(
  element: HTMLDivElement,
  options = {} as JumpToSliceOptions
): Promise<void> {
  const {
    debounceLoading,
    volumeId,
    referencedImageId,
    worldPos,
    viewPlaneNormal,
  } = options;
  let { imageIndex } = options;
  const enabledElement = getEnabledElement(element);

  if (!enabledElement) {
    throw new Error('Element has been disabled');
  }

  const { viewport } = enabledElement;

  if (viewPlaneNormal && viewport instanceof VolumeViewport) {
    const camera = viewport.getCamera();

    // Check if we need to update the camera
    const currentNormal = camera.viewPlaneNormal;
    if (
      Math.abs(currentNormal[0] - viewPlaneNormal[0]) > 1e-3 ||
      Math.abs(currentNormal[1] - viewPlaneNormal[1]) > 1e-3 ||
      Math.abs(currentNormal[2] - viewPlaneNormal[2]) > 1e-3
    ) {
      viewport.setCamera({ viewPlaneNormal });
    }
  }

  if (imageIndex === undefined && referencedImageId) {
    if (viewport instanceof StackViewport) {
      imageIndex = viewport.getImageIds().indexOf(referencedImageId);
    } else if (viewport instanceof VolumeViewport) {
      imageIndex = _getVolumeSliceIndexFromImageId(
        viewport as IVolumeViewport,
        referencedImageId,
        volumeId
      );
    }
  }

  if (imageIndex === undefined && worldPos) {
    if (viewport instanceof StackViewport) {
      const index = getClosestStackImageIndexForPoint(worldPos, viewport);

      if (index !== null) {
        imageIndex = index;
      } else {
        // Fallback: Try to find the closest image by brute force scan in case the stack is not sorted
        // or getClosestStackImageIndexForPoint failed for some reason.
        const imageIds = viewport.getImageIds();
        let minDistance = Infinity;
        let minIndex = -1;

        for (let i = 0; i < imageIds.length; i++) {
          const imagePlane = metaData.get('imagePlaneModule', imageIds[i]);
          if (
            imagePlane?.imagePositionPatient &&
            imagePlane?.columnCosines &&
            imagePlane?.rowCosines
          ) {
            const ipp = imagePlane.imagePositionPatient;
            // Calculate normal
            const rowCosines = imagePlane.rowCosines;
            const colCosines = imagePlane.columnCosines;
            const normal = vec3.create();
            vec3.cross(normal, rowCosines, colCosines);
            vec3.normalize(normal, normal);

            // Distance
            const vec = vec3.create();
            vec3.subtract(vec, worldPos, ipp);
            const dist = Math.abs(vec3.dot(vec, normal));

            if (dist < minDistance) {
              minDistance = dist;
              minIndex = i;
            }
          }
        }

        if (minIndex !== -1) {
          imageIndex = minIndex;
        }
      }
    } else if (viewport instanceof VolumeViewport) {
      const { imageVolume } = getTargetVolumeAndSpacingInNormalDir(
        viewport,
        viewport.getCamera(),
        volumeId
      );

      if (!imageVolume) {
        return;
      }

      imageIndex = _getVolumeSliceIndexFromWorldPos(
        viewport as IVolumeViewport,
        imageVolume,
        worldPos
      );

      console.log("计算出来的 ImageIndex:", imageIndex);
    }
  }

  if (imageIndex === undefined) {
    throw new Error(
      'imageIndex, worldPos or referencedImageId must be provided'
    );
  }

  const { imageIndex: currentImageIndex, numberOfSlices } = _getImageSliceData(
    viewport,
    debounceLoading
  );

  const imageIndexToJump = _getImageIndexToJump(numberOfSlices, imageIndex);
  const delta = imageIndexToJump - currentImageIndex;

  scroll(viewport, { delta, debounceLoading, volumeId });
}

function _getImageSliceData(
  viewport: IStackViewport | IVolumeViewport,
  debounceLoading?: boolean
): ImageSliceData {
  if (viewport instanceof StackViewport) {
    return {
      numberOfSlices: viewport.getImageIds().length,
      imageIndex: debounceLoading
        ? viewport.getTargetImageIdIndex()
        : viewport.getCurrentImageIdIndex(),
    };
  }
  return {
    numberOfSlices: viewport.getNumberOfSlices(),
    imageIndex: viewport.getSliceIndex(),
  };
}

function _getImageIndexToJump(
  numberOfSlices: number,
  imageIndex: number
): number {
  const lastSliceIndex = numberOfSlices - 1;

  return clip(imageIndex, 0, lastSliceIndex);
}

function _getVolumeSliceIndexFromImageId(
  viewport: IVolumeViewport,
  imageId: string,
  volumeId?: string
): number {
  const { imageVolume } = getTargetVolumeAndSpacingInNormalDir(
    viewport,
    viewport.getCamera(),
    volumeId
  );

  if (!imageVolume) {
    return;
  }

  const { imageIds } = imageVolume;
  const imageIndex = imageIds.indexOf(imageId);

  if (imageIndex === -1) {
    return;
  }

  return imageIndex;
}

// 这里为什么不接受 viewPlaneNormal 作为参数？
function _getVolumeSliceIndexFromWorldPos(
  viewport: IVolumeViewport,
  imageVolume: IImageVolume,
  worldPos: Point3
): number {
  const { spacingInNormalDirection, actorUID } = getTargetVolumeAndSpacingInNormalDir(
    viewport,
    viewport.getCamera(),
    imageVolume.volumeId
  );

  const camera = viewport.getCamera();
  const { viewPlaneNormal, focalPoint } = camera;

  let actorEntry = viewport.getActors().find((a) => a.uid === actorUID);

  if (!actorEntry) {
    actorEntry = viewport
      .getActors()
      .find((a) => a.uid === imageVolume.volumeId);
  }

  if (!actorEntry) {
    return;
  }

  const volumeActor = actorEntry.actor as VolumeActor;
  const sliceRange = getSliceRange(volumeActor, viewPlaneNormal, focalPoint);

  const { min, max } = sliceRange;

  const rangeForImage = getSliceRange(volumeActor, viewPlaneNormal, worldPos);
  const current = rangeForImage.current;

  const numberOfSlices = Math.round((max - min) / spacingInNormalDirection) + 1;
  let imageIndex = ((current - min) / (max - min)) * numberOfSlices;
  imageIndex = Math.floor(imageIndex);

  return imageIndex;
}

export { jumpToSlice };
