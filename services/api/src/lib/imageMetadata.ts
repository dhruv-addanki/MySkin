export interface ImageMetadata {
  imageWidth: number | null;
  imageHeight: number | null;
  fileSizeBytes: number;
  imageMimeType: string;
  qualityWarnings: string[];
}

function parsePngDimensions(buffer: Buffer) {
  const isPng =
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  if (!isPng) return null;

  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

function parseJpegDimensions(buffer: Buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;

  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    if (offset + 4 > buffer.length) break;
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    const isStartOfFrame =
      marker === 0xc0 ||
      marker === 0xc1 ||
      marker === 0xc2 ||
      marker === 0xc3 ||
      marker === 0xc5 ||
      marker === 0xc6 ||
      marker === 0xc7 ||
      marker === 0xc9 ||
      marker === 0xca ||
      marker === 0xcb ||
      marker === 0xcd ||
      marker === 0xce ||
      marker === 0xcf;

    if (isStartOfFrame && offset + 8 < buffer.length) {
      return {
        width: buffer.readUInt16BE(offset + 7),
        height: buffer.readUInt16BE(offset + 5)
      };
    }

    if (!length || length < 2) break;
    offset += 2 + length;
  }

  return null;
}

function mimeTypeFromBuffer(buffer: Buffer, fallback?: string) {
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "image/png";
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }

  return fallback || "application/octet-stream";
}

export function inspectImageMetadata(buffer: Buffer, fallbackMimeType?: string): ImageMetadata {
  const imageMimeType = mimeTypeFromBuffer(buffer, fallbackMimeType);
  const dimensions = parsePngDimensions(buffer) ?? parseJpegDimensions(buffer);
  const qualityWarnings: string[] = [];

  if (!imageMimeType.startsWith("image/")) {
    qualityWarnings.push("unsupported_file_type");
  }

  if (buffer.length < 10_000) {
    qualityWarnings.push("tiny_file");
  }

  if (!dimensions) {
    qualityWarnings.push("dimensions_unknown");
  } else {
    if (dimensions.width < 480 || dimensions.height < 480) {
      qualityWarnings.push("low_resolution");
    }

    const aspectRatio = dimensions.width / dimensions.height;
    if (aspectRatio > 2.5 || aspectRatio < 0.4) {
      qualityWarnings.push("unusual_aspect_ratio");
    }
  }

  return {
    imageWidth: dimensions?.width ?? null,
    imageHeight: dimensions?.height ?? null,
    fileSizeBytes: buffer.length,
    imageMimeType,
    qualityWarnings
  };
}
