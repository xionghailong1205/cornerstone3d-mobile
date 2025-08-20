const VIEWPORT_ELEMENT = 'viewport-element';
const CANVAS_CSS_CLASS = 'cornerstone-canvas';
export const EPSILON = 1e-4;

/**
 * The canvas creator is used for applications where the element isn't
 * defined/setup such as nodejs environments.
 */
let canvasCreator;

/**
 * Create a canvas and append it to the element
 *
 * @param element - An HTML Element
 * @returns canvas - A Canvas DOM element
 */
export function createCanvas(
  element: Element | HTMLDivElement,
  width = 512,
  height = 512
): HTMLCanvasElement {
  const canvas = canvasCreator
    ? canvasCreator(width, height)
    : document.createElement('canvas');

  if (!element) {
    return canvas;
  }

  canvas.style.position = 'absolute';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.imageRendering = 'pixelated';
  canvas.classList.add(CANVAS_CSS_CLASS);
  element.appendChild(canvas);

  return canvas;
}

/**
 * Creates an internal div that will contain canvas and SVG layer as children
 * @param element - An HTML Element
 * @returns div Cornerstone internal div that will include the canvas and SVG
 * as its children
 */
export function createViewportElement(element: HTMLDivElement): HTMLDivElement {
  const div = document.createElement('div');
  div.style.position = 'relative';
  div.style.width = '100%';
  div.style.height = '100%';
  // Hide any canvas elements not viewable
  div.style.overflow = 'hidden';
  div.classList.add(VIEWPORT_ELEMENT);
  element.appendChild(div);

  return div;
}

/**
 * Allows setting the canvas creator for rendering into.  This provides direct
 * render capabilities for environments such as nodejs
 * @param canvasCreatorArg
 */
export function setCanvasCreator(canvasCreatorArg) {
  canvasCreator = canvasCreatorArg;
}

interface DebugMsgParams {
  elementHeight: number;
  devicePixelRatio: number;
}

export function debugMsg({
  elementHeight,
  devicePixelRatio
}: DebugMsgParams) {
  alert(`容器高度:${elementHeight}, 设备像素比:${devicePixelRatio}`);
}

/**
 * Create a canvas or returns the one that already exists for a given element.
 * 创建一个画布，或返回给定元素已存在的画布。
 * It first checks if the element has a canvas, if not it creates one and returns it.
 * 首先检查元素是否具有画布，如果没有，则创建一个并返回。
 * The canvas is updated for:
 * 画布将更新为:
 *   1. width/height in screen pixels to completely cover the div element
 *   1. 宽度/高度 (以屏幕像素为单位)，以完全覆盖 div 元素
 *   2. CSS width/height in CSS pixels to be the size of the physical screen pixels
 *      width and height (from #1)
 *   2. CSS 宽度/高度 (以 CSS 像素为单位)，为物理屏幕像素的宽度和高度 (来自 #1)
 * This allows drawing to the canvas and having pixel perfect/exact drawing to
 * the physical screen pixels.
 * 这样就可以在画布上进行绘制，并实现像素完美 / 精确地绘制到物理屏幕像素。
 *
 * @param element - An HTML Element
 * @returns canvas a Canvas DOM element
 */
export function getOrCreateCanvas(element: HTMLDivElement): HTMLCanvasElement {
  const canvasSelector = `canvas.${CANVAS_CSS_CLASS}`;
  const viewportElement = `div.${VIEWPORT_ELEMENT}`;

  // Internal div with `relative` positioning to enable absolute positioning
  // of the canvas and svg layer.
  const internalDiv =
    element.querySelector(viewportElement) || createViewportElement(element);

  const existingCanvas: HTMLCanvasElement | null =
    internalDiv.querySelector(canvasSelector);
  if (existingCanvas) {
    return existingCanvas;
  }

  const canvas = createCanvas(internalDiv);
  // Fit the canvas into the div
  const rect = internalDiv.getBoundingClientRect();
  const devicePixelRatio = window.devicePixelRatio || 1;

  // debugMsg({
  //   elementHeight: rect.height,
  //   devicePixelRatio
  // })

  // The width/height is the number of physical pixels which will completely
  // cover the div so that no pixels, fractional or full are left uncovered.
  // Thus, it is the ceiling of the CSS size times the physical pixels.
  // In theory, the physical pixels can be offset from CSS pixels, but in practice
  // this hasn't been observed.
  const width = Math.ceil(rect.width * devicePixelRatio);
  const height = Math.ceil(rect.height * devicePixelRatio);

  canvas.width = width;
  canvas.height = height;
  // Reset the size of the canvas to be the number of physical pixels,
  // expressed as CSS pixels, with a tiny extra amount to prevent clipping
  // to the next lower size in the physical display.
  // canvas.style.width = (width + EPSILON) / devicePixelRatio + 'px';
  // canvas.style.height = (height + EPSILON) / devicePixelRatio + 'px';

  return canvas;
}

export default getOrCreateCanvas;
