# 「山隅星途」MVP Implementation Plan

> **实施状态说明：** 后续需求增加了统一账号密码登录、教师/学生分流、教师学生监控看板和面向负责教师的红色预警订阅通知。当前代码已按新流程实现，下方早期任务中的“仅 OpenID”描述不再代表最终数据模型。实际部署以 `README.md` 和 `docs/database-schema.md` 为准。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建可直接导入微信开发者工具、使用 CloudBase、支持文字和按住说话输入、保存历史与长期记忆的「山隅星途」体验版。

**Architecture:** 原生微信小程序只负责页面与录音交互，所有身份判断、数据库访问、安全判断和模型调用均在 CloudBase 云函数完成。文本与 ASR 使用 Provider 接口隔离供应商，核心规则拆成不依赖微信 SDK 的纯 JavaScript 模块，以 Node.js 内置测试运行器执行 TDD。

**Tech Stack:** WXML、WXSS、JavaScript、微信小程序 API、CloudBase、Node.js 20.19、DeepSeek V4 Flash、Qwen-Audio 3.0 ASR Flash、Node.js `node:test`。

**Spec:** `docs/superpowers/specs/2026-08-28-shanyu-xingtu-architecture-design.md`

## Global Constraints

- 所有真实 API Key 只存在于云函数环境变量，禁止进入小程序代码、README、测试夹具和日志。
- 服务端从微信上下文读取 OpenID，禁止信任客户端传入的 `userId` 或 `openid`。
- 语音识别结果回填输入框，不自动发送。
- 原始录音只临时保存，识别完成后删除。
- MVP 不使用跨端框架、向量数据库、流式 ASR、TTS、实时语音通话或大型 Web 框架。
- AI 对话必须具有可见的“AI 生成”标识，不宣称真人或心理治疗能力。
- 所有业务函数先写失败测试，确认失败原因后再写最小实现。

---

### Task 1: 工程骨架与可执行检查

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `project.config.json`
- Create: `project.private.config.example.json`
- Create: `miniprogram/app.js`
- Create: `miniprogram/app.json`
- Create: `miniprogram/app.wxss`
- Create: `scripts/validate-project.js`
- Test: `tests/project-structure.test.js`

**Interfaces:**
- Consumes: 无。
- Produces: `npm test`、`npm run validate`，以及微信开发者工具可识别的项目入口。

- [ ] **Step 1: 写项目结构失败测试**

```js
test('project declares every required page', () => {
  const app = readJson('miniprogram/app.json')
  assert.deepEqual(app.pages, [
    'pages/onboarding/onboarding', 'pages/chat/chat',
    'pages/history/history', 'pages/profile/profile',
    'pages/memories/memories'
  ])
})
```

- [ ] **Step 2: 运行 `node --test tests/project-structure.test.js`，确认因文件缺失而失败**
- [ ] **Step 3: 创建最小项目配置和校验脚本，使测试通过**
- [ ] **Step 4: 运行 `npm test` 和 `npm run validate`**

### Task 2: 共享校验、身份与错误协议

**Files:**
- Create: `cloudfunctions/shared/validation.js`
- Create: `cloudfunctions/shared/errors.js`
- Create: `cloudfunctions/shared/identity.js`
- Test: `tests/shared/validation.test.js`
- Test: `tests/shared/identity.test.js`

**Interfaces:**
- Consumes: 云函数事件和 `cloud.getWXContext()`。
- Produces: `validateProfile(input)`、`validateMessage(input)`、`requireOpenId(getContext)`、`AppError`、`toPublicError(error)`。

- [ ] **Step 1: 写空消息、超长消息和缺少 OpenID 的失败测试**

```js
test('rejects blank chat content', () => {
  assert.throws(() => validateMessage({ content: '  ' }), /EMPTY_MESSAGE/)
})
```

- [ ] **Step 2: 运行定向测试并确认模块不存在导致失败**
- [ ] **Step 3: 实现纯函数校验、错误码和 OpenID 获取**
- [ ] **Step 4: 运行共享模块测试，确认全部通过**

### Task 3: 用户资料云函数与 onboarding

**Files:**
- Create: `cloudfunctions/profileService/index.js`
- Create: `cloudfunctions/profileService/service.js`
- Create: `cloudfunctions/profileService/package.json`
- Create: `miniprogram/services/cloud.js`
- Create: `miniprogram/pages/onboarding/onboarding.{js,json,wxml,wxss}`
- Create: `miniprogram/pages/profile/profile.{js,json,wxml,wxss}`
- Test: `tests/profile/profile-service.test.js`

