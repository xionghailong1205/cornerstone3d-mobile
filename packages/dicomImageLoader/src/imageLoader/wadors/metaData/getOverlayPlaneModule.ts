import getValue from './getValue';
import getNumberValue from './getNumberValue';
import type { WADORSMetaData } from '../../../types';

export default function getOverlayPlaneModule(metaData: WADORSMetaData) {
  const overlays = [];

  for (let overlayGroup = 0x00; overlayGroup <= 0x1e; overlayGroup += 0x02) {
    // Bug fix: WADORS metadata keys are 8-digit hex strings without 'x' prefix,
    // e.g. '60003000', not 'x60003000'
    const groupStr = `60${overlayGroup.toString(16).padStart(2, '0')}`;

    const pixelDataElement = metaData[`${groupStr}3000`];

    if (!pixelDataElement) {
      continue;
    }

    // let pixelData: number[] | undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bulkDataURI = (pixelDataElement as any).BulkDataURI as
      | string
      | undefined;

    // if (!bulkDataURI) {
    //   /**
    //    * @todo there is a type issue with WADORSMetaData. Currently WADORSMetaData
    //    * only includes string[] | number[] | boolean. From the look of this, data
    //    * is a more complex type
    //    */
    //   // eslint-disable-next-line @typescript-eslint/no-explicit-any
    //   const data = getValue(pixelDataElement) as any;

    //   if (!data) {
    //     continue;
    //   }

    //   pixelData = [];

    //   for (let i = 0; i < data.length; i++) {
    //     for (let k = 0; k < 8; k++) {
    //       // Bug fix: use data[i] directly (WADORS inline value),
    //       // not metaData.Value[data.dataOffset + i] (dicom-parser format)
    //       const byte_as_int = data[i];

    //       pixelData[i * 8 + k] = (byte_as_int >> k) & 0b1; // eslint-disable-line no-bitwise
    //     }
    //   }
    // }

    overlays.push({
      rows: getNumberValue(metaData[`${groupStr}0010`]),
      columns: getNumberValue(metaData[`${groupStr}0011`]),
      type: getValue(metaData[`${groupStr}0040`]),
      x: getNumberValue(metaData[`${groupStr}0050`], 1) - 1,
      y: getNumberValue(metaData[`${groupStr}0050`], 0) - 1,
      pixelData: {
        BulkDataURI: bulkDataURI,
      },
      // pixelDataBulkDataURI: bulkDataURI,
      description: getValue(metaData[`${groupStr}0022`]),
      label: getValue(metaData[`${groupStr}1500`]),
      roiArea: getValue(metaData[`${groupStr}1301`]),
      roiMean: getValue(metaData[`${groupStr}1302`]),
      roiStandardDeviation: getValue(metaData[`${groupStr}1303`]),
    });
  }

  return {
    overlays,
  };
}
