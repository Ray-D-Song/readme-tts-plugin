import { TTSResponse } from '../types';

export interface TTSConfig {
  apiUrl: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

export interface RequestOptions {
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

export class TTSFetcher {
  private config: TTSConfig;
  private defaultConfig: Required<TTSConfig> = {
    apiUrl: 'https://readme-tts.songraysmail.workers.dev/',
    timeout: 30000, // 30 seconds
    retryAttempts: 3,
    retryDelay: 1000 // 1 second
  };

  constructor(config: Partial<TTSConfig> = {}) {
    this.config = { ...this.defaultConfig, ...config };
  }

  /**
   * Request TTS audio for a single text chunk
   */
  async requestTTS(text: string, options?: RequestOptions): Promise<TTSResponse> {
    const requestConfig = { ...this.config, ...options } as Required<TTSConfig>;
    
    return this.executeWithRetry(
      () => this.makeRequest(text, requestConfig),
      requestConfig.retryAttempts,
      requestConfig.retryDelay
    );
  }

  /**
   * Request TTS audio for multiple text chunks in parallel
   */
  async requestTTSBatch(
    texts: string[], 
    options?: RequestOptions & { concurrency?: number }
  ): Promise<TTSResponse[]> {
    const concurrency = options?.concurrency || 5;
    const results: TTSResponse[] = [];
    
    // Process in batches to avoid overwhelming the server
    for (let i = 0; i < texts.length; i += concurrency) {
      const batch = texts.slice(i, i + concurrency);
      const batchPromises = batch.map(text => 
        this.requestTTS(text, options).catch(error => ({
          chunkId: '',
          audio: '',
          success: false,
          error: error instanceof Error ? error.message : String(error)
        } as TTSResponse))
      );
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }
    
    return results;
  }

  /**
   * Update the API configuration
   */
  updateConfig(config: Partial<TTSConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): TTSConfig {
    return { ...this.config };
  }

  /**
   * Test API connectivity
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await this.requestTTS('test', { 
        timeout: 5000, 
        retryAttempts: 1 
      });
      return response.success;
    } catch {
      return false;
    }
  }

  /**
   * Make the actual HTTP request
   */
  private async makeRequest(text: string, config: Required<TTSConfig>): Promise<TTSResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeout);

    try {
      const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
        },
        body: text,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`TTS API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (!data.audio) {
        throw new Error('Invalid response: missing audio data');
      }

      return {
        chunkId: '', // Will be set by caller
        audio: data.audio,
        success: true
      };
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Request timeout after ${config.timeout}ms`);
      }
      
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`TTS request failed: ${errorMessage}`);
    }
  }

  /**
   * Execute a request with retry logic
   */
  private async executeWithRetry<T>(
    operation: () => Promise<T>,
    maxAttempts: number,
    delay: number
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === maxAttempts) {
          break;
        }
        
        // Exponential backoff with jitter
        const backoffDelay = delay * Math.pow(2, attempt - 1);
        const jitter = Math.random() * 0.1 * backoffDelay;
        await this.sleep(backoffDelay + jitter);
      }
    }

    throw lastError!;
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Default fetcher instance
export const defaultTTSFetcher = new TTSFetcher();

// Convenience functions for backward compatibility
export const requestTTS = (text: string, options?: RequestOptions): Promise<TTSResponse> => {
  return defaultTTSFetcher.requestTTS(text, options);
};

export const requestTTSBatch = (
  texts: string[], 
  options?: RequestOptions & { concurrency?: number }
): Promise<TTSResponse[]> => {
  return defaultTTSFetcher.requestTTSBatch(texts, options);
};

export const setTTSApiUrl = (url: string): void => {
  defaultTTSFetcher.updateConfig({ apiUrl: url });
};

export const testTTSConnection = (): Promise<boolean> => {
  return defaultTTSFetcher.testConnection();
};