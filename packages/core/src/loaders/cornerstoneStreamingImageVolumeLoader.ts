import cache from '../cache/cache';
import StreamingImageVolume from '../cache/classes/StreamingImageVolume';
import { RequestType } from '../enums';
import imageLoadPoolManager from '../requestPool/imageLoadPoolManager';
import type { IRetrieveConfiguration } from '../types';
import { generateVolumePropsFromImageIds } from '../utilities/generateVolumePropsFromImageIds';
import { loadImage } from './imageLoader';

interface IVolumeLoader {
  promise: Promise<StreamingImageVolume>;
  cancel: () => void;
  decache: () => void;
}

/**
 *
 * 我们目前正在使用的卷加载器, 我目前还不要关心这个加载器的运行逻辑
 *
 * It handles loading of a image by streaming in its imageIds. It will be the
 * volume loader if the schema for the volumeID is `cornerstoneStreamingImageVolume`.
 * This function returns a promise that resolves to the StreamingImageVolume instance.
 *
 * 它通过流式传输 imageId 来处理 影像 的加载. 如果卷 ID 的 schema 为 cornerstoneStreamingImageVolume
 * 此函数返回一个解析为 StreamingImageVolume 实例的 Promise.
 *
 * In order to use the cornerstoneStreamingImageVolumeLoader you should use
 * createAndCacheVolume helper from the cornerstone-core volumeLoader module.
 *
 * 要使用 cornerstoneStreamingImageVolumeLoader, 你应该使用 cornerstone-core 中 volumeLoader 模块中的  createAndCacheVolume 助手函数.
 *
 * @param volumeId - The ID of the volume
 * @param options - options for loading, imageIds
 * @returns a promise that resolves to a StreamingImageVolume
 */
function cornerstoneStreamingImageVolumeLoader(
  volumeId: string,
  options: {
    imageIds: string[];
    progressiveRendering?: boolean | IRetrieveConfiguration;
  }
): IVolumeLoader {
  if (!options || !options.imageIds || !options.imageIds.length) {
    throw new Error(
      'ImageIds must be provided to create a streaming image volume'
    );
  }

  async function getStreamingImageVolume() {
    /**
     * Check if we are using the `wadouri:` scheme, and if so, preload first,
     * middle, and last image metadata as these are the images the current
     * streaming image loader may explicitly request metadata from. The last image
     * metadata would only be specifically requested if the imageId array order is
     * reversed in the `sortImageIdsAndGetSpacing.ts` file.
     *
     * 当前流式图像加载器可能会明确 请求这些图像的元数据.
     */

    // 因为 createImageIdsAndCacheMetaData 所以 wadoRS 协议的传输
    // 保证了我们我们执行到这一步的时候已经有 metaData 的缓存了

    // 我们目前不考虑 wadouri 的情况
    // Add 我们简单阅读一下这个函数的作用
    // if (options.imageIds[0].split(':')[0] === 'wadouri') {
    //   const [middleImageIndex, lastImageIndex] = [
    //     Math.floor(options.imageIds.length / 2),
    //     options.imageIds.length - 1,
    //   ];
    //   const indexesToPrefetch = [0, middleImageIndex, lastImageIndex];
    //   await Promise.all(
    //     indexesToPrefetch.map((index) => {
    //       // check if image is cached
    //       if (cache.isLoaded(options.imageIds[index])) {
    //         return Promise.resolve(true);
    //       }
    //       return new Promise((resolve, reject) => {
    //         const imageId = options.imageIds[index];
    //         imageLoadPoolManager.addRequest(
    //           async () => {
    //             loadImage(imageId)
    //               .then(() => {
    //                 console.log(`Prefetched imageId: ${imageId}`);
    //                 resolve(true);
    //               })
    //               .catch((err) => {
    //                 reject(err);
    //               });
    //           },
    //           RequestType.Prefetch,
    //           { volumeId },
    //           1 // priority
    //         );
    //       });
    //     })
    //   ).catch(console.error);
    // }

    const volumeProps = generateVolumePropsFromImageIds(
      options.imageIds,
      volumeId
    );

    const {
      dimensions,
      spacing,
      origin,
      direction,
      metadata,
      imageIds,
      dataType,
      numberOfComponents,
    } = volumeProps;

    const streamingImageVolume = new StreamingImageVolume(
      // ImageVolume properties
      {
        volumeId,
        metadata,
        dimensions,
        spacing,
        origin,
        direction,
        imageIds,
        dataType,
        numberOfComponents,
      },
      // Streaming properties
      {
        imageIds,
        loadStatus: {
          // todo: loading and loaded should be on ImageVolume
          loaded: false,
          loading: false,
          cancelled: false,
          cachedFrames: [],
          callbacks: [],
        },
      }
    );

    return streamingImageVolume;
  }

  const streamingImageVolumePromise = getStreamingImageVolume();

  return {
    promise: streamingImageVolumePromise,
    decache: () => {
      streamingImageVolumePromise.then((streamingImageVolume) => {
        streamingImageVolume.destroy();
        streamingImageVolume = null;
      });
    },
    cancel: () => {
      streamingImageVolumePromise.then((streamingImageVolume) => {
        streamingImageVolume.cancelLoading();
      });
    },
  };
}

export { cornerstoneStreamingImageVolumeLoader };
