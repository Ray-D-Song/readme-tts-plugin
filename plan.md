# AI 网页阅读插件开发计划

## 项目目标
开发一个 AI 驱动的网页阅读插件，能够：
1. 从网页提取主要文本内容
2. 将内容发送到服务端转换为语音
3. 在阅读时高亮当前正在朗读的内容

## 技术方案

### 1. 文本内容提取方案

#### 主要方案：Mozilla Readability
- **优势**：项目已包含 `@mozilla/readability` 依赖
- **原理**：使用 Firefox Reader Mode 的算法，能智能识别文章主体内容
- **适用场景**：新闻网站、博客、文章页面等结构化内容

#### 备用方案：CSS 选择器提取（⚠️废弃，不需要备用）
当 Readability 失败时的备用方案：
- 尝试常见的语义化选择器：`article`, `[role="main"]`, `main`, `.content` 等
- 过滤掉导航、广告、侧边栏等非主要内容
- 最后备用：清理后的 body 内容

#### 内容预处理和分块策略
- 清理多余空白字符和换行（⚠️废弃，不需要处理）
- **智能分块**：按固定字符/单词数分割（中文 50 字，英文 50 单词）
- 分块边界优化：在句号、问号等自然断句处调整边界（⚠️，这个由服务端处理，插件不考虑）
- 为每个文本块添加唯一标识，用于高亮定位和音频同步

### 2. 高亮阅读功能方案 - 双重处理法

#### 核心挑战
- Readability 处理后的 DOM 与原始页面 DOM 结构完全不同
- 需要在用户正在浏览的原始页面上实现高亮
- 必须建立 Readability 提取内容与原始 DOM 的精确映射关系

#### 双重处理架构
```typescript
interface ContentMapper {
  originalDOM: Document;           // 用户看到的原始页面
  readabilityDOM: Document;        // Readability 处理后的内容
  contentMapping: ContentMapping[]; // 两者之间的映射关系
}

interface ContentMapping {
  chunkId: string;
  readabilityText: string;      // Readability 提取的文本块
  originalMatches: OriginalMatch[]; // 在原始DOM中的匹配位置
}

interface OriginalMatch {
  element: Element;
  textContent: string;
  similarity: number;  // 相似度评分 (0-1)
  domPosition: DOMPosition;
}
```

#### 实现策略
1. **双重内容提取**：
   - 使用 Readability 提取干净的文本内容
   - 对提取的内容按 50 字/单词进行分块
   - 在原始 DOM 中搜索每个文本块的对应位置

2. **智能文本匹配算法**：
   - 使用 TreeWalker 遍历原始 DOM 的文本节点
   - 计算文本相似度（编辑距离、模糊匹配）
   - 为每个文本块找到最佳匹配位置（相似度 > 0.8）
   - 处理一对多、多对一的复杂映射关系

3. **高亮实现方式**：
   - **精确定位**：基于相似度最高的匹配位置
   - **Range 操作**：使用 document.createRange() 精确包装文本
   - **跨元素处理**：处理文本块跨越多个 DOM 元素的情况（⚠️不需要太精确，跨域时直接将跨越的部分纳入高亮）

4. **高亮效果**：
   - **当前块高亮**：明亮背景色，吸引注意力
   - **预高亮**：下一个块淡色显示，提升连贯性（不需要预高亮）
   - **平滑过渡**：CSS transition 实现自然过渡效果
   - **自动滚动**：当前阅读位置保持在视野中央

### 3. 插件架构设计

#### Content Script (内容脚本)
- **文件**：`entrypoints/content.ts`
- **功能**：
  - 检测页面类型，判断是否适合阅读（⚠️不需要监测，直接调用 readability）
  - 调用内容提取器获取主要文本
  - 实现高亮功能和 DOM 操作
  - 与 background script 通信

#### Background Script (后台脚本)
- **文件**：`entrypoints/background.ts`
- **功能**：
  - 处理与服务端的通信
  - 管理 TTS 请求队列和批量发送
  - 音频数据缓存和播放控制
  - 跨标签页状态管理
  - **智能预加载**：维护音频缓存池，确保至少 3 个音频块可用

#### Popup (弹出页面)
- **文件**：`entrypoints/popup/`
- **功能**：
  - 显示阅读控制界面
  - 播放/暂停/停止控制
  - 阅读进度显示
  - 设置选项（语速、音色等）

