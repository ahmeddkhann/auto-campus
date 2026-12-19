import "server-only";

export const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** True when the file's first bytes match its declared type (stops renamed files). */
export async function contentMatchesType(file: File): Promise<boolean> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...b.slice(from, to));
  switch (file.type) {
    case "application/pdf":
      return ascii(0, 4) === "%PDF";
    case "image/jpeg":
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "image/png":
      return b[0] === 0x89 && ascii(1, 4) === "PNG";
    case "image/webp":
      return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
    case "text/plain":
      return !new Uint8Array(await file.arrayBuffer()).includes(0);
    default:
      return false;
  }
}
