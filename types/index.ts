export interface TextChunk {
  id: string;
  content: string;
  wordCount: number;
  startIndex: number;
  endIndex: number;
}

export interface AudioChunk {
  chunkId: string;
  audioData: string; // base64 encoded mp3
  duration: number;
  status: 'pending' | 'loading' | 'ready' | 'playing' | 'played';
}

export interface ReadingState {
  textChunks: TextChunk[];
  audioChunks: AudioChunk[];
  currentChunkIndex: number;
  isPlaying: boolean;
  isPaused: boolean;
  totalDuration: number;
  currentTime: number;
}

export interface TTSRequest {
  chunkId: string;
  text: string;
}

export interface TTSResponse {
  chunkId: string;
  audio: string; // base64 encoded mp3
  success: boolean;
  error?: string;
}

export interface ExtensionMessage {
  type: 'START_READING' | 'PAUSE_READING' | 'RESUME_READING' | 'STOP_READING' | 
        'REQUEST_AUDIO' | 'AUDIO_READY' | 'UPDATE_STATE' | 'EXTRACT_CONTENT' |
        'NEXT_CHUNK' | 'PREV_CHUNK' | 'SEEK_TO_CHUNK' | 'UPDATE_TTS_CONFIG' |
        'TEST_TTS_CONNECTION' | 'CHECK_READABILITY' | 'REQUEST_TTS' | 'REQUEST_TTS_BATCH' |
        'ENABLE_MODULE' | 'DISABLE_MODULE' | 'GET_MODULE_STATUS';
  payload?: any;
  tabId?: number;
}