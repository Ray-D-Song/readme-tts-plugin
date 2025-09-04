import { ReadingController } from '../components/ReadingController';
import { ExtensionMessage } from '../types';

export default defineContentScript({
  matches: ['*://*/*'], // Run on all pages
  main() {
    console.log('TTS Content Script initialized');
    
    let readingController: ReadingController | null = null;

    function initializeController(ttsConfig?: any) {
      if (!readingController) {
        readingController = new ReadingController(ttsConfig);
      } else if (ttsConfig) {
        readingController.updateTTSConfig(ttsConfig);
      }
      return readingController;
    }

    // Handle messages from popup/background
    browser.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
      console.log('Content script received message:', message);
      
      const controller = initializeController(message.payload?.ttsConfig);
      
      switch (message.type) {
        case 'CHECK_READABILITY':
          handleCheckReadability(controller, sendResponse);
          break;
          
        case 'EXTRACT_CONTENT':
          handleExtractContent(controller, sendResponse);
          break;
          
        case 'START_READING':
          handleStartReading(controller, sendResponse);
          break;
          
        case 'PAUSE_READING':
          controller.pauseReading();
          sendResponse({ success: true });
          break;
          
        case 'RESUME_READING':
          controller.resumeReading();
          sendResponse({ success: true });
          break;
          
        case 'STOP_READING':
          controller.stopReading();
          sendResponse({ success: true });
          break;
          
        case 'NEXT_CHUNK':
          handleNextChunk(controller, sendResponse);
          break;
          
        case 'PREV_CHUNK':
          handlePrevChunk(controller, sendResponse);
          break;
          
        case 'SEEK_TO_CHUNK':
          handleSeekToChunk(controller, message.payload, sendResponse);
          break;

        case 'UPDATE_TTS_CONFIG':
          handleUpdateTTSConfig(controller, message.payload, sendResponse);
          break;

        case 'TEST_TTS_CONNECTION':
          handleTestTTSConnection(controller, sendResponse);
          break;

        case 'ENABLE_MODULE':
          handleEnableModule(controller, message.payload, sendResponse);
          break;

        case 'DISABLE_MODULE':
          handleDisableModule(controller, message.payload, sendResponse);
          break;

        case 'GET_MODULE_STATUS':
          handleGetModuleStatus(controller, sendResponse);
          break;
          
        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
      
      return true; // Keep message channel open for async response
    });

    function handleCheckReadability(controller: ReadingController, sendResponse: (response: any) => void) {
      try {
        const result = controller.checkReadability();
        sendResponse({ 
          success: true, 
          data: result
        });
      } catch (error) {
        console.error('Readability check failed:', error);
        sendResponse({ 
          success: false, 
          error: `Readability check failed: ${error}`,
          data: { isReadable: false }
        });
      }
    }

    async function handleExtractContent(controller: ReadingController, sendResponse: (response: any) => void) {
      try {
        const success = await controller.initialize();
        if (success) {
          const state = controller.getState();
          sendResponse({ 
            success: true, 
            data: {
              isReadable: true,
              totalChunks: state.textChunks.length,
              state
            }
          });
        } else {
          sendResponse({ 
            success: false, 
            error: 'Page is not suitable for reading',
            data: { isReadable: false }
          });
        }
      } catch (error) {
        console.error('Content extraction failed:', error);
        sendResponse({ 
          success: false, 
          error: `Content extraction failed: ${error}`,
          data: { isReadable: false }
        });
      }
    }

    async function handleStartReading(controller: ReadingController, sendResponse: (response: any) => void) {
      try {
        await controller.startReading();
        const state = controller.getState();
        sendResponse({ success: true, data: state });
      } catch (error) {
        console.error('Failed to start reading:', error);
        sendResponse({ success: false, error: `Failed to start reading: ${error}` });
      }
    }

    async function handleNextChunk(controller: ReadingController, sendResponse: (response: any) => void) {
      try {
        await controller.nextChunk();
        const state = controller.getState();
        sendResponse({ success: true, data: state });
      } catch (error) {
        console.error('Failed to go to next chunk:', error);
        sendResponse({ success: false, error: `Failed to go to next chunk: ${error}` });
      }
    }

    async function handlePrevChunk(controller: ReadingController, sendResponse: (response: any) => void) {
      try {
        await controller.previousChunk();
        const state = controller.getState();
        sendResponse({ success: true, data: state });
      } catch (error) {
        console.error('Failed to go to previous chunk:', error);
        sendResponse({ success: false, error: `Failed to go to previous chunk: ${error}` });
      }
    }

    async function handleSeekToChunk(controller: ReadingController, index: number, sendResponse: (response: any) => void) {
      try {
        await controller.seekToChunk(index);
        const state = controller.getState();
        sendResponse({ success: true, data: state });
      } catch (error) {
        console.error('Failed to seek to chunk:', error);
        sendResponse({ success: false, error: `Failed to seek to chunk: ${error}` });
      }
    }

    function handleUpdateTTSConfig(controller: ReadingController, config: any, sendResponse: (response: any) => void) {
      try {
        controller.updateTTSConfig(config);
        sendResponse({ success: true });
      } catch (error) {
        console.error('Failed to update TTS config:', error);
        sendResponse({ success: false, error: `Failed to update TTS config: ${error}` });
      }
    }

    async function handleTestTTSConnection(controller: ReadingController, sendResponse: (response: any) => void) {
      try {
        const isConnected = await controller.testTTSConnection();
        sendResponse({ success: true, data: { isConnected } });
      } catch (error) {
        console.error('Failed to test TTS connection:', error);
        sendResponse({ success: false, error: `Failed to test TTS connection: ${error}` });
      }
    }

    function handleEnableModule(controller: ReadingController, payload: { module: string }, sendResponse: (response: any) => void) {
      try {
        const { module } = payload;
        switch (module) {
          case 'mapping':
            controller.enableMapping();
            break;
          case 'highlighting':
            controller.enableHighlighting();
            break;
          case 'scrolling':
            controller.enableScrolling();
            break;
          default:
            sendResponse({ success: false, error: `Unknown module: ${module}` });
            return;
        }
        sendResponse({ success: true, data: controller.getModuleStatus() });
      } catch (error) {
        console.error('Failed to enable module:', error);
        sendResponse({ success: false, error: `Failed to enable module: ${error}` });
      }
    }

    function handleDisableModule(controller: ReadingController, payload: { module: string }, sendResponse: (response: any) => void) {
      try {
        const { module } = payload;
        switch (module) {
          case 'mapping':
            controller.disableMapping();
            break;
          case 'highlighting':
            controller.disableHighlighting();
            break;
          case 'scrolling':
            controller.disableScrolling();
            break;
          default:
            sendResponse({ success: false, error: `Unknown module: ${module}` });
            return;
        }
        sendResponse({ success: true, data: controller.getModuleStatus() });
      } catch (error) {
        console.error('Failed to disable module:', error);
        sendResponse({ success: false, error: `Failed to disable module: ${error}` });
      }
    }

    function handleGetModuleStatus(controller: ReadingController, sendResponse: (response: any) => void) {
      try {
        const status = controller.getModuleStatus();
        sendResponse({ success: true, data: status });
      } catch (error) {
        console.error('Failed to get module status:', error);
        sendResponse({ success: false, error: `Failed to get module status: ${error}` });
      }
    }

    // Clean up when page is unloading
    window.addEventListener('beforeunload', () => {
      if (readingController) {
        readingController.destroy();
      }
    });

    // Optional: Auto-initialize on certain pages (like README files)
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', checkAutoInit);
    } else {
      checkAutoInit();
    }

    function checkAutoInit() {
      const url = window.location.href.toLowerCase();
      const title = document.title.toLowerCase();
      
      // Auto-initialize for README files or documentation pages
      if (url.includes('readme') || 
          title.includes('readme') || 
          url.includes('/docs/') ||
          document.querySelector('article') ||
          document.querySelector('[role="main"]')) {
        // Could auto-initialize here, but we'll wait for user action
        console.log('Page detected as potentially readable');
      }
    }
  },
});
