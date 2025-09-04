import { TextChunk } from '../types';

export class TextChunker {
  private readonly CHINESE_CHUNK_SIZE = 50;
  private readonly ENGLISH_CHUNK_SIZE = 50;

  chunk(text: string): TextChunk[] {
    const chunks: TextChunk[] = [];
    const cleanText = this.normalizeText(text);
    
    if (this.isChinese(cleanText)) {
      return this.chunkChinese(cleanText);
    } else {
      return this.chunkEnglish(cleanText);
    }
  }

  private chunkChinese(text: string): TextChunk[] {
    const chunks: TextChunk[] = [];
    let startIndex = 0;
    let chunkIndex = 0;

    while (startIndex < text.length) {
      const endIndex = Math.min(startIndex + this.CHINESE_CHUNK_SIZE, text.length);
      const content = text.slice(startIndex, endIndex);
      
      chunks.push({
        id: `chunk_${chunkIndex}`,
        content,
        wordCount: content.length,
        startIndex,
        endIndex: endIndex - 1
      });

      startIndex = endIndex;
      chunkIndex++;
    }

    return chunks;
  }

  private chunkEnglish(text: string): TextChunk[] {
    const chunks: TextChunk[] = [];
    const words = text.split(/\s+/);
    let chunkIndex = 0;

    for (let i = 0; i < words.length; i += this.ENGLISH_CHUNK_SIZE) {
      const chunkWords = words.slice(i, i + this.ENGLISH_CHUNK_SIZE);
      const content = chunkWords.join(' ');
      
      const startIndex = i === 0 ? 0 : text.indexOf(chunkWords[0], chunks[chunkIndex - 1]?.endIndex || 0);
      const endIndex = startIndex + content.length - 1;

      chunks.push({
        id: `chunk_${chunkIndex}`,
        content,
        wordCount: chunkWords.length,
        startIndex,
        endIndex
      });

      chunkIndex++;
    }

    return chunks;
  }

  private isChinese(text: string): boolean {
    const chineseChars = text.match(/[\u4e00-\u9fff]/g) || [];
    const totalChars = text.replace(/\s/g, '').length;
    return chineseChars.length / totalChars > 0.3;
  }

  private normalizeText(text: string): string {
    return text
      .replace(/\s+/g, ' ')
      .replace(/\n+/g, ' ')
      .trim();
  }
}