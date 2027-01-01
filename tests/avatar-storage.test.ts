import { describe, expect, test } from "bun:test";
import {
  AvatarValidationError,
  buildAvatarUrl,
  detectImageMimeFromBytes,
  extractAvatarIdFromUrl,
  MAX_AVATAR_SIZE_BYTES,
  uploadUserAvatar,
} from "@/lib/storage/avatar";

describe("detectImageMimeFromBytes", () => {
  test("detects valid JPEG, PNG, and WEBP signatures", () => {
    expect(detectImageMimeFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]))).toBe(
      "image/jpeg"
    );
    expect(
      detectImageMimeFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ).toBe("image/png");
    expect(
      detectImageMimeFromBytes(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])
      )
    ).toBe("image/webp");
  });

  test("rejects spoofed text, SVG, empty, and truncated payloads", () => {
    expect(detectImageMimeFromBytes(new Uint8Array([]))).toBeNull();
    expect(detectImageMimeFromBytes(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(
      detectImageMimeFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a]))
    ).toBeNull();
    expect(
      detectImageMimeFromBytes(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45])
      )
    ).toBeNull();
    expect(detectImageMimeFromBytes(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(detectImageMimeFromBytes(new TextEncoder().encode("not an image"))).toBeNull();
  });
});

describe("extractAvatarIdFromUrl and buildAvatarUrl", () => {
  const sampleId = "550e8400-e29b-41d4-a716-446655440000";

  test("extracts UUID from valid internal avatar paths including uppercase", () => {
    expect(extractAvatarIdFromUrl(`/api/files/avatar/${sampleId}`)).toBe(sampleId);
    const upperId = sampleId.toUpperCase();
    expect(extractAvatarIdFromUrl(`/api/files/avatar/${upperId}`)).toBe(upperId);
  });

  test("returns null for external, malformed, query-suffixed, or empty values", () => {
    expect(extractAvatarIdFromUrl(`https://example.com/api/files/avatar/${sampleId}`)).toBeNull();
    expect(extractAvatarIdFromUrl(`/api/files/avatar/${sampleId}?v=1`)).toBeNull();
    expect(extractAvatarIdFromUrl("/api/files/avatar/not-a-uuid")).toBeNull();
    expect(extractAvatarIdFromUrl(`/api/files/${sampleId}`)).toBeNull();
    expect(extractAvatarIdFromUrl("")).toBeNull();
    expect(extractAvatarIdFromUrl(null)).toBeNull();
    expect(extractAvatarIdFromUrl(undefined)).toBeNull();
  });

  test("buildAvatarUrl builds expected internal path", () => {
    expect(buildAvatarUrl(sampleId)).toBe(`/api/files/avatar/${sampleId}`);
  });
});

describe("uploadUserAvatar validation", () => {
  const baseInput = {
    userId: "550e8400-e29b-41d4-a716-446655440000",
    fileName: "avatar.png",
  };
  const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  test("rejects invalid MIME type with AvatarValidationError", async () => {
    await expect(
      uploadUserAvatar({
        ...baseInput,
        mimeType: "image/svg+xml",
        data: pngHeader,
      })
    ).rejects.toThrow(AvatarValidationError);
  });

  test("rejects empty buffer with AvatarValidationError", async () => {
    await expect(
      uploadUserAvatar({
        ...baseInput,
        mimeType: "image/png",
        data: new Uint8Array([]),
      })
    ).rejects.toThrow(AvatarValidationError);
  });

  test("rejects payload larger than MAX_AVATAR_SIZE_BYTES with AvatarValidationError", async () => {
    await expect(
      uploadUserAvatar({
        ...baseInput,
        mimeType: "image/png",
        data: new Uint8Array(MAX_AVATAR_SIZE_BYTES + 1),
      })
    ).rejects.toThrow(AvatarValidationError);
  });

  test("rejects spoofed text bytes declared as image/png with AvatarValidationError", async () => {
    await expect(
      uploadUserAvatar({
        ...baseInput,
        mimeType: "image/png",
        data: new TextEncoder().encode("not really a png"),
      })
    ).rejects.toThrow(AvatarValidationError);
  });
});
