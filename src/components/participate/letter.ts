import { ParticipateError } from "./participate-api";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 2400;
const READY = ["application/pdf", "image/jpeg", "image/png"];

/** Phone photos are often HEIC or larger than the server takes, so those are redrawn as JPEG. */
export async function prepareLetter(file: File): Promise<File> {
  if (READY.includes(file.type) && file.size <= MAX_BYTES) return file;
  if (file.type === "application/pdf") {
    throw new ParticipateError("This PDF is larger than 5 MB. Take a photo of the page instead.", "FILE_TOO_LARGE", 413);
  }
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    await photo.decode();
    const { naturalWidth: width, naturalHeight: height } = photo;
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d")!;
    // JPEG has no transparency, and a see-through scan would turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (blob && blob.size <= MAX_BYTES) return new File([blob], "letter.jpg", { type: "image/jpeg" });
  } catch {
    // Falls through to the message below.
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new ParticipateError("This file can't be opened. Choose a PDF, JPEG or PNG.", "UNSUPPORTED_TYPE", 415);
}
