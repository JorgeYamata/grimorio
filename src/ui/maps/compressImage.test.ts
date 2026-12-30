import { describe, expect, it } from "vitest";
import { scaledSize } from "./compressImage";

describe("tamaño al comprimir un mapa", () => {
  it("no agranda imágenes chicas", () => {
    expect(scaledSize(800, 600, 2048)).toEqual({ width: 800, height: 600 });
  });

  it("achica el lado más largo al máximo", () => {
    expect(scaledSize(4096, 2048, 2048)).toEqual({ width: 2048, height: 1024 });
    expect(scaledSize(1000, 3000, 1500)).toEqual({ width: 500, height: 1500 });
  });
});
