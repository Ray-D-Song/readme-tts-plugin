import { Readability } from '@mozilla/readability';

export interface ExtractedContent {
  title: string;
  content: string;
  textContent: string;
  length: number;
  excerpt: string;
  siteName: string;
}

export class ContentExtractor {
  private doc: Document;

  constructor(doc: Document = document) {
    this.doc = doc;
  }

  extract(): ExtractedContent | null {
    try {
      const documentClone = this.doc.cloneNode(true) as Document;
      const reader = new Readability(documentClone);
      const article = reader.parse();

      if (!article || !article.textContent) {
        return null;
      }

      return {
        title: article.title || '',
        content: article.content || '',
        textContent: article.textContent,
        length: article.length || 0,
        excerpt: article.excerpt || '',
        siteName: article.siteName || ''
      };
    } catch (error) {
      console.error('Content extraction failed:', error);
      return null;
    }
  }

  isReadable(): boolean {
    try {
      const documentClone = this.doc.cloneNode(true) as Document;
      const reader = new Readability(documentClone);
      const article = reader.parse();
      return article !== null && (article.textContent?.length || 0) > 100;
    } catch {
      return false;
    }
  }
}