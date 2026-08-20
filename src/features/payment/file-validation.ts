const signatures = {
  "image/jpeg": (bytes: Uint8Array) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes: Uint8Array) => bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte),
  "image/webp": (bytes: Uint8Array) => bytes.length >= 12 && text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 12) === "WEBP",
} as const;

export type PaymentProofMime = keyof typeof signatures;

export async function hasValidPaymentProofSignature(file: File, mime: PaymentProofMime) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  return signatures[mime](bytes);
}

function text(bytes: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...bytes.slice(start, end));
}
