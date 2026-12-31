export type VoiceClip = { blob: Blob; seconds: number };

// Keep the compact original in the archive. Only encode audio for the current request.
export async function wavInput(clip: VoiceClip) {
  const rate = 16000;
  const context = new OfflineAudioContext(1, 1, rate);
  const audio = await context.decodeAudioData(await clip.blob.arrayBuffer());
  const samples = audio.getChannelData(0);
  const size = samples.length * 2;
  const bytes = new Uint8Array(44 + size);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, s: string) =>
    bytes.set(new TextEncoder().encode(s), offset);
  text(0, "RIFF");
  view.setUint32(4, 36 + size, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, size, true);
  for (let i = 0; i < samples.length; ++i)
    view.setInt16(
      44 + 2 * i,
      Math.max(-1, Math.min(1, samples[i])) * 32767,
      true,
    );
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
