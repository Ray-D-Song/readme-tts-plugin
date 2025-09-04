import { TextChunk } from '../types';
import { ContentMapper, ContentMapping } from '../components/ContentMapper';

export interface MappingModuleConfig {
  enabled: boolean;
  similarityThreshold: number;
}

export class MappingModule {
  private contentMapper: ContentMapper;
  private config: MappingModuleConfig;
  private contentMappings: ContentMapping[] = [];

  constructor(config: Partial<MappingModuleConfig> = {}) {
    this.config = {
      enabled: false,
      similarityThreshold: 0.8,
      ...config
    };
    this.contentMapper = new ContentMapper();
  }

  async buildMapping(textChunks: TextChunk[]): Promise<ContentMapping[]> {
    if (!this.config.enabled) {
      console.log('MappingModule: Disabled, skipping mapping build');
      return [];
    }

    console.log('MappingModule: Building content mapping for', textChunks.length, 'chunks');
    
    try {
      this.contentMappings = await this.contentMapper.buildMapping(textChunks);
      console.log('MappingModule: Mapping built successfully,', this.contentMappings.length, 'mappings created');
      return this.contentMappings;
    } catch (error) {
      console.error('MappingModule: Failed to build mapping:', error);
      return [];
    }
  }

  getMapping(chunkId: string): ContentMapping | undefined {
    if (!this.config.enabled) {
      return undefined;
    }
    return this.contentMappings.find(m => m.chunkId === chunkId);
  }

  getMappings(): ContentMapping[] {
    return this.config.enabled ? this.contentMappings : [];
  }

  updateConfig(config: Partial<MappingModuleConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('MappingModule: Config updated:', this.config);
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  enable(): void {
    this.config.enabled = true;
    console.log('MappingModule: Enabled');
  }

  disable(): void {
    this.config.enabled = false;
    console.log('MappingModule: Disabled');
  }

  clear(): void {
    this.contentMappings = [];
    console.log('MappingModule: Mappings cleared');
  }
}