/**
 * Utilities for media processing, including audio extraction and WAV encoding.
 */

/**
 * Decodes the audio from a video file into an AudioBuffer.
 */
export const decodeAudio = async (videoFile: File): Promise<AudioBuffer> => {
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const arrayBuffer = await videoFile.arrayBuffer();
  return await audioContext.decodeAudioData(arrayBuffer);
};

/**
 * Encodes an AudioBuffer (or a portion of it) to a WAV Blob.
 */
export const audioBufferToWav = (buffer: AudioBuffer, startOffset: number = 0, duration?: number): Blob => {
  const numOfChan = buffer.numberOfChannels; // Use original channels or force mono
  const sampleRate = buffer.sampleRate;
  
  // Calculate lengths
  const startSample = Math.floor(startOffset * sampleRate);
  let endSample = duration ? Math.floor((startOffset + duration) * sampleRate) : buffer.length;
  if (endSample > buffer.length) endSample = buffer.length;
  
  const length = endSample - startSample;
  
  const wavLength = length * numOfChan * 2 + 44;
  const arrayBuffer = new ArrayBuffer(wavLength);
  const view = new DataView(arrayBuffer);
  
  const channels = [];
  for (let i = 0; i < numOfChan; i++) {
    channels.push(buffer.getChannelData(i));
  }

  let pos = 0;
  const setUint16 = (data: number) => { view.setUint16(pos, data, true); pos += 2; };
  const setUint32 = (data: number) => { view.setUint32(pos, data, true); pos += 4; };

  // RIFF chunk
  setUint32(0x46464952); // "RIFF"
  setUint32(wavLength - 8); // file length - 8
  setUint32(0x45564157); // "WAVE"

  // fmt chunk
  setUint32(0x20746d66); // "fmt "
  setUint32(16); // length = 16
  setUint16(1); // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(sampleRate);
  setUint32(sampleRate * 2 * numOfChan); // avg. bytes/sec
  setUint16(numOfChan * 2); // block-align
  setUint16(16); // 16-bit

  // data chunk
  setUint32(0x61746164); // "data"
  setUint32(wavLength - pos - 4);

  // Write interleaved data
  let offset = startSample;
  while (offset < endSample) {
    for (let i = 0; i < numOfChan; i++) {
      let sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp
      // scale to 16-bit signed int
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0; 
      view.setInt16(pos, sample, true);
      pos += 2;
    }
    offset++;
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
};

/**
 * Helper to convert Blob to Base64 string (no data prefix).
 */
export const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      // Remove data:audio/wav;base64, prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/**
 * Format seconds into MM:SS.ms
 */
export const formatTime = (seconds: number): string => {
  const date = new Date(0);
  date.setSeconds(seconds);
  const mm = date.toISOString().substr(14, 5);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mm}.${ms.toString().padStart(2, '0')}`;
};