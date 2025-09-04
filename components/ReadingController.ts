import { ContentExtractor } from './ContentExtractor';
import { TextChunker } from './TextChunker';
import { AudioPlayer } from './AudioPlayer';
import { AudioCacheManager } from './AudioCacheManager';
import { ReadingState, ExtensionMessage } from '../types';
import { TTSConfig } from '../utils/fetcher';
import { MappingModule } from '../modules/MappingModule';
import { HighlightModule } from '../modules/HighlightModule';
import { ScrollModule } from '../modules/ScrollModule';

export class ReadingController {
  private contentExtractor: ContentExtractor;
  private textChunker: TextChunker;
  private audioPlayer: AudioPlayer;
  private audioCacheManager: AudioCacheManager;
  
  private mappingModule: MappingModule;
  private highlightModule: HighlightModule;
  private scrollModule: ScrollModule;
  
  private state: ReadingState;
  private isInitialized = false;

  constructor(ttsConfig?: Partial<TTSConfig>) {
    this.contentExtractor = new ContentExtractor();
    this.textChunker = new TextChunker();
    this.audioPlayer = new AudioPlayer();
    this.audioCacheManager = new AudioCacheManager();
    
    this.mappingModule = new MappingModule({ enabled: false });
    this.highlightModule = new HighlightModule({ enabled: false });
    this.scrollModule = new ScrollModule({ enabled: false });
    
    console.log('ReadingController: Advanced features (mapping, highlighting, scrolling) are disabled by default');
    
    // Configure TTS if provided
    if (ttsConfig) {
      this.audioCacheManager.updateConfig(ttsConfig);
    }

    this.state = {
      textChunks: [],
      audioChunks: [],
      currentChunkIndex: -1,
      isPlaying: false,
      isPaused: false,
      totalDuration: 0,
      currentTime: 0
    };

    this.setupEventListeners();
  }