**Interfaces:**
- Consumes: `requireOpenId()`、数据库集合 `users`。
- Produces: `getProfile()` 和 `saveProfile(profile)`；前端 `callCloud(name, data)`。

- [ ] **Step 1: 写“客户端 openid 被忽略、资料只按服务端 OpenID 保存”的失败测试**

```js
test('saves profile under authenticated openid', async () => {
  const result = await saveProfile({ nickname: '小雨', grade: '六年级', openid: 'fake' })
  assert.equal(result.openid, 'openid-from-context')
})
```

- [ ] **Step 2: 运行测试，确认 service 缺失而失败**
- [ ] **Step 3: 注入数据库依赖并实现 profile service**
- [ ] **Step 4: 实现 onboarding 表单、首次进入分流和 profile 展示**
- [ ] **Step 5: 运行 profile 测试和项目校验**

### Task 4: 文本模型 Provider、上下文与安全回复

**Files:**
- Create: `cloudfunctions/chatService/providers/text/openai-compatible.js`
- Create: `cloudfunctions/chatService/prompts/xiaoxing-system.js`
- Create: `cloudfunctions/chatService/context/build-context.js`
- Create: `cloudfunctions/chatService/safety/policy.js`
- Test: `tests/chat/text-provider.test.js`
- Test: `tests/chat/context.test.js`
- Test: `tests/chat/safety.test.js`

**Interfaces:**
- Consumes: `{ baseUrl, apiKey, modelName, fetchImpl }` 与消息/记忆数组。
- Produces: `createTextProvider(config).reply(messages)`、`buildContext(input)`、`classifyImmediateRisk(text)`。

- [ ] **Step 1: 写 Provider 请求格式、超时和非法响应失败测试**

```js
test('uses server-side bearer token and configured model', async () => {
  const reply = await provider.reply([{ role: 'user', content: '你好' }])
  assert.equal(reply, '你好呀')
  assert.equal(captured.body.model, 'deepseek-v4-flash')
})
```

- [ ] **Step 2: 确认测试因模块缺失失败**
- [ ] **Step 3: 实现 OpenAI-Compatible Provider，不记录密钥或正文**
- [ ] **Step 4: 写上下文裁剪和最多 5 条记忆测试，再实现**
- [ ] **Step 5: 写即时危险短语测试，再实现确定性安全回复**
- [ ] **Step 6: 运行 chat 纯模块测试**

### Task 5: 聊天云函数、消息幂等与历史

**Files:**
- Create: `cloudfunctions/chatService/index.js`
- Create: `cloudfunctions/chatService/service.js`
- Create: `cloudfunctions/chatService/package.json`
- Create: `miniprogram/pages/chat/chat.{js,json,wxml,wxss}`
- Create: `miniprogram/pages/history/history.{js,json,wxml,wxss}`
- Create: `miniprogram/utils/message-state.js`
- Test: `tests/chat/chat-service.test.js`
- Test: `tests/miniprogram/message-state.test.js`

**Interfaces:**
- Consumes: `users`、`conversations`、`messages`、`memories` 集合与 Text Provider。
- Produces: `sendMessage({ conversationId, content, type, clientMessageId })`、`listConversations()`、`getMessages({ conversationId, beforeSeq })`。

- [ ] **Step 1: 写新会话创建、会话归属校验和 clientMessageId 幂等测试**
- [ ] **Step 2: 确认测试因 service 缺失失败**
- [ ] **Step 3: 实现数据库适配后的聊天编排服务**
- [ ] **Step 4: 写发送中状态、失败保留文本和消息合并测试，再实现前端状态函数**
- [ ] **Step 5: 实现聊天页面、自动滚底、快捷开场和历史页面**
- [ ] **Step 6: 运行 chat、前端状态和项目结构测试**

### Task 6: Qwen ASR Provider 与临时音频云函数

**Files:**
- Create: `cloudfunctions/transcribeAudio/providers/asr/qwen.js`
- Create: `cloudfunctions/transcribeAudio/index.js`
- Create: `cloudfunctions/transcribeAudio/service.js`
- Create: `cloudfunctions/transcribeAudio/package.json`
- Test: `tests/asr/qwen-provider.test.js`
- Test: `tests/asr/transcribe-service.test.js`

**Interfaces:**
- Consumes: `{ fileId, openid }`、云存储临时 URL、Qwen API。
- Produces: `createQwenAsrProvider(config).transcribe(url)`、`transcribeOwnedFile(input)`。

