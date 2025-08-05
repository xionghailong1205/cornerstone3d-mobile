import type { Types } from '@cornerstonejs/core';
import { BaseVolumeViewport, getEnabledElement } from '@cornerstonejs/core';
import { mat4, vec3 } from 'gl-matrix';
import { BaseTool } from './base';
import angleBetweenLines from '../utilities/math/angle/angleBetweenLines';
import type { PublicToolProps, ToolProps, EventTypes } from '../types';
import { throttle } from '../utilities';
import type { Point3 } from 'packages/core/dist/esm/types';

/**
 * The PlanarRotateTool is a tool that allows the user to rotate
 * the image by pressing the mouse click and dragging
 */
class PlanarRotateTool extends BaseTool {
  static toolName;
  touchDragCallback: (evt: EventTypes.MouseDragEventType) => void;
  mouseDragCallback: (evt: EventTypes.MouseDragEventType) => void;

  constructor(
    toolProps: PublicToolProps = {},
    defaultToolProps: ToolProps = {
      supportedInteractionTypes: ['Mouse', 'Touch'],
    }
  ) {
    super(toolProps, defaultToolProps);

    this.touchDragCallback = this._dragCallback.bind(this);
    this.mouseDragCallback = this._dragCallback.bind(this);
  }

  /**
   * The planar rotate can be bound to the mouse wheel events to allow
   * rotating with the mouse wheel.
   */
  public mouseWheelCallback = (evt: EventTypes.MouseWheelEventType) => {
    const { element, wheel } = evt.detail;
    const enabledElement = getEnabledElement(element);
    const { viewport } = enabledElement;
    const { invert } = this.configuration;

    const angle = wheel.direction * 10 * (invert ? -1 : 1);
    this.setAngle(viewport, angle);
  };

  _dragCallback(evt: EventTypes.MouseDragEventType) {
    const { element, currentPoints, startPoints } = evt.detail;
    const currentPointWorld = currentPoints.world;
    const startPointWorld = startPoints.world;
    const enabledElement = getEnabledElement(element);
    const { viewport } = enabledElement;
    const camera = viewport.getCamera();
    const width = element.clientWidth;
    const height = element.clientHeight;

    // 我们希望围绕图像的中心点做旋转

    //#region Add 将旋转中心点更改为 图像的中心
    // TODO 之后向 cornerstone 代码库提交代码
    const imageData = viewport.getImageData().imageData;
    const imageDimensions = viewport.getImageData().dimensions;

    const centerWorld = imageData.indexToWorld([
      imageDimensions[0] / 2 - 1,
      imageDimensions[1] / 2 - 1,
      0,
    ]) as Point3;
    //#endregion

    let angle = angleBetweenLines(
      [startPointWorld, centerWorld],
      [centerWorld, currentPointWorld]
    );

    const { viewPlaneNormal } = camera;

    const v1 = vec3.sub(vec3.create(), centerWorld, startPointWorld);
    const v2 = vec3.sub(vec3.create(), centerWorld, currentPointWorld);
    const cross = vec3.cross(vec3.create(), v1, v2);

    if (vec3.dot(viewPlaneNormal, cross) > 0) {
      angle = -angle;
    }

    if (Number.isNaN(angle)) {
      return;
    }

    // this.test(viewport, angle);
    this.setAngle(viewport, angle);
  }

  setAngle(viewport, angle) {
    const { viewPlaneNormal, viewUp } = viewport.getCamera();
    if (viewport instanceof BaseVolumeViewport) {
      const rotAngle = (((angle + 360) % 360) * Math.PI) / 180;
      const rotMat = mat4.identity(new Float32Array(16));
      mat4.rotate(rotMat, rotMat, rotAngle, viewPlaneNormal);
      const rotatedViewUp = vec3.transformMat4(vec3.create(), viewUp, rotMat);
      viewport.setCamera({ viewUp: rotatedViewUp as Types.Point3 });
    } else {
      const { rotation } = (
        viewport as Types.IStackViewport
      ).getViewPresentation();
      viewport.setViewPresentation({
        rotation: (rotation + angle + 360) % 360,
      });
    }

    viewport.render();
  }

  test = throttle(this.setAngle, 40);
}

PlanarRotateTool.toolName = 'PlanarRotate';
export default PlanarRotateTool;
