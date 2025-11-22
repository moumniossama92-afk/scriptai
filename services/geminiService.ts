import { GoogleGenAI, Type } from "@google/genai";
import { SubtitleSegment } from "../types";
import { decodeAudio, audioBufferToWav, blobToBase64, formatTime } from "../utils/mediaUtils";

// High-frequency anchor points: 30 seconds.
// This forces a hard sync reset every 30 seconds, preventing drift accumulation.
const CHUNK_DURATION_SEC = 30; 

const LANGUAGE_NAMES: Record<string, string> = {
  'ar': 'Arabic',
  'en': 'English',
  'fr': 'French',
  'es': 'Spanish',
  'de': 'German',
  'it': 'Italian',
  'pt': 'Portuguese',
  'zh': 'Chinese',
  'ja': 'Japanese',
  'ru': 'Russian',
  'original': 'the original spoken language'
};

export const generateSubtitles = async (
  videoFile: File,
  languageCode: string = 'original',
  onProgress: (msg: string) => void
): Promise<SubtitleSegment[]> => {
  
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key not found");
  const ai = new GoogleGenAI({ apiKey });

  onProgress("Extracting audio waveform...");
  
  // 1. Decode the full audio to get raw samples
  const audioBuffer = await decodeAudio(videoFile);
  const totalDuration = audioBuffer.duration;
  const totalChunks = Math.ceil(totalDuration / CHUNK_DURATION_SEC);
  
  let allSegments: SubtitleSegment[] = [];

  // 2. Process in strictly timed chunks (Anchor Points)
  for (let i = 0; i < totalChunks; i++) {
    const startTime = i * CHUNK_DURATION_SEC;
    // Ensure we don't go past the end
    const chunkDuration = Math.min(CHUNK_DURATION_SEC, totalDuration - startTime);
    
    onProgress(`Analyzing segment ${i + 1}/${totalChunks} (${formatTime(startTime)} - ${formatTime(startTime + chunkDuration)})...`);

    // Create a precise WAV slice for this segment
    const chunkBlob = audioBufferToWav(audioBuffer, startTime, chunkDuration);
    const chunkBase64 = await blobToBase64(chunkBlob);

    // Generate Subtitles for this specific time window
    const chunkSegments = await processChunk(ai, chunkBase64, languageCode, startTime, chunkDuration);
    
    allSegments = [...allSegments, ...chunkSegments];
  }

  return allSegments;
};

async function processChunk(
  ai: GoogleGenAI, 
  audioBase64: string, 
  languageCode: string, 
  timeOffset: number,
  chunkDuration: number
): Promise<SubtitleSegment[]> {
  
  const targetLanguage = LANGUAGE_NAMES[languageCode] || 'the original language';
  const isTranslation = languageCode !== 'original';

  // STRICT PROMPT ENGINEERING
  let prompt = `
    TASK: You are a professional subtitler. 
    ${isTranslation ? `TRANSLATE the spoken audio into ${targetLanguage}` : 'Transcribe the audio'} and provide precise timestamps.

    CONTEXT: 
    - Input: A ${chunkDuration.toFixed(1)} second audio file.
    - Offset: This file starts at ${formatTime(timeOffset)} of the video.

    CRITICAL OUTPUT RULES:
    1. LANGUAGE: The 'text' field in the JSON MUST BE IN ${targetLanguage.toUpperCase()}. Do not output English if the request is ${targetLanguage}.
    2. TIMING: 'start' and 'end' must be relative to the start of THIS audio clip (0.00 to ${chunkDuration.toFixed(2)}).
    3. LENGTH: Keep segments short (max 7-10 words) to ensure they fit nicely on two lines. Break longer sentences into multiple entries.
    4. ACCURACY: Do not hallucinate text for silence or music.
    5. FORMAT: Return ONLY valid JSON.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "audio/wav",
              data: audioBase64
            }
          },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              start: { type: Type.NUMBER, description: "Start time in seconds (0.0 - chunk_duration)" },
              end: { type: Type.NUMBER, description: "End time in seconds" },
              text: { type: Type.STRING, description: `The subtitle text in ${targetLanguage}` },
            },
            required: ["start", "end", "text"],
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];

    const rawData = JSON.parse(text);
    
    // Map and offset timestamps to global video time
    return rawData
      .filter((item: any) => item.text && item.text.trim().length > 0)
      .map((item: any, index: number) => ({
        id: `seg-${timeOffset}-${index}-${Date.now()}`,
        // Clamp timestamps to strictly be within the chunk window
        startTime: Math.max(0, item.start) + timeOffset,
        endTime: Math.min(chunkDuration, item.end) + timeOffset,
        text: item.text.trim()
      }));

  } catch (error) {
    console.error(`Error in segment ${timeOffset}:`, error);
    // Return empty array so the process continues for other chunks
    return []; 
  }
}