  checkReadability(): { isReadable: boolean; totalChunks?: number; error?: string } {
    try {
      // Check if page is readable
      if (!this.contentExtractor.isReadable()) {
        return { isReadable: false, error: 'Page is not suitable for reading' };
      }

      // Extract content for chunk counting only
      const content = this.contentExtractor.extract();
      if (!content) {
        return { isReadable: false, error: 'Failed to extract content' };
      }

      // Chunk text to get count
      const chunks = this.textChunker.chunk(content.textContent);
      if (chunks.length === 0) {
        return { isReadable: false, error: 'No text chunks generated' };
      }

      return { isReadable: true, totalChunks: chunks.length };
    } catch (error) {
      return { isReadable: false, error: `Content check failed: ${error}` };
    }
  }

  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }

    try {
      // Check if page is readable
      if (!this.contentExtractor.isReadable()) {
        console.warn('Page is not suitable for reading');
        return false;
      }

      // Extract content
      const content = this.contentExtractor.extract();
      if (!content) {
        console.error('Failed to extract content');
        return false;
      }

      // Chunk text
      this.state.textChunks = this.textChunker.chunk(content.textContent);
      
      if (this.state.textChunks.length === 0) {
        console.error('No text chunks generated');
        return false;
      }

      // Build content mapping
      await this.mappingModule.buildMapping(this.state.textChunks);

      this.isInitialized = true;
      console.log(`Initialized reading controller with ${this.state.textChunks.length} chunks`);
      return true;
    } catch (error) {
      console.error('Failed to initialize reading controller:', error);
      return false;
    }
  }

  private async preloadInitialAudio(): Promise<void> {
    const initialChunks = this.state.textChunks.slice(0, Math.min(3, this.state.textChunks.length));
    const chunkIds = initialChunks.map(c => c.id);
    const texts = initialChunks.map(c => c.content);
    
    await this.audioCacheManager.ensureAudioAvailable(chunkIds, texts);
  }

  async startReading(): Promise<void> {
    if (!this.isInitialized) {
      const success = await this.initialize();
      if (!success) {
        throw new Error('Failed to initialize reading controller');
      }
      // Preload initial audio only when actually starting to read
      await this.preloadInitialAudio();
    }

    this.state.currentChunkIndex = 0;
    this.state.isPlaying = true;
    this.state.isPaused = false;

    await this.playCurrentChunk();
    this.notifyStateChange();
  }

  pauseReading(): void {
    if (this.state.isPlaying) {
      this.audioPlayer.pause();
      this.state.isPlaying = false;
      this.state.isPaused = true;
      this.notifyStateChange();
    }
  }

  resumeReading(): void {
    if (this.state.isPaused) {
      this.audioPlayer.resume();
      this.state.isPlaying = true;
      this.state.isPaused = false;
      this.notifyStateChange();
    }
  }

  stopReading(): void {
    this.audioPlayer.stop();
    
    // 清除高亮（通过模块，如果启用的话）
    this.highlightModule.clearAllHighlights();
    
    this.state.isPlaying = false;
    this.state.isPaused = false;
    this.state.currentChunkIndex = -1;
    this.notifyStateChange();
  }

  async nextChunk(): Promise<void> {
    if (this.state.currentChunkIndex < this.state.textChunks.length - 1) {
      this.state.currentChunkIndex++;
      await this.playCurrentChunk();
      this.notifyStateChange();
    }
  }

  async previousChunk(): Promise<void> {
    if (this.state.currentChunkIndex > 0) {
      this.state.currentChunkIndex--;
      await this.playCurrentChunk();
      this.notifyStateChange();
    }
  }

  async seekToChunk(index: number): Promise<void> {
    if (index >= 0 && index < this.state.textChunks.length) {
      this.state.currentChunkIndex = index;
      await this.playCurrentChunk();
      this.notifyStateChange();
    }
  }

  getState(): ReadingState {
    return { ...this.state };
  }

  isReady(): boolean {
    return this.isInitialized && this.state.textChunks.length > 0;
  }

  private async playCurrentChunk(): Promise<void> {
    const currentChunk = this.state.textChunks[this.state.currentChunkIndex];
    if (!currentChunk) {
      return;
    }

    console.log('ReadingController: Playing chunk', this.state.currentChunkIndex + 1, 'of', this.state.textChunks.length);

    const mapping = this.mappingModule.getMapping(currentChunk.id);
    if (mapping && this.mappingModule.isEnabled()) {
      const highlighted = this.highlightModule.highlightChunk(mapping);
      
      if (highlighted && this.scrollModule.isEnabled()) {
        this.scrollModule.scrollToCurrentHighlight();
      }
    } else if (this.mappingModule.isEnabled()) {
      console.warn('ReadingController: No mapping found for chunk:', currentChunk.id);
    }

    // Play audio if available
    const audioChunk = this.audioCacheManager.getAudioChunk(currentChunk.id);
    if (audioChunk && audioChunk.status === 'ready') {
      console.log('ReadingController: Playing audio for chunk:', currentChunk.id);
      await this.audioPlayer.play(audioChunk);
    } else {
      console.warn('ReadingController: No audio available for chunk:', currentChunk.id);
    }

    // Preload next chunks
    await this.audioCacheManager.preloadNext(this.state.currentChunkIndex, this.state.textChunks);
  }

  private setupEventListeners(): void {
    this.audioPlayer.onChunkCompleted(() => {
      this.onChunkCompleted();
    });

    this.audioPlayer.onPlaybackError((error) => {
      console.error('Playback error:', error);
      this.stopReading();
    });

    // Listen for messages from popup/background
    if (typeof browser !== 'undefined') {
      browser.runtime.onMessage.addListener(this.handleMessage.bind(this));
    }
  }

  private async onChunkCompleted(): Promise<void> {
    // Mark current chunk as played
    const currentChunk = this.state.textChunks[this.state.currentChunkIndex];
    if (currentChunk) {
      this.audioCacheManager.markAsPlayed(currentChunk.id);
    }

    // Move to next chunk or stop if at end
    if (this.state.currentChunkIndex < this.state.textChunks.length - 1) {
      await this.nextChunk();
    } else {
      this.stopReading();
    }
  }

  private handleMessage(message: ExtensionMessage): void {
    switch (message.type) {
      case 'START_READING':
        this.startReading().catch(console.error);
        break;
      case 'PAUSE_READING':
        this.pauseReading();
        break;
      case 'RESUME_READING':
        this.resumeReading();
        break;
      case 'STOP_READING':
        this.stopReading();
        break;
      case 'NEXT_CHUNK':
        this.nextChunk().catch(console.error);
        break;
      case 'PREV_CHUNK':
        this.previousChunk().catch(console.error);
        break;
      case 'SEEK_TO_CHUNK':
        if (typeof message.payload === 'number') {
          this.seekToChunk(message.payload).catch(console.error);
        }
        break;
    }
  }

  private notifyStateChange(): void {
    // Update current time and total duration
    this.state.currentTime = this.audioPlayer.getCurrentTime();
    
    // Send state to popup/background
    if (typeof browser !== 'undefined') {
      browser.runtime.sendMessage({
        type: 'UPDATE_STATE',
        payload: this.getState()
      } as ExtensionMessage);
    }
  }

  updateTTSConfig(config: Partial<TTSConfig>): void {
    this.audioCacheManager.updateConfig(config);
  }

  async testTTSConnection(): Promise<boolean> {
    return this.audioCacheManager.testConnection();
  }

  enableMapping(): void {
    this.mappingModule.enable();
    console.log('ReadingController: Mapping module enabled');
  }

  disableMapping(): void {
    this.mappingModule.disable();
    console.log('ReadingController: Mapping module disabled');
  }

  enableHighlighting(): void {
    this.highlightModule.enable();
    console.log('ReadingController: Highlighting module enabled');
  }

  disableHighlighting(): void {
    this.highlightModule.disable();
    console.log('ReadingController: Highlighting module disabled');
  }

  enableScrolling(): void {
    this.scrollModule.enable();
    console.log('ReadingController: Scrolling module enabled');
  }

  disableScrolling(): void {
    this.scrollModule.disable();
    console.log('ReadingController: Scrolling module disabled');
  }

  getModuleStatus(): { mapping: boolean; highlighting: boolean; scrolling: boolean } {
    return {
      mapping: this.mappingModule.isEnabled(),
      highlighting: this.highlightModule.isEnabled(),
      scrolling: this.scrollModule.isEnabled()
    };
  }

  destroy(): void {
    this.audioPlayer.destroy();
    
    this.highlightModule.clearAllHighlights();
    this.mappingModule.clear();
    
    this.audioCacheManager.clear();
    this.isInitialized = false;
  }
}