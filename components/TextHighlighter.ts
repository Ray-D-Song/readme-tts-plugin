import { ContentMapping, OriginalMatch } from './ContentMapper';

export interface HighlightStyle {
  backgroundColor: string;
  color?: string;
  borderRadius?: string;
  transition?: string;
}

export class TextHighlighter {
  private static readonly HIGHLIGHT_CLASS = 'tts-highlight';
  private static readonly CURRENT_CLASS = 'tts-current';
  private currentHighlight: HTMLElement | null = null;
  private highlightStyle: HighlightStyle;

  constructor(style?: Partial<HighlightStyle>) {
    this.highlightStyle = {
      backgroundColor: '#ffeb3b',
      color: '#000',
      borderRadius: '2px',
      transition: 'all 0.3s ease',
      ...style
    };
    this.injectStyles();
  }

  highlightChunk(mapping: ContentMapping): boolean {
    this.clearCurrentHighlight();

    if (!mapping.originalMatches || mapping.originalMatches.length === 0) {
      console.warn('No matches found for chunk:', mapping.chunkId);
      return false;
    }

    const bestMatch = mapping.originalMatches[0];
    try {
      const range = this.createPreciseRange(bestMatch);
      if (range) {
        this.wrapWithHighlight(range, mapping.chunkId);
        this.scrollToHighlight();
        return true;
      }
    } catch (error) {
      console.error('Failed to highlight chunk:', error);
      return this.handleCrossElementHighlight(mapping);
    }

    return false;
  }

  clearCurrentHighlight(): void {
    if (this.currentHighlight) {
      this.unwrapHighlight(this.currentHighlight);
      this.currentHighlight = null;
    }

    document.querySelectorAll(`.${TextHighlighter.HIGHLIGHT_CLASS}`).forEach(el => {
      this.unwrapHighlight(el as HTMLElement);
    });
  }

  clearAllHighlights(): void {
    document.querySelectorAll(`.${TextHighlighter.HIGHLIGHT_CLASS}`).forEach(el => {
      this.unwrapHighlight(el as HTMLElement);
    });
    this.currentHighlight = null;
  }

  private createPreciseRange(match: OriginalMatch): Range | null {
    try {
      const range = document.createRange();
      const { startContainer, startOffset, endContainer, endOffset } = match.domPosition;

      if (startContainer.nodeType !== Node.TEXT_NODE || endContainer.nodeType !== Node.TEXT_NODE) {
        return null;
      }

      range.setStart(startContainer, Math.max(0, startOffset));
      range.setEnd(endContainer, Math.min(endContainer.textContent?.length || 0, endOffset));

      return range.collapsed ? null : range;
    } catch (error) {
      console.error('Failed to create range:', error);
      return null;
    }
  }

  private wrapWithHighlight(range: Range, chunkId: string): void {
    const span = document.createElement('span');
    span.className = `${TextHighlighter.HIGHLIGHT_CLASS} ${TextHighlighter.CURRENT_CLASS}`;
    span.dataset.chunkId = chunkId;
    
    try {
      range.surroundContents(span);
      this.currentHighlight = span;
    } catch (error) {
      const contents = range.extractContents();
      span.appendChild(contents);
      range.insertNode(span);
      this.currentHighlight = span;
    }
  }

  private handleCrossElementHighlight(mapping: ContentMapping): boolean {
    const bestMatch = mapping.originalMatches[0];
    if (!bestMatch || !bestMatch.element) return false;

    const element = bestMatch.element;
    const span = document.createElement('span');
    span.className = `${TextHighlighter.HIGHLIGHT_CLASS} ${TextHighlighter.CURRENT_CLASS}`;
    span.dataset.chunkId = mapping.chunkId;
    
    try {
      const textContent = element.textContent || '';
      const targetText = bestMatch.textContent;
      const index = textContent.indexOf(targetText);
      
      if (index !== -1) {
        const beforeText = textContent.substring(0, index);
        const afterText = textContent.substring(index + targetText.length);
        
        element.innerHTML = '';
        if (beforeText) element.appendChild(document.createTextNode(beforeText));
        
        span.textContent = targetText;
        element.appendChild(span);
        
        if (afterText) element.appendChild(document.createTextNode(afterText));
        
        this.currentHighlight = span;
        this.scrollToHighlight();
        return true;
      }
    } catch (error) {
      console.error('Cross-element highlighting failed:', error);
    }

    return false;
  }

  private unwrapHighlight(element: HTMLElement): void {
    const parent = element.parentNode;
    if (!parent) return;

    while (element.firstChild) {
      parent.insertBefore(element.firstChild, element);
    }
    parent.removeChild(element);
    
    parent.normalize();
  }

  private scrollToHighlight(): void {
    if (!this.currentHighlight) return;

    const rect = this.currentHighlight.getBoundingClientRect();
    const isVisible = (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight &&
      rect.right <= window.innerWidth
    );

    if (!isVisible) {
      this.currentHighlight.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest'
      });
    }
  }

  private injectStyles(): void {
    const existingStyle = document.getElementById('tts-highlight-styles');
    if (existingStyle) return;

    const style = document.createElement('style');
    style.id = 'tts-highlight-styles';
    style.textContent = `
      .${TextHighlighter.HIGHLIGHT_CLASS} {
        background-color: ${this.highlightStyle.backgroundColor} !important;
        color: ${this.highlightStyle.color} !important;
        border-radius: ${this.highlightStyle.borderRadius} !important;
        transition: ${this.highlightStyle.transition} !important;
        padding: 1px 2px !important;
        box-shadow: 0 0 3px rgba(255, 235, 59, 0.5) !important;
      }
      
      .${TextHighlighter.CURRENT_CLASS} {
        animation: tts-pulse 0.5s ease-in-out;
      }
      
      @keyframes tts-pulse {
        0% { opacity: 0.7; transform: scale(1); }
        50% { opacity: 1; transform: scale(1.02); }
        100% { opacity: 1; transform: scale(1); }
      }
    `;
    
    document.head.appendChild(style);
  }
}