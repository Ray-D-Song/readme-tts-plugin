# TTS Reading Plugin

A browser extension that converts webpage content to speech with synchronized highlighting.

## Features

- ✅ Content extraction using Mozilla Readability
- ✅ Smart text chunking (50 characters for Chinese, 50 words for English)
- ✅ Dual DOM mapping for accurate highlighting
- ✅ Text similarity matching with Levenshtein distance
- ✅ Precise highlighting with Range operations
- ✅ Audio caching and preloading system
- ✅ Cross-browser background script communication
- ✅ Modern popup interface with controls

## Architecture

### Core Components

- **ContentExtractor**: Extracts readable content using Mozilla Readability
- **TextChunker**: Splits text into optimal chunks for TTS processing
- **ContentMapper**: Maps extracted content to original DOM elements
- **TextHighlighter**: Highlights current reading position with smooth animations
- **AudioPlayer**: Handles audio playbook with event management
- **AudioCacheManager**: Manages audio caching with intelligent preloading
- **ReadingController**: Coordinates all components and manages state
- **TTSFetcher**: Handles all TTS API communication with retry logic and error handling

### Extension Structure

- **Background Script**: Handles TTS API communication and cross-tab state management
- **Content Script**: Runs on web pages, manages reading controller and highlighting
- **Popup Interface**: Provides user controls for playback and settings

## Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Start development server:
   ```bash
   pnpm dev
   ```

3. Load the extension in Chrome:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `.output/chrome-mv3` directory

## Testing

### Manual Testing Steps

1. **Content Readability Test**:
   - Navigate to a webpage with substantial text (e.g., a blog post, news article, or documentation)
   - Open the extension popup
   - Verify the page is detected as "Ready" for reading
   - **Important**: At this stage, no TTS requests should be made

2. **Start Reading Test**:
   - Click the "Start Reading" button
   - Verify TTS requests begin only after clicking start
   - Check browser console for chunk information
   - Verify chunks are appropriately sized (50 chars for Chinese, 50 words for English)

3. **Highlighting Test**:
   - Start reading and observe highlighting behavior
   - Verify text is accurately highlighted as audio plays
   - Test on pages with complex layouts

4. **Audio System Test**:
   - **Note**: This requires a TTS API server
   - The extension expects a POST endpoint at `/api/tts`
   - Request format: Plain text in body
   - Response format: `{ "audio": "base64_encoded_mp3_data" }`

5. **Control Interface Test**:
   - Test play/pause/stop controls
   - Test next/previous chunk navigation
   - Test progress tracking

### API Requirements

The extension requires a TTS API server with the following endpoint:

```
POST /api/tts
Content-Type: text/plain
Body: "Text to convert to speech"

Response:
{
  "audio": "base64_encoded_mp3_data"
}
```

### TTS Configuration

The extension supports configurable TTS settings:

```typescript
// Configure TTS API
const ttsConfig = {
  apiUrl: 'https://your-tts-server.com/api/tts',
  timeout: 30000,      // Request timeout in milliseconds
  retryAttempts: 3,    // Number of retry attempts
  retryDelay: 1000     // Base retry delay in milliseconds
};

// Update configuration via message
browser.runtime.sendMessage({
  type: 'UPDATE_TTS_CONFIG',
  payload: ttsConfig
});

// Test connection
browser.runtime.sendMessage({
  type: 'TEST_TTS_CONNECTION'
});
```

### TTSFetcher Features

- **Automatic Retry**: Exponential backoff with jitter for failed requests
- **Request Timeout**: Configurable timeout for each request
- **Batch Processing**: Parallel processing with configurable concurrency limits
- **Connection Testing**: Built-in connectivity testing
- **Error Handling**: Comprehensive error reporting and recovery
- **CORS Solution**: All TTS requests are proxied through Background Script to bypass CORS restrictions

### CORS解决方案

插件通过以下方式解决跨域问题：

1. **权限配置**: 在`wxt.config.ts`中配置了`host_permissions`
2. **请求代理**: Content Script通过Background Script代理所有TTS API请求
3. **消息传递**: 使用`browser.runtime.sendMessage`在不同context间通信

**请求流程：**
```
Content Script → Background Script → TTS API Server
     ↑                    ↓
AudioCacheManager    TTSFetcher (无CORS限制)
```

### Development Commands

- `pnpm dev` - Start development server for Chrome
- `pnpm dev:firefox` - Start development server for Firefox
- `pnpm build` - Build extension for Chrome
- `pnpm build:firefox` - Build extension for Firefox
- `pnpm compile` - Type check without building

## Implementation Status

✅ **Completed Components**:
- Content extraction with Mozilla Readability
- Smart text chunking with language detection
- Dual DOM mapping system for accurate highlighting
- Text matching algorithm with similarity scoring
- Highlighting system with Range operations and animations
- Background script for TTS communication and state management
- Audio caching with intelligent preloading (triggered only on start)
- Modern popup interface with full playback controls
- Cross-browser compatibility layer
- Lazy loading: TTS requests only begin when user clicks "Start Reading"

🔧 **Requires External Setup**:
- TTS API server (endpoint specification provided above)
- Optional: Custom TTS API URL configuration

The core plugin functionality is complete and ready for testing. The main requirement is setting up a compatible TTS API server to handle audio generation.