import { TextHighlighter, HighlightStyle } from '../components/TextHighlighter';
import { ContentMapping } from '../components/ContentMapper';

export interface HighlightModuleConfig {
  enabled: boolean;
  style: Partial<HighlightStyle>;
  animationEnabled: boolean;
  smoothTransition: boolean;
}

export class HighlightModule {
  private textHighlighter: TextHighlighter;
  private config: HighlightModuleConfig;
  private currentChunkId: string | null = null;

  constructor(config: Partial<HighlightModuleConfig> = {}) {
    this.config = {
      enabled: false,
      style: {
        backgroundColor: '#ffeb3b',
        color: '#000',
        borderRadius: '2px',
        transition: 'all 0.3s ease'
      },
      animationEnabled: true,
      smoothTransition: true,
      ...config
    };

    // 只有启用时才创建高亮器
    if (this.config.enabled) {
      this.textHighlighter = new TextHighlighter(this.config.style);
    } else {
      // 创建一个空的高亮器，避免null检查
      this.textHighlighter = new TextHighlighter(this.config.style);
    }
  }

  highlightChunk(mapping: ContentMapping): boolean {
    if (!this.config.enabled) {
      console.log('HighlightModule: Disabled, skipping highlight for chunk:', mapping.chunkId);
      return false;
    }

    if (!mapping) {
      console.warn('HighlightModule: No mapping provided');
      return false;
    }

    console.log('HighlightModule: Highlighting chunk:', mapping.chunkId);

    try {
      const success = this.textHighlighter.highlightChunk(mapping);
      if (success) {
        this.currentChunkId = mapping.chunkId;
        console.log('HighlightModule: Successfully highlighted chunk:', mapping.chunkId);
      } else {
        console.warn('HighlightModule: Failed to highlight chunk:', mapping.chunkId);
      }
      return success;
    } catch (error) {
      console.error('HighlightModule: Error highlighting chunk:', error);
      return false;
    }
  }

  clearCurrentHighlight(): void {
    if (!this.config.enabled) {
      return;
    }

    console.log('HighlightModule: Clearing current highlight');
    try {
      this.textHighlighter.clearCurrentHighlight();
      this.currentChunkId = null;
    } catch (error) {
      console.error('HighlightModule: Error clearing highlight:', error);
    }
  }

  clearAllHighlights(): void {
    if (!this.config.enabled) {
      return;
    }

    console.log('HighlightModule: Clearing all highlights');
    try {
      this.textHighlighter.clearAllHighlights();
      this.currentChunkId = null;
    } catch (error) {
      console.error('HighlightModule: Error clearing all highlights:', error);
    }
  }

  getCurrentChunkId(): string | null {
    return this.config.enabled ? this.currentChunkId : null;
  }

  updateConfig(config: Partial<HighlightModuleConfig>): void {
    const wasEnabled = this.config.enabled;
    this.config = { ...this.config, ...config };

    console.log('HighlightModule: Config updated:', this.config);

    if (wasEnabled !== this.config.enabled) {
      if (this.config.enabled) {
        this.textHighlighter = new TextHighlighter(this.config.style);
        console.log('HighlightModule: Highlighter initialized');
      } else {
        this.clearAllHighlights();
        console.log('HighlightModule: Highlighter disabled, cleared all highlights');
      }
    } else if (this.config.enabled && config.style) {
      this.textHighlighter = new TextHighlighter(this.config.style);
      console.log('HighlightModule: Highlighter style updated');
    }
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  enable(): void {
    if (!this.config.enabled) {
      this.config.enabled = true;
      this.textHighlighter = new TextHighlighter(this.config.style);
      console.log('HighlightModule: Enabled');
    }
  }

  disable(): void {
    if (this.config.enabled) {
      this.config.enabled = false;
      this.clearAllHighlights();
      console.log('HighlightModule: Disabled');
    }
  }

  getConfig(): HighlightModuleConfig {
    return { ...this.config };
  }
}