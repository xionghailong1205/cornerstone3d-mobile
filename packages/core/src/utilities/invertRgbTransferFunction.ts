import type { vtkColorTransferFunction } from '@kitware/vtk.js/Rendering/Core/ColorTransferFunction';

/**
 * A utility that can be used to invert (in place) an RgbTransferFunction.
 * 可用于（就地）反转 RgbTransferFunction 的实用程序
 *
 * @example
 * Grabbing a reference to the RGB Transfer function from the viewport:
 * 从视口获取对 RGB 传输函数的引用
 * ```
 * const rgbTransferFunction = viewport
 *   .getActor()
 *   .getProperty()
 *   .getRGBTransferFunction(0);
 *
 * rgbTransferFunction.setRange(0, 5);
 *
 * invertRgbTransferFunction(rgbTransferFunction);
 * ```
 *
 * 灰度透明传递函数很简单 lower 0 0 0 upper 1 1 1
 *
 * @see {@link https://kitware.github.io/vtk-js/api/Rendering_Core_ColorTransferFunction.html|VTK.js: ColorTransferFunction}
 * @param rgbTransferFunction
 */
export default function invertRgbTransferFunction(
  rgbTransferFunction: vtkColorTransferFunction
): void {
  // cut in case there is no function at all
  if (!rgbTransferFunction) {
    return;
  }

  const size = rgbTransferFunction.getSize();

  for (let index = 0; index < size; index++) {
    const nodeValue1 = [];

    rgbTransferFunction.getNodeValue(index, nodeValue1);

    console.log(nodeValue1);

    nodeValue1[1] = 1 - nodeValue1[1];
    nodeValue1[2] = 1 - nodeValue1[2];
    nodeValue1[3] = 1 - nodeValue1[3];

    rgbTransferFunction.setNodeValue(index, nodeValue1);
  }
}