#### 组件模块
- **ContentExtractor**：内容提取器（Readability 集成）
- **TextChunker**：文本智能分块器（50字/单词分割）
- **ContentMapper**：双重 DOM 映射器（核心组件）
- **TextMatcher**：智能文本匹配算法
- **TextHighlighter**：精确高亮实现器
- **AudioPlayer**：音频播放控制器
- **AudioCacheManager**：音频缓存管理器
- **ReadingController**：阅读流程统一控制器

### 4. 音频流式处理和缓存机制

#### 数据结构设计
```typescript
interface TextChunk {
  id: string;
  content: string;
  wordCount: number;
  startIndex: number;
  endIndex: number;
}

interface AudioChunk {
  chunkId: string;
  audioData: string; // base64 encoded mp3
  duration: number;
  status: 'pending' | 'loading' | 'ready' | 'playing' | 'played';
}

interface ReadingState {
  textChunks: TextChunk[];
  audioChunks: AudioChunk[];
  currentChunkIndex: number;
  isPlaying: boolean;
}
```

#### 智能预加载机制
1. **缓存池管理**：
   - 维护至少 3 个音频块的缓存
   - 当缓存不足 3 个时触发批量请求
   - 根据网络状况动态调整预加载数量（⚠️暂时不考虑）

2. **批量请求策略**：
   - 缺几个请求几个就行
   - 处理边界情况：文本块不足时的优雅降级

3. **内存管理**：
   - 已播放的音频块及时清理
   - 最大缓存限制（如 20MB）（⚠️暂时不考虑）
   - 低内存设备的自适应策略（⚠️暂时不考虑）

#### 边界情况处理
1. **文本块不足场景**：
   ```typescript
   // 当剩余文本块 < 3 时的处理逻辑
   if (remainingChunks.length < 3) {
     // 请求所有剩余块
     requestAudio(remainingChunks);
   } else if (availableAudioChunks.length < 3) {
     // 请求下一批块（2-5个）
     const batchSize = Math.min(5, remainingChunks.length);
     requestAudio(remainingChunks.slice(0, batchSize));
   }
   ```

2. **播放完成检测**：
   - 最后一个音频块播放完成时的状态处理
   - 缓存清理和资源回收
   - 用户界面状态重置

#### API 接口规范
```typescript
// TTS 请求接口（单个文本块）
POST /api/tts
Content-Type: text/plain
Body: "这是要转换为语音的文本内容"

// 响应格式
{
  "audio": "base64_encoded_mp3_data"
}
```

#### 批量请求策略
- 对每个文本块发起独立的HTTP请求
- 使用 Promise.allSettled 并行处理多个请求
- 失败请求的单独重试机制
- 请求并发数限制（避免服务器压力）

#### 错误处理和重试
- 网络失败时的指数退避重试
- 服务端错误的降级策略
- 音频解码失败的处理

### 6. 技术细节

#### 关键算法
1. **双重 DOM 映射算法**：
   ```typescript
   class ContentMapper {
     async buildMapping(originalDOM: Document, cleanText: string) {
       const chunks = this.chunkText(cleanText);  // 50字/单词分块
       const mappings = [];
       
       for (const chunk of chunks) {
         const matches = await this.findOriginalMatches(originalDOM, chunk);
         mappings.push({
           chunkId: chunk.id,
           readabilityText: chunk.content,
           originalMatches: matches.filter(m => m.similarity > 0.8)
         });
       }
       
       return mappings;
     }
   }
   ```

2. **智能文本匹配算法**：
   ```typescript
   calculateSimilarity(text1: string, text2: string): number {
     const clean1 = this.normalizeText(text1);
     const clean2 = this.normalizeText(text2);
     
     // 完全包含关系
     if (clean1.includes(clean2) || clean2.includes(clean1)) {
       return 0.95;
     }
     
     // 编辑距离相似度
     const editDistance = this.levenshteinDistance(clean1, clean2);
     const maxLength = Math.max(clean1.length, clean2.length);
     return 1 - (editDistance / maxLength);
   }
   ```

3. **精确高亮定位算法**：
   ```typescript
   highlightChunk(mapping: ContentMapping) {
     const bestMatch = mapping.originalMatches[0]; // 相似度最高
     const range = this.createPreciseRange(bestMatch);
     
     try {
       this.wrapWithHighlight(range, mapping.chunkId);
     } catch {
       // 跨元素情况的处理
       this.handleCrossElementHighlight(mapping);
     }
   }
   ```


