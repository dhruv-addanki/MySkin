import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inspectImageMetadata } from "./imageMetadata";

function pngWithDimensions(width: number, height: number) {
  const buffer = Buffer.alloc(33);
  buffer[0] = 0x89;
  buffer[1] = 0x50;
  buffer[2] = 0x4e;
  buffer[3] = 0x47;
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

describe("image metadata inspection", () => {
  it("extracts PNG dimensions", () => {
    const metadata = inspectImageMetadata(pngWithDimensions(1024, 768), "image/png");
    assert.equal(metadata.imageMimeType, "image/png");
    assert.equal(metadata.imageWidth, 1024);
    assert.equal(metadata.imageHeight, 768);
  });

  it("warns when dimensions are unknown", () => {
    const metadata = inspectImageMetadata(Buffer.from([0xff, 0xd8, 0xff, 0xd9]), "image/jpeg");
    assert.equal(metadata.imageMimeType, "image/jpeg");
    assert.equal(metadata.imageWidth, null);
    assert.equal(metadata.qualityWarnings.includes("dimensions_unknown"), true);
    assert.equal(metadata.qualityWarnings.includes("tiny_file"), true);
  });

  it("warns on low resolution images", () => {
    const metadata = inspectImageMetadata(pngWithDimensions(320, 240), "image/png");
    assert.equal(metadata.qualityWarnings.includes("low_resolution"), true);
  });
});
