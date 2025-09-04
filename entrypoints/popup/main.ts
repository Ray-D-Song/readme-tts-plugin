import './style.css';
import { ExtensionMessage, ReadingState } from '../../types';

interface PopupState {
  isReady: boolean;
  isLoading: boolean;
  error: string | null;
  readingState: ReadingState | null;
  tabId: number | null;
}

class PopupController {
  private state: PopupState;
  private port: Browser.runtime.Port | null = null;

  constructor() {
    this.state = {
      isReady: false,
      isLoading: true,
      error: null,
      readingState: null,
      tabId: null
    };
    
    this.initialize();
  }

  private async initialize(): Promise<void> {
    this.render();
    this.setupEventListeners();
    
    try {
      await this.connectToBackground();
      await this.checkCurrentTab();
    } catch (error) {
      this.setState({ 
        isLoading: false, 
        error: `Initialization failed: ${error}` 
      });
    }
  }

  private async connectToBackground(): Promise<void> {
    this.port = browser.runtime.connect({ name: 'popup' });
    
    this.port.onMessage.addListener((message) => {
      if (message.type === 'TAB_STATE') {
        this.handleTabState(message.payload, message.tabId);
      } else if (message.type === 'UPDATE_STATE') {
        this.handleStateUpdate(message.payload);
      }
    });
    
    this.port.postMessage({ type: 'GET_TAB_STATE' });
  }

  private async checkCurrentTab(): Promise<void> {
    try {
      const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (activeTab?.id) {
        this.setState({ tabId: activeTab.id });
        
        // Check if page is readable without initializing TTS
        const response = await browser.tabs.sendMessage(activeTab.id, {
          type: 'CHECK_READABILITY'
        } as ExtensionMessage);
        
        if (response?.success && response.data?.isReadable) {
          this.setState({ 
            isReady: true, 
            isLoading: false,
            readingState: {
              textChunks: [],
              audioChunks: [],
              currentChunkIndex: -1,
              isPlaying: false,
              isPaused: false,
              totalDuration: 0,
              currentTime: 0
            }
          });
        } else {
          this.setState({ 
            isReady: false, 
            isLoading: false, 
            error: response?.data?.error || response?.error || 'Page is not suitable for reading'
          });
        }
      }
    } catch (error) {
      this.setState({ 
        isLoading: false, 
        error: 'Cannot communicate with the current page. Please refresh the page and try again.'
      });
    }
  }

  private handleTabState(tabState: any, tabId: number): void {
    this.setState({ 
      tabId,
      readingState: tabState.readingState || null,
      isLoading: false
    });
  }

  private handleStateUpdate(readingState: ReadingState): void {
    this.setState({ readingState });
  }

  private async sendMessage(message: ExtensionMessage): Promise<any> {
    if (!this.state.tabId) {
      throw new Error('No active tab');
    }
    
    const response = await browser.runtime.sendMessage({
      ...message,
      tabId: this.state.tabId
    });
    
    return response;
  }

  private async startReading(): Promise<void> {
    try {
      await this.sendMessage({ type: 'START_READING' });
    } catch (error) {
      this.setState({ error: `Failed to start reading: ${error}` });
    }
  }

  private async pauseReading(): Promise<void> {
    try {
      await this.sendMessage({ type: 'PAUSE_READING' });
    } catch (error) {
      this.setState({ error: `Failed to pause reading: ${error}` });
    }
  }

  private async resumeReading(): Promise<void> {
    try {
      await this.sendMessage({ type: 'RESUME_READING' });
    } catch (error) {
      this.setState({ error: `Failed to resume reading: ${error}` });
    }
  }

  private async stopReading(): Promise<void> {
    try {
      await this.sendMessage({ type: 'STOP_READING' });
    } catch (error) {
      this.setState({ error: `Failed to stop reading: ${error}` });
    }
  }

  private async nextChunk(): Promise<void> {
    try {
      await this.sendMessage({ type: 'NEXT_CHUNK' });
    } catch (error) {
      this.setState({ error: `Failed to go to next chunk: ${error}` });
    }
  }

  private async previousChunk(): Promise<void> {
    try {
      await this.sendMessage({ type: 'PREV_CHUNK' });
    } catch (error) {
      this.setState({ error: `Failed to go to previous chunk: ${error}` });
    }
  }