- [ ] **Step 1: 写模型请求、空转写和非本人临时路径拒绝测试**
- [ ] **Step 2: 运行测试确认 RED**
- [ ] **Step 3: 实现 Qwen HTTP Provider 和文件归属校验**
- [ ] **Step 4: 实现 `finally` 删除临时音频的 service**
- [ ] **Step 5: 运行 ASR 测试**

### Task 7: 统一文字/语音输入组件

**Files:**
- Create: `miniprogram/components/chat-composer/chat-composer.{js,json,wxml,wxss}`
- Create: `miniprogram/utils/recorder-state.js`
- Modify: `miniprogram/pages/chat/chat.{js,json,wxml,wxss}`
- Test: `tests/miniprogram/recorder-state.test.js`

**Interfaces:**
- Consumes: `wx.getRecorderManager()`、`wx.cloud.uploadFile()`、`transcribeAudio` 云函数。
- Produces: `send` 事件 `{ content, type }`，其中 `type` 为 `text | voice_text`；转写成功只更新输入框。

- [ ] **Step 1: 写过短录音、取消录音和转写回填状态测试**
- [ ] **Step 2: 运行测试确认 RED**
- [ ] **Step 3: 实现纯 recorder 状态函数**
- [ ] **Step 4: 实现组件的键盘/语音切换、按住、上滑取消和 60 秒限制**
- [ ] **Step 5: 接入 chat 页面并确认不会自动发送转写结果**
- [ ] **Step 6: 运行 recorder 和项目校验测试**

### Task 8: 长期记忆提取、检索与删除

**Files:**
- Create: `cloudfunctions/memoryService/prompts/memory-extraction.js`
- Create: `cloudfunctions/memoryService/memory/deduplicate.js`
- Create: `cloudfunctions/memoryService/memory/retrieve.js`
- Create: `cloudfunctions/memoryService/service.js`
- Create: `cloudfunctions/memoryService/index.js`
- Create: `cloudfunctions/memoryService/package.json`
- Create: `miniprogram/pages/memories/memories.{js,json,wxml,wxss}`
- Test: `tests/memory/deduplicate.test.js`
- Test: `tests/memory/retrieve.test.js`
- Test: `tests/memory/memory-service.test.js`

**Interfaces:**
- Consumes: 最近未处理消息、Text Provider JSON 输出、`memories` 集合。
- Produces: `extractPendingMemories()`、`listMemories()`、`deleteMemory(memoryId)`、`selectRelevantMemories(query, memories, limit=5)`。

- [ ] **Step 1: 写精确重复、关键词相近、敏感内容过滤和最多 5 条检索测试**
- [ ] **Step 2: 运行测试确认 RED**
- [ ] **Step 3: 实现去重、检索和允许类型白名单**
- [ ] **Step 4: 实现模型 JSON 校验、待处理会话提取和软删除**
- [ ] **Step 5: 实现 memories 页面并接入 profile**
- [ ] **Step 6: 运行 memory 测试**

### Task 9: 配置、数据库说明、隐私与 README

**Files:**
- Create: `cloudbaserc.json`
- Create: `.env.example`
- Create: `docs/database-schema.md`
- Create: `docs/safety-policy.md`
- Create: `README.md`
- Modify: `scripts/validate-project.js`
- Test: `tests/config-safety.test.js`

**Interfaces:**
- Consumes: 全部云函数和环境变量名称。
- Produces: 可复制的 CloudBase 部署配置、数据库索引/权限步骤和中文运行说明。

- [ ] **Step 1: 写扫描仓库敏感密钥模式和必需文档存在性的失败测试**
- [ ] **Step 2: 运行测试确认 RED**
- [ ] **Step 3: 编写无真实密钥的配置、数据库、安全和部署文档**
- [ ] **Step 4: README 写清 AppID、环境 ID、集合、云函数、密钥和体验版上传步骤**
- [ ] **Step 5: 运行安全扫描与全量测试**

### Task 10: 完整验收与交付检查

**Files:**
- Modify: `README.md`
- Create: `docs/acceptance-checklist.md`

**Interfaces:**
- Consumes: 需求中的七个验收场景。
- Produces: 自动化结果和需要用户在微信开发者工具/真机完成的清单。

- [ ] **Step 1: 运行 `npm test`，预期所有测试通过且无 warning/error**
- [ ] **Step 2: 运行 `npm run validate`，预期 JSON、页面、云函数和配置完整**
- [ ] **Step 3: 运行密钥扫描，预期只出现变量名和占位符**
- [ ] **Step 4: 对照原始需求逐项检查页面、聊天、ASR、历史、记忆、安全和 README**
- [ ] **Step 5: 记录因缺少 AppID、CloudBase 环境和真实 API Key 而必须由用户完成的真机步骤**
