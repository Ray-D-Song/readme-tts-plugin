import { ExtensionMessage, ReadingState, TTSResponse } from '../types';
import { TTSFetcher } from '../utils/fetcher';

interface TabState {
  isReading: boolean;
  readingState?: ReadingState;
}

export default defineBackground(() => {
  console.log('TTS Background Script initialized', { id: browser.runtime.id });
  
  const tabStates = new Map<number, TabState>();
  const ttsFetcher = new TTSFetcher();

  // Handle messages from content scripts and popup
  browser.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
    const tabId = sender.tab?.id || message.tabId;
    
    if (!tabId) {
      sendResponse({ success: false, error: 'No tab ID' });
      return false;
    }

    switch (message.type) {
      case 'UPDATE_STATE':
        handleStateUpdate(tabId, message.payload);
        sendResponse({ success: true });
        return false; // Synchronous response
        
      case 'START_READING':
        handleStartReading(tabId);
        forwardToContentScript(tabId, message);
        sendResponse({ success: true });
        return false; // Synchronous response
        
      case 'PAUSE_READING':
      case 'RESUME_READING':
      case 'STOP_READING':
      case 'NEXT_CHUNK':
      case 'PREV_CHUNK':
      case 'SEEK_TO_CHUNK':
        forwardToContentScript(tabId, message);
        sendResponse({ success: true });
        return false; // Synchronous response
        
      case 'UPDATE_TTS_CONFIG':
        if (message.payload) {
          ttsFetcher.updateConfig(message.payload);
        }
        forwardToContentScript(tabId, message);
        sendResponse({ success: true });
        return false; // Synchronous response
        
      case 'TEST_TTS_CONNECTION':
        handleTestTTSConnection(sendResponse);
        return true; // Asynchronous response
        
      case 'REQUEST_TTS':
        handleRequestTTS(message.payload, sendResponse);
        return true; // Asynchronous response
        
      case 'REQUEST_TTS_BATCH':
        handleRequestTTSBatch(message.payload, sendResponse);
        return true; // Asynchronous response
        
      case 'ENABLE_MODULE':
      case 'DISABLE_MODULE':
      case 'GET_MODULE_STATUS':
        forwardToContentScript(tabId, message);
        sendResponse({ success: true });
        return false; // Synchronous response
        
      case 'CHECK_READABILITY':
      case 'EXTRACT_CONTENT':
        forwardToContentScript(tabId, message);
        sendResponse({ success: true });
        return false; // Synchronous response
        
      default:
        sendResponse({ success: false, error: 'Unknown message type' });
        return false; // Synchronous response
    }
  });

  // Handle tab updates
  browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'complete') {
      // Reset tab state when page loads
      tabStates.delete(tabId);
    }
  });

  // Clean up when tabs are closed
  browser.tabs.onRemoved.addListener((tabId) => {
    tabStates.delete(tabId);
  });

  function handleStateUpdate(tabId: number, state: ReadingState) {
    const tabState = tabStates.get(tabId) || { isReading: false };
    tabState.readingState = state;
    tabState.isReading = state.isPlaying;
    tabStates.set(tabId, tabState);
    
    // Notify popup if open
    browser.runtime.sendMessage({
      type: 'UPDATE_STATE',
      payload: state,
      tabId
    } as ExtensionMessage).catch(() => {
      // Popup might not be open, ignore error
    });
  }

  function handleStartReading(tabId: number) {
    const tabState = tabStates.get(tabId) || { isReading: false };
    tabState.isReading = true;
    tabStates.set(tabId, tabState);
  }

  function forwardToContentScript(tabId: number, message: ExtensionMessage) {
    browser.tabs.sendMessage(tabId, message).catch(error => {
      console.error('Failed to send message to content script:', error);
    });
  }

  function handleTestTTSConnection(sendResponse: (response: any) => void) {
    ttsFetcher.testConnection()
      .then(isConnected => {
        sendResponse({ success: true, data: { isConnected } });
      })
      .catch(error => {
        console.error('TTS connection test failed:', error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        sendResponse({ success: false, error: `TTS connection test failed: ${errorMessage}` });
      });
  }

  function handleRequestTTS(payload: { text: string }, sendResponse: (response: any) => void) {
    if (!payload?.text) {
      sendResponse({ success: false, error: 'Missing text parameter' });
      return;
    }

    ttsFetcher.requestTTS(payload.text)
      .then(response => {
        sendResponse({ success: true, data: response });
      })
      .catch(error => {
        console.error('TTS request failed:', error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        sendResponse({ success: false, error: `TTS request failed: ${errorMessage}` });
      });
  }

  function handleRequestTTSBatch(payload: { texts: string[] }, sendResponse: (response: any) => void) {
    if (!payload?.texts || !Array.isArray(payload.texts)) {
      sendResponse({ success: false, error: 'Missing or invalid texts parameter' });
      return;
    }

    ttsFetcher.requestTTSBatch(payload.texts)
      .then(responses => {
        sendResponse({ success: true, data: responses });
      })
      .catch(error => {
        console.error('TTS batch request failed:', error);
        const errorMessage = error instanceof Error ? error.message : String(error);
        sendResponse({ success: false, error: `TTS batch request failed: ${errorMessage}` });
      });
  }

  // API for popup to get current tab state
  browser.runtime.onConnect.addListener((port) => {
    if (port.name === 'popup') {
      port.onMessage.addListener(async (message) => {
        if (message.type === 'GET_TAB_STATE') {
          try {
            const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
            if (activeTab?.id) {
              const state = tabStates.get(activeTab.id);
              port.postMessage({
                type: 'TAB_STATE',
                payload: state || { isReading: false },
                tabId: activeTab.id
              });
            }
          } catch (error) {
            console.error('Failed to get active tab:', error);
          }
        }
      });
    }
  });
});
