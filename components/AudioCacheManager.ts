import { AudioChunk, TTSRequest, TTSResponse, ExtensionMessage } from '../types';
import { TTSConfig } from '../utils/fetcher';

export class AudioCacheManager {
  private audioCache: Map<string, AudioChunk> = new Map();
  private readonly MIN_CACHE_SIZE = 3;
  private requestQueue: Set<string> = new Set();

  async ensureAudioAvailable(chunkIds: string[], texts: string[]): Promise<void> {
    if (chunkIds.length !== texts.length) {
      throw new Error('ChunkIds and texts arrays must have the same length');
    }

    const missingChunks: Array<{ chunkId: string; text: string }> = [];

    for (let i = 0; i < chunkIds.length; i++) {
      const chunkId = chunkIds[i];
      const text = texts[i];
      
      if (!this.audioCache.has(chunkId) && !this.requestQueue.has(chunkId)) {
        missingChunks.push({ chunkId, text });
      }
    }

    if (missingChunks.length > 0) {
      await this.requestAudioBatch(missingChunks);
    }
  }

  getAudioChunk(chunkId: string): AudioChunk | null {
    return this.audioCache.get(chunkId) || null;
  }

  isAudioReady(chunkId: string): boolean {
    const chunk = this.audioCache.get(chunkId);
    return chunk?.status === 'ready';
  }

  markAsPlayed(chunkId: string): void {
    const chunk = this.audioCache.get(chunkId);
    if (chunk) {
      chunk.status = 'played';
    }
  }

  clearPlayedChunks(): void {
    for (const [chunkId, chunk] of this.audioCache) {
      if (chunk.status === 'played') {
        this.audioCache.delete(chunkId);
      }
    }
  }

  getReadyChunks(): AudioChunk[] {
    return Array.from(this.audioCache.values()).filter(chunk => chunk.status === 'ready');
  }

  async preloadNext(currentIndex: number, chunks: Array<{ id: string; content: string }>): Promise<void> {
    const readyCount = this.getReadyChunks().length;
    
    if (readyCount >= this.MIN_CACHE_SIZE) {
      return;
    }

    const remainingChunks = chunks.slice(currentIndex + 1);
    const neededCount = this.MIN_CACHE_SIZE - readyCount;
    const chunksToRequest = remainingChunks.slice(0, Math.max(neededCount, Math.min(5, remainingChunks.length)));

    if (chunksToRequest.length > 0) {
      const requests = chunksToRequest.map(chunk => ({
        chunkId: chunk.id,
        text: chunk.content
      }));
      await this.requestAudioBatch(requests);
    }
  }

  private async requestAudioBatch(requests: Array<{ chunkId: string; text: string }>): Promise<void> {
    const pendingRequests = requests.map(async ({ chunkId, text }) => {
      if (this.requestQueue.has(chunkId)) {
        return;
      }

      this.requestQueue.add(chunkId);
      
      const audioChunk: AudioChunk = {
        chunkId,
        audioData: '',
        duration: 0,
        status: 'loading'
      };
      
      this.audioCache.set(chunkId, audioChunk);

      try {
        const response = await this.requestTTSViaBackground(text);
        
        if (response.success && response.data) {
          audioChunk.audioData = response.data.audio;
          audioChunk.status = 'ready';
          audioChunk.duration = await this.getAudioDuration(response.data.audio);
        } else {
          throw new Error(response.error || 'TTS request failed');
        }
      } catch (error) {
        console.error(`Failed to get TTS for chunk ${chunkId}:`, error);
        audioChunk.status = 'pending';
        this.audioCache.delete(chunkId);
      } finally {
        this.requestQueue.delete(chunkId);
      }
    });

    await Promise.allSettled(pendingRequests);
  }

  updateConfig(config: Partial<TTSConfig>): void {
    // Configuration is now handled by background script
    if (typeof browser !== 'undefined') {
      browser.runtime.sendMessage({
        type: 'UPDATE_TTS_CONFIG',
        payload: config
      } as ExtensionMessage);
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      if (typeof browser !== 'undefined') {
        const response = await browser.runtime.sendMessage({
          type: 'TEST_TTS_CONNECTION'
        } as ExtensionMessage);
        return response?.success && response?.data?.isConnected;
      }
      return false;
    } catch {
      return false;
    }
  }

  private async requestTTSViaBackground(text: string): Promise<any> {
    if (typeof browser !== 'undefined') {
      return browser.runtime.sendMessage({
        type: 'REQUEST_TTS',
        payload: { text }
      } as ExtensionMessage);
    }
    throw new Error('Browser runtime not available');
  }

  private async getAudioDuration(base64Audio: string): Promise<number> {
    return new Promise((resolve) => {
      const audio = new Audio(`data:audio/mpeg;base64,${base64Audio}`);
      
      audio.addEventListener('loadedmetadata', () => {
        resolve(audio.duration || 0);
      });
      
      audio.addEventListener('error', () => {
        resolve(0);
      });
      
      audio.load();
    });
  }

  setTTSApiUrl(url: string): void {
    this.updateConfig({ apiUrl: url });
  }

  clear(): void {
    this.audioCache.clear();
    this.requestQueue.clear();
  }

  getCacheStats(): { totalChunks: number; readyChunks: number; loadingChunks: number } {
    const chunks = Array.from(this.audioCache.values());
    return {
      totalChunks: chunks.length,
      readyChunks: chunks.filter(c => c.status === 'ready').length,
      loadingChunks: chunks.filter(c => c.status === 'loading').length
    };
  }
}