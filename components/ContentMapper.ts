import { TextChunk } from '../types';

export interface OriginalMatch {
  element: Element;
  textContent: string;
  similarity: number;
  domPosition: DOMPosition;
  textOffset: number;
}

export interface DOMPosition {
  startContainer: Node;
  startOffset: number;
  endContainer: Node;
  endOffset: number;
}

export interface ContentMapping {
  chunkId: string;
  readabilityText: string;
  originalMatches: OriginalMatch[];
}

export class ContentMapper {
  private originalDOM: Document;
  private textNodes: Text[] = [];

  constructor(originalDOM: Document = document) {
    this.originalDOM = originalDOM;
    this.collectTextNodes();
  }

  async buildMapping(chunks: TextChunk[]): Promise<ContentMapping[]> {
    const mappings: ContentMapping[] = [];

    for (const chunk of chunks) {
      const matches = this.findOriginalMatches(chunk.content);
      mappings.push({
        chunkId: chunk.id,
        readabilityText: chunk.content,
        originalMatches: matches.filter(m => m.similarity > 0.8)
      });
    }

    return mappings;
  }

  private collectTextNodes(): void {
    const walker = document.createTreeWalker(
      this.originalDOM.body || this.originalDOM,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          const text = node.textContent?.trim();
          if (!text || text.length < 3) {
            return NodeFilter.FILTER_REJECT;
          }
          
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          
          const tagName = parent.tagName.toLowerCase();
          const excludedTags = ['script', 'style', 'noscript', 'nav', 'header', 'footer', 'aside'];
          
          return excludedTags.includes(tagName) 
            ? NodeFilter.FILTER_REJECT 
            : NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let node: Node | null;
    while (node = walker.nextNode()) {
      this.textNodes.push(node as Text);
    }
  }

  private findOriginalMatches(chunkText: string): OriginalMatch[] {
    const matches: OriginalMatch[] = [];
    const normalizedChunk = this.normalizeText(chunkText);

    for (const textNode of this.textNodes) {
      const nodeText = textNode.textContent || '';
      const normalizedNode = this.normalizeText(nodeText);
      
      if (normalizedNode.length < 10) continue;

      const similarity = this.calculateSimilarity(normalizedChunk, normalizedNode);
      if (similarity > 0.5) {
        const element = textNode.parentElement;
        if (!element) continue;

        matches.push({
          element,
          textContent: nodeText,
          similarity,
          domPosition: this.createDOMPosition(textNode, nodeText),
          textOffset: 0
        });
      }

      const substringSimilarity = this.findBestSubstring(normalizedChunk, normalizedNode);
      if (substringSimilarity.similarity > 0.8) {
        const element = textNode.parentElement;
        if (!element) continue;

        matches.push({
          element,
          textContent: nodeText.substring(substringSimilarity.startIndex, substringSimilarity.endIndex),
          similarity: substringSimilarity.similarity,
          domPosition: this.createDOMPosition(textNode, nodeText, substringSimilarity.startIndex, substringSimilarity.endIndex),
          textOffset: substringSimilarity.startIndex
        });
      }
    }

    return matches.sort((a, b) => b.similarity - a.similarity);
  }

  private findBestSubstring(target: string, source: string): { similarity: number; startIndex: number; endIndex: number } {
    let bestSimilarity = 0;
    let bestStart = 0;
    let bestEnd = 0;

    const targetLength = target.length;
    const minLength = Math.floor(targetLength * 0.6);

    for (let i = 0; i <= source.length - minLength; i++) {
      for (let j = i + minLength; j <= source.length; j++) {
        const substring = source.slice(i, j);
        const similarity = this.calculateSimilarity(target, substring);
        
        if (similarity > bestSimilarity) {
          bestSimilarity = similarity;
          bestStart = i;
          bestEnd = j;
        }
      }
    }

    return { similarity: bestSimilarity, startIndex: bestStart, endIndex: bestEnd };
  }

  private createDOMPosition(textNode: Text, text: string, startOffset = 0, endOffset?: number): DOMPosition {
    return {
      startContainer: textNode,
      startOffset,
      endContainer: textNode,
      endOffset: endOffset || text.length
    };
  }

  private calculateSimilarity(text1: string, text2: string): number {
    const clean1 = this.normalizeText(text1);
    const clean2 = this.normalizeText(text2);

    if (clean1 === clean2) return 1.0;
    if (clean1.length === 0 || clean2.length === 0) return 0;

    if (clean1.includes(clean2) || clean2.includes(clean1)) {
      const shorter = clean1.length < clean2.length ? clean1 : clean2;
      const longer = clean1.length >= clean2.length ? clean1 : clean2;
      return shorter.length / longer.length * 0.95;
    }

    const editDistance = this.levenshteinDistance(clean1, clean2);
    const maxLength = Math.max(clean1.length, clean2.length);
    return Math.max(0, 1 - (editDistance / maxLength));
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i += 1) {
      matrix[0][i] = i;
    }

    for (let j = 0; j <= str2.length; j += 1) {
      matrix[j][0] = j;
    }

    for (let j = 1; j <= str2.length; j += 1) {
      for (let i = 1; i <= str1.length; i += 1) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator,
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s\u4e00-\u9fff]/g, '')
      .trim();
  }
}