  private setupEventListeners(): void {
    // Main control buttons
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const action = target.dataset.action;
      
      if (!action) return;
      
      switch (action) {
        case 'start':
          this.startReading();
          break;
        case 'pause':
          this.pauseReading();
          break;
        case 'resume':
          this.resumeReading();
          break;
        case 'stop':
          this.stopReading();
          break;
        case 'next':
          this.nextChunk();
          break;
        case 'prev':
          this.previousChunk();
          break;
      }
    });

    // Speed slider
    document.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      const type = target.dataset.type;
      
      if (type === 'speed') {
        // TODO: Implement speed control
      }
    });
  }

  private setState(updates: Partial<PopupState>): void {
    this.state = { ...this.state, ...updates };
    this.render();
  }

  private render(): void {
    const app = document.querySelector('#app')!;
    
    if (this.state.isLoading) {
      app.innerHTML = this.renderLoading();
      return;
    }
    
    if (this.state.error && !this.state.isReady) {
      app.innerHTML = this.renderError();
      return;
    }
    
    app.innerHTML = this.renderMain();
  }

  private renderLoading(): string {
    return `
      <div class="container">
        <div class="loading">
          <div class="spinner"></div>
          <span>Initializing...</span>
        </div>
      </div>
    `;
  }

  private renderError(): string {
    return `
      <div class="container">
        <div class="header">
          <div class="title">TTS Reader</div>
          <div class="status error">Error</div>
        </div>
        <div class="error-message">
          ${this.state.error}
        </div>
        <button class="btn primary" onclick="window.location.reload()">
          Retry
        </button>
      </div>
    `;
  }

  private renderMain(): string {
    const state = this.state.readingState;
    const isPlaying = state?.isPlaying || false;
    const isPaused = state?.isPaused || false;
    const currentChunk = state?.currentChunkIndex ?? -1;
    const totalChunks = state?.textChunks?.length ?? 0;
    const progress = totalChunks > 0 ? ((currentChunk + 1) / totalChunks) * 100 : 0;
    
    let status = 'ready';
    let statusText = 'Ready';
    
    if (isPlaying) {
      status = 'playing';
      statusText = 'Playing';
    } else if (isPaused) {
      status = 'paused';
      statusText = 'Paused';
    }

    return `
      <div class="container">
        <div class="header">
          <div class="title">TTS Reader</div>
          <div class="status ${status}">${statusText}</div>
        </div>
        
        ${this.state.error ? `<div class="error-message">${this.state.error}</div>` : ''}
        
        <div class="controls">
          ${!isPlaying && !isPaused ? `
            <button class="btn primary" data-action="start">
              ▶ Start Reading
            </button>
          ` : ''}
          
          ${isPlaying ? `
            <button class="btn" data-action="pause">⏸ Pause</button>
          ` : ''}
          
          ${isPaused ? `
            <button class="btn primary" data-action="resume">▶ Resume</button>
          ` : ''}
          
          ${(isPlaying || isPaused) ? `
            <button class="btn" data-action="stop">⏹ Stop</button>
          ` : ''}
        </div>
        
        ${totalChunks > 0 && currentChunk >= 0 ? `
          <div class="progress-section">
            <div class="progress-info">
              <span>Progress</span>
              <span>${Math.round(progress)}%</span>
            </div>
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${progress}%"></div>
            </div>
            
            <div class="chunk-nav">
              <button class="btn" data-action="prev" ${currentChunk <= 0 ? 'disabled' : ''}>
                ⏮
              </button>
              <div class="chunk-info">
                ${currentChunk + 1} / ${totalChunks}
              </div>
              <button class="btn" data-action="next" ${currentChunk >= totalChunks - 1 ? 'disabled' : ''}>
                ⏭
              </button>
            </div>
          </div>
        ` : ''}
        
        <div class="settings-section">
          <div class="settings-row">
            <div class="settings-label">Speed</div>
            <div class="slider-container">
              <input type="range" class="slider" min="0.5" max="3" step="0.1" value="1.0" data-type="speed">
              <div class="slider-value">1.0x</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

// Initialize popup when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new PopupController());
} else {
  new PopupController();
}
