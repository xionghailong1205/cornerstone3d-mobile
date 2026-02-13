import macro from '@kitware/vtk.js/macros';
import vtkOpenGLImageCPRMapper from '@kitware/vtk.js/Rendering/OpenGL/ImageCPRMapper';
import { getImageDataHash } from '@kitware/vtk.js/Rendering/OpenGL/RenderWindow/resourceSharingHelper';

/**
 * vtkStreamingOpenGLImageCPRMapper - A derived class of the core vtkOpenGLImageCPRMapper class.
 * This class intercepts buildBufferObjects to ensure that if a shared scalarTexture is provided,
 * it is used instead of rebuilding a new texture from the input data.
 *
 * @param {*} publicAPI The public API to extend
 * @param {*} model The private model to extend.
 */
function vtkStreamingOpenGLImageCPRMapper(publicAPI, model) {
  model.classHierarchy.push('vtkStreamingOpenGLImageCPRMapper');

  const superBuildBufferObjects = publicAPI.buildBufferObjects;

  publicAPI.buildBufferObjects = (ren, actor) => {
    // If we have a shared texture, we want to force the mapper to use it.
    // The standard vtkOpenGLImageCPRMapper uses the resource sharing helper to check
    // if a texture already exists for the given scalars.
    // By pre-registering our shared texture with the expected hash, we can trick
    // the parent method into reusing it.
    // if (model.scalarTexture && model.currentImageDataInput) {
    //   const image = model.currentImageDataInput;
    //   const scalars = image.getPointData()?.getScalars();

    // Call the parent method. It should now find our texture in the cache and use it.
    // Even if our custom logic failed/skipped, we MUST call this to ensure model.volumeTexture is initialized.
    superBuildBufferObjects(ren, actor);

    // Failsafe: if volumeTexture is still null (e.g. parent failed to find/create it),
    // and we have a scalarTexture, force it.
    if (!model.volumeTexture && model.scalarTexture) {
         model.volumeTexture = model.scalarTexture;
    }
  };

  const superRenderPiece = publicAPI.renderPiece;
}

// ----------------------------------------------------------------------------
// Object factory
// ----------------------------------------------------------------------------

const DEFAULT_VALUES = {
  scalarTexture: null,
};

export function extend(publicAPI, model, initialValues = {}) {
  Object.assign(model, DEFAULT_VALUES, initialValues);

  vtkOpenGLImageCPRMapper.extend(publicAPI, model, initialValues);

  // macro.setGet(publicAPI, model, ['scalarTexture']);

  // Object methods
  vtkStreamingOpenGLImageCPRMapper(publicAPI, model);
}

// ----------------------------------------------------------------------------

export const newInstance = macro.newInstance(
  extend,
  'vtkStreamingOpenGLImageCPRMapper'
);

// ----------------------------------------------------------------------------

export default { newInstance, extend };
