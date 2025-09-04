import { AudioChunk } from '../types';

export class AudioPlayer {
  private audio: HTMLAudioElement;
  private currentChunk: AudioChunk | null = null;
  private onChunkComplete?: () => void;
  private onError?: (error: Error) => void;

  constructor() {
    this.audio = new Audio();
    this.setupEventListeners();
  }

  async play(chunk: AudioChunk): Promise<void> {
    if (chunk.status !== 'ready') {
      throw new Error(`Chunk ${chunk.chunkId} is not ready for playback`);
    }

    this.currentChunk = chunk;
    this.currentChunk.status = 'playing';

    try {
      const audioUrl = `data:audio/mpeg;base64,${chunk.audioData}`;
      this.audio.src = audioUrl;
      await this.audio.play();
    } catch (error) {
      this.currentChunk.status = 'ready';
      throw new Error(`Failed to play chunk ${chunk.chunkId}: ${error}`);
    }
  }

  pause(): void {
    this.audio.pause();
  }

  resume(): void {
    if (this.currentChunk) {
      this.audio.play().catch(error => {
        this.onError?.(new Error(`Failed to resume playback: ${error}`));
      });
    }
  }

  stop(): void {
    this.audio.pause();
    this.audio.currentTime = 0;
    if (this.currentChunk) {
      this.currentChunk.status = 'ready';
      this.currentChunk = null;
    }
  }

  getCurrentTime(): number {
    return this.audio.currentTime;
  }

  getDuration(): number {
    return this.audio.duration || 0;
  }

  isPlaying(): boolean {
    return !this.audio.paused && !this.audio.ended;
  }

  isPaused(): boolean {
    return this.audio.paused && this.audio.currentTime > 0;
  }


  setPlaybackRate(rate: number): void {
    this.audio.playbackRate = Math.max(0.25, Math.min(4, rate));
  }

  getPlaybackRate(): number {
    return this.audio.playbackRate;
  }

  onChunkCompleted(callback: () => void): void {
    this.onChunkComplete = callback;
  }

  onPlaybackError(callback: (error: Error) => void): void {
    this.onError = callback;
  }

  destroy(): void {
    this.stop();
    this.audio.removeEventListener('ended', this.handleEnded);
    this.audio.removeEventListener('error', this.handleError);
    this.audio.removeEventListener('loadstart', this.handleLoadStart);
  }

  private setupEventListeners(): void {
    this.audio.addEventListener('ended', this.handleEnded);
    this.audio.addEventListener('error', this.handleError);
    this.audio.addEventListener('loadstart', this.handleLoadStart);
  }

  private handleEnded = (): void => {
    if (this.currentChunk) {
      this.currentChunk.status = 'played';
    }
    this.onChunkComplete?.();
  };

  private handleError = (event: Event): void => {
    if (this.currentChunk) {
      this.currentChunk.status = 'ready';
    }
    const error = new Error(`Audio playback error: ${this.audio.error?.message || 'Unknown error'}`);
    this.onError?.(error);
  };

  private handleLoadStart = (): void => {
    // Audio is loading
  };
}