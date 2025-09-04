export interface ScrollModuleConfig {
  enabled: boolean;
  behavior: 'smooth' | 'instant' | 'auto';
  block: 'start' | 'center' | 'end' | 'nearest';
  inline: 'start' | 'center' | 'end' | 'nearest';
  offsetTop: number;
  offsetBottom: number;
}

export class ScrollModule {
  private config: ScrollModuleConfig;
  private lastScrolledElement: Element | null = null;

  constructor(config: Partial<ScrollModuleConfig> = {}) {
    this.config = {
      enabled: false,
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest',
      offsetTop: 80,
      offsetBottom: 80,
      ...config
    };
  }

  scrollToElement(element: Element | null): boolean {
    if (!this.config.enabled) {
      console.log('ScrollModule: Disabled, skipping scroll');
      return false;
    }

    if (!element) {
      console.warn('ScrollModule: No element provided for scrolling');
      return false;
    }

    console.log('ScrollModule: Scrolling to element:', element);

    try {
      // 检查元素是否在视窗中
      if (this.isElementInViewport(element)) {
        console.log('ScrollModule: Element already in viewport, skipping scroll');
        return true;
      }

      // 执行滚动
      this.performScroll(element);
      this.lastScrolledElement = element;
      console.log('ScrollModule: Scroll completed');
      return true;
    } catch (error) {
      console.error('ScrollModule: Error scrolling to element:', error);
      return false;
    }
  }

  scrollToCurrentHighlight(): boolean {
    if (!this.config.enabled) {
      return false;
    }

    // 查找当前高亮的元素
    const highlightedElement = document.querySelector('.tts-current');
    if (highlightedElement) {
      return this.scrollToElement(highlightedElement);
    }

    console.warn('ScrollModule: No current highlight found');
    return false;
  }

  scrollToTop(): boolean {
    if (!this.config.enabled) {
      return false;
    }

    console.log('ScrollModule: Scrolling to top');
    try {
      window.scrollTo({
        top: 0,
        behavior: this.config.behavior
      });
      return true;
    } catch (error) {
      console.error('ScrollModule: Error scrolling to top:', error);
      return false;
    }
  }

  private performScroll(element: Element): void {
    // 使用 scrollIntoView API
    element.scrollIntoView({
      behavior: this.config.behavior,
      block: this.config.block,
      inline: this.config.inline
    });

    // 如果有偏移量，需要额外调整
    if (this.config.offsetTop !== 0) {
      setTimeout(() => {
        const rect = element.getBoundingClientRect();
        const currentScrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const targetScrollTop = currentScrollTop + rect.top - this.config.offsetTop;
        
        window.scrollTo({
          top: targetScrollTop,
          behavior: this.config.behavior
        });
      }, 100); // 小延迟确保 scrollIntoView 完成
    }
  }

  private isElementInViewport(element: Element): boolean {
    const rect = element.getBoundingClientRect();
    const windowHeight = window.innerHeight || document.documentElement.clientHeight;
    const windowWidth = window.innerWidth || document.documentElement.clientWidth;

    return (
      rect.top >= this.config.offsetTop &&
      rect.left >= 0 &&
      rect.bottom <= (windowHeight - this.config.offsetBottom) &&
      rect.right <= windowWidth
    );
  }

  updateConfig(config: Partial<ScrollModuleConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('ScrollModule: Config updated:', this.config);
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  enable(): void {
    this.config.enabled = true;
    console.log('ScrollModule: Enabled');
  }

  disable(): void {
    this.config.enabled = false;
    console.log('ScrollModule: Disabled');
  }

  getConfig(): ScrollModuleConfig {
    return { ...this.config };
  }

  getLastScrolledElement(): Element | null {
    return this.lastScrolledElement;
  }

  // 工具方法：获取元素相对于文档的位置
  getElementPosition(element: Element): { top: number; left: number } {
    const rect = element.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
    
    return {
      top: rect.top + scrollTop,
      left: rect.left + scrollLeft
    };
  }

  // 工具方法：检查元素是否部分可见
  isElementPartiallyVisible(element: Element): boolean {
    const rect = element.getBoundingClientRect();
    const windowHeight = window.innerHeight || document.documentElement.clientHeight;
    const windowWidth = window.innerWidth || document.documentElement.clientWidth;

    return (
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < windowHeight &&
      rect.left < windowWidth
    );
  }
}