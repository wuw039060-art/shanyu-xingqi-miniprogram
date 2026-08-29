# 「山隅星途」MVP 技术栈与模型选型规划

> **2026-08-28 实施变更：** 根据后续确认，当前工程已增加统一账号密码登录、学生/教师角色分流、教师名下学生监控看板和教师微信红色预警通知。OpenID 只用于服务端绑定登录账号，业务数据以服务端 `accountId/userId` 隔离。长期记忆每 8 条持久化消息整理一次；记忆提取和风险分级提示词已内置。实际部署以项目根目录 `README.md` 和 `docs/database-schema.md` 为准。

**日期：** 2026-08-28  
**阶段：** 已进入本地 MVP 实施  
**目标：** 规划一个可直接导入微信开发者工具、使用 CloudBase 后端、同时支持键盘和语音输入的 AI 成长陪伴小程序体验版。

## 1. 选型结论

MVP 首选方案：

| 层级 | 选择 | 原因 |
| --- | --- | --- |
| 小程序前端 | 原生微信小程序：WXML + WXSS + JavaScript | 与微信录音、云开发、权限体系结合最直接；体验版不引入跨端框架 |
| 后端 | 腾讯云 CloudBase：普通云函数 + 文档型云数据库 + 云存储 | 可直接获得微信 OpenID，适合体验版的低运维需求 |
| 云函数运行时 | Node.js 20.19 | CloudBase 当前推荐且稳定；原生支持 `fetch`，不需要大型 Web 框架 |
| 文本模型 | `deepseek-v4-flash` | 官方 OpenAI-Compatible 接口、支持 JSON 输出、低成本、适合短对话与记忆提取 |
| 语音识别 | `qwen-audio-3.0-asr-flash` | 适合录完再识别的短音频；HTTP 接入，支持 MP3、方言、热词与上下文提示 |
| 内容安全 | 服务端高确定性规则 + 内置 DeepSeek 风险分级提示词 | 不增加第三套 API 配置，明显紧急语句可以在模型失败时兜底 |
| 自动化测试 | Node.js 内置测试运行器 + 云函数纯模块单测 + 微信开发者工具人工验收 | 控制依赖数量，同时覆盖核心业务逻辑 |

明确不选择：

- 不做实时流式 ASR、语音通话或 TTS。
- 不在小程序前端直接调用 DeepSeek、Qwen 或内容安全 API。
- 不为 MVP 自建 GPU 推理服务。
- 不引入 React、Vue、uni-app、Taro、NestJS、向量数据库或消息队列。

## 2. 文本模型决策

### 2.1 推荐：DeepSeek V4 Flash

模型配置：

```text
MODEL_PROVIDER=deepseek
MODEL_BASE_URL=https://api.deepseek.com
MODEL_NAME=deepseek-v4-flash
MODEL_API_KEY=<仅配置在云端>
MODEL_THINKING_ENABLED=false
```

使用策略：

- 日常陪伴对话默认使用非思考模式，以缩短首字等待时间并避免过度推理。
- 单次回复控制在约 80～220 个中文字符；必要时允许更长，但不输出长篇说教。
- 每次只发送 System Prompt、最多 5 条相关长期记忆、最近约 10～16 条消息；不因为模型支持长上下文就发送全部历史。
- 记忆提取复用同一模型，通过 JSON 输出生成结构化结果，不为 MVP 增加第二个文本模型。
- 模型调用封装为 `TextModelProvider`，业务层不出现 DeepSeek 专用字段，后续可换豆包、千问、Kimi 或其他 OpenAI 兼容服务。

选择理由：

- DeepSeek 官方文档当前给出的模型 ID 就是 `deepseek-v4-flash`，OpenAI 格式 Base URL 为 `https://api.deepseek.com`。
- 官方说明该模型支持 OpenAI Chat Completions、Responses API、JSON Output，并支持非思考/思考模式。
- 对这个 MVP，响应速度、成本和稳定接入比 1M 上下文更重要；长期记忆应由应用层控制，而不是依赖无限堆历史。

官方资料：

- [DeepSeek 首次 API 调用](https://api-docs.deepseek.com/)
- [DeepSeek 模型与价格](https://api-docs.deepseek.com/quick_start/pricing/)
- [DeepSeek V4 更新记录](https://api-docs.deepseek.com/updates/)

### 2.2 备选方案

1. DeepSeek V4 Pro：仅在后续离线评测证明 Flash 在陪伴语气、安全判断或记忆提取上达不到要求时切换。体验版不先承担更高延迟和费用。
2. 通义千问文本模型：若未来希望文本与语音统一供应商，可通过同一 Provider 接口接入；MVP 不需要为了供应商统一而放弃已经确定的 DeepSeek。
3. 双模型路由：暂不采用。按任务拆分模型会增加调试维度、账单和故障面。

## 3. 语音识别决策

### 3.1 推荐：Qwen-Audio 3.0 ASR Flash

模型配置：

```text
ASR_PROVIDER=qwen
ASR_BASE_URL=<阿里云百炼北京地域工作空间 API 地址>
ASR_MODEL=qwen-audio-3.0-asr-flash
ASR_API_KEY=<仅配置在云端>
ASR_MAX_DURATION_SECONDS=60
```

推荐理由：

- 本项目是“按住说话，松开后转写”，属于短音频非实时识别；同步 HTTP 比 WebSocket 流式链路简单。
- 官方文档列明该模型支持 URL/Base64 输入、最长 5 分钟，覆盖 MP3、AAC、M4A、WAV 等常见格式。
- 支持多种中文方言和地方口音，也支持热词与 Prompt 上下文；这对乡村儿童口音、学校名、人名的识别更有帮助。
- 中国北京地域有明确的托管 API 和按秒计费，体验版无需维护 GPU 服务。

官方资料：

- [阿里云百炼语音识别模型选型](https://help.aliyun.com/zh/model-studio/asr-model)
- [阿里云百炼模型价格](https://help.aliyun.com/en/model-studio/model-pricing)

### 3.2 为什么 MVP 不首选 MiMo-V2.5-ASR

MiMo-V2.5-ASR 的模型能力很有吸引力：官方仓库强调普通话、英语、多种方言、噪声、远场和多说话人场景。但当前公开落地路径主要是下载模型并使用 Python、PyTorch 和加速硬件运行。它与 CloudBase Node.js 云函数不是同一个部署形态；若自部署，需要额外的 GPU 服务、扩缩容、鉴权、监控和运维。

因此：

- MiMo 作为后续离线效果评测候选，不作为 MVP 的默认服务。
- 只有未来明确决定更换供应商时，才单独评估 MiMo 托管 ASR API；该评估不属于本次 MVP。
- Provider 抽象会保留 `transcribe(fileUrl, options)` 接口，因此以后更换不会影响聊天页面。

官方资料：[Xiaomi MiMo-V2.5-ASR 官方仓库](https://github.com/XiaomiMiMo/MiMo-V2.5-ASR)

## 4. 同一个输入窗口的交互规划

聊天底部始终只有一个输入组件，包含：

- 左侧“键盘/语音”切换按钮；
- 中间区域在文字模式下显示多行文本框，在语音模式下显示“按住说话”；
- 右侧发送按钮，仅在存在非空文本且未发送时可用。

语音流程：

1. 用户切换到语音模式。
2. 按住按钮后开始录音；上滑取消，松开结束。
3. 录音不足 0.8 秒时本地提示“说话时间有点短，再试一次”。
4. 录音使用单声道、16 kHz、MP3，最长 60 秒。
5. 前端上传到 CloudBase 临时目录，然后调用 `transcribeAudio` 云函数。
6. 云函数从微信上下文取得 OpenID，校验文件路径归属，生成短期访问 URL 并调用 Qwen ASR。
7. 转写成功后，把文本回填到同一个输入框，不自动发送。
8. 用户可修改识别结果，再点击发送；发送后走普通文字对话流程，消息 `type` 记为 `voice_text`。
9. 无论识别成功或失败，服务端都尝试删除临时音频；另设定时清理作为兜底。

选择“回填后确认”而非“识别后自动发送”，是为了避免口音或噪声误识别直接进入长期聊天记录和记忆系统。

## 5. 总体架构

```text
微信小程序
  ├─ onboarding/profile/history/memories 页面
  └─ chat 页面：统一文字/语音输入组件
          │
          ▼
CloudBase 普通云函数（服务端从上下文获取 OpenID）
  ├─ profileService       用户资料
  ├─ chatService          消息、上下文、安全、文本模型
  ├─ transcribeAudio      临时音频、ASR、删除
  └─ memoryService        提取、检索、删除长期记忆
          │
          ├─ CloudBase 文档数据库
          ├─ CloudBase 临时云存储
          ├─ DeepSeek V4 Flash
          ├─ Qwen-Audio 3.0 ASR Flash
          └─ 内置服务端风险规则与分级提示词
```

边界原则：

- 页面只负责采集输入、展示状态和调用云函数。
- 身份、数据权限、第三方 API、提示词、安全策略全部在云端。
- 模型 Provider 只负责协议转换，不负责业务数据库操作。
- `chatService` 是唯一创建聊天消息的入口，避免客户端伪造 assistant 消息。

## 6. 建议目录结构

```text
miniprogram/
  app.js
  app.json
  app.wxss
  components/chat-composer/
  pages/onboarding/
  pages/chat/
  pages/history/
  pages/profile/
  pages/memories/
  services/cloud.js
  utils/request-state.js

cloudfunctions/
  profileService/
  chatService/
    providers/text/openai-compatible.js
    prompts/xiaoxing-system.js
    safety/policy.js
    context/build-context.js
  transcribeAudio/
    providers/asr/qwen.js
  memoryService/
    prompts/memory-extraction.js
    memory/deduplicate.js
  shared/
    identity.js
    errors.js
    validation.js

tests/
  cloudfunctions/
  fixtures/

docs/
  database-schema.md
  safety-policy.md
  deployment.md
```

实现时如果微信开发者工具对云函数共享目录支持不稳定，则把 `shared` 作为小型本地包复制进各函数部署包；不使用运行时跨函数相对路径。

## 7. 云端接口边界

### `profileService`

- `getProfile()`：仅根据服务端 OpenID 查询。
- `saveProfile({ nickname, school, grade, className })`：忽略任何客户端 `userId`。

### `chatService`

- `sendMessage({ conversationId?, content, type, clientMessageId })`
- 校验内容、幂等键与会话归属。
- 保存用户消息后构建上下文，执行安全检查并调用文本模型。
- 保存 assistant 消息，返回两条消息和会话 ID。

### `transcribeAudio`

- `transcribe({ fileId, clientRequestId })`
- 校验文件位于当前用户的临时前缀、时长和大小。
- 返回 `{ text, durationMs }`，不直接创建聊天消息。

### `memoryService`

- `listMemories()`：最多分页返回当前用户有效记忆。
- `deleteMemory({ memoryId })`：服务端校验所有权后软删除。
- 定时任务处理 `conversation.memoryPending=true` 的会话。

## 8. 数据结构

所有集合均由云函数写入，客户端默认无直接读写权限。

### `users`

```text
_id, openid, nickname, school, grade, className,
consentVersion, consentAt, createdAt, updatedAt
```

建议将学校和班级改为选填；它们对核心陪伴功能不是必要字段。若项目研究目标确实要求采集，应在隐私说明中单独解释用途与保存期限。

### `conversations`

```text
_id, openid, title, status,
lastMessageAt, lastMessagePreview,
messageCount, memoryLastProcessedSeq, memoryPending,
createdAt, updatedAt
```

索引：`openid + lastMessageAt(desc)`。

### `messages`

```text
_id, openid, conversationId, seq,
role, content, type, clientMessageId,
safetyLevel, modelName, createdAt
```

索引：

- 唯一：`openid + clientMessageId`，防止连续点击造成重复消息；
- 查询：`openid + conversationId + seq(desc)`。

### `memories`

```text
_id, openid, type, content, keywords,
importance, sourceConversationId,
status, createdAt, updatedAt, deletedAt
```

索引：`openid + status + importance(desc) + updatedAt(desc)`。

MVP 不存向量。检索顺序为类型/关键词匹配、重要度、最近更新时间，最多返回 5 条。

## 9. 长期记忆策略

- 每累计 10 条新消息，将 `conversation.memoryPending` 设为 `true`。
- `memoryService` 定时处理待提取会话，避免阻塞聊天回复。
- 模型必须返回 JSON 数组；服务端使用白名单 schema 验证 `type/content/importance/keywords`。
- 去重以“同用户 + 同类型 + 规范化文本 + 关键词重合”为基础；相近内容更新旧记录，不新增重复记录。
- 用户在“小星记得的我”中删除后立即停止检索，并保留最少的删除审计字段，避免下一轮再次从旧消息自动恢复。

不进入长期记忆的内容：

- 身份证、手机号、精确地址、账号密码；
- 医疗诊断、自伤细节、受虐细节等高度敏感内容；
- 一次性琐事和未经确认的模型推断；
- 模型自行猜测出的性格、疾病、家庭关系。

## 10. 未成年人安全与合规底线

这不是心理治疗产品。System Prompt 只能塑造语气，不能代替产品安全层。

必须包含：

1. 首次交互明确显示“小星是 AI 成长陪伴伙伴，不是真人或专业心理咨询师”。
2. AI 消息区域提供持续可见的“AI 生成”标识。
3. 对用户输入和模型输出都做服务端内容安全检查。
4. 对自伤、他伤、性侵、虐待、失踪、即时危险设置高召回规则；命中明确危险时使用审核过的固定安全回复，不让模型自由发挥。
5. 不自动联系监护人、学校或警方；体验版没有可靠的身份、地理位置和人工值守体系，不应制造虚假救援能力。
6. 不鼓励排他依赖，不使用“只有我懂你”“不要离开我”等表达。
7. 设计“删除记忆”和“删除聊天/账号数据”路径；正式公开体验前补齐隐私规则、监护人同意与投诉反馈入口。
8. 日志不得记录完整聊天正文、音频 URL、API Key 或 OpenID 明文；日志只保留请求 ID、耗时、状态码、模型名和安全类别。

合规依据：

- 《个人信息保护法》将不满 14 周岁未成年人的个人信息列为敏感个人信息，并要求取得监护人同意：[中国网信网原文](https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm)
- 《未成年人网络保护条例》要求遵守必要个人信息范围，并提供查阅、更正、删除等能力：[教育部原文](https://www.moe.gov.cn/jyb_xxgk/moe_1777/moe_1778/202310/t20231025_1087333.html)
- AI 生成合成内容标识要求已于 2025-09-01 施行：[中国网信网原文](https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm)

本节是技术规划，不替代正式法律意见。公开发布前需要由熟悉未成年人和生成式 AI 的合规人员复核。

## 11. 错误、超时与状态设计

| 场景 | 服务端策略 | 用户提示 |
| --- | --- | --- |
| 空消息 | 拒绝，不创建记录 | “先说点什么吧。” |
| 重复点击 | `clientMessageId` 幂等 | 保持原 loading，不重复显示 |
| 文本模型超时 | 12～15 秒超时；仅对安全的网络错误重试一次 | “网络好像有点慢，稍后再试一次。” |
| ASR 失败 | 不创建消息，删除临时文件 | “小星刚刚没听清，再说一次试试。” |
| 录音过短 | 前端直接拦截 | “说话时间有点短，再试一次。” |
| 拒绝麦克风权限 | 保持文字输入可用，引导系统设置 | “可以继续打字，或到设置里开启麦克风。” |
| 模型返回非法 JSON | 安全降级，不保存未知结构 | “小星刚刚走神了，再试一次。” |
| CloudBase 失败 | 前端保留未发送文本并允许重试 | “消息还没发出去，点一下再试。” |

聊天输入、发送、录音、上传、转写、模型回复使用独立状态，避免一个失败把整个页面锁死。

## 12. 安全配置与密钥

云函数环境变量至少包括：

```text
MODEL_BASE_URL
MODEL_NAME
MODEL_API_KEY
ASR_BASE_URL
ASR_MODEL
ASR_API_KEY
ALERT_TEMPLATE_ID
```

- 仓库只提供 `.env.example`，不提交真实值。
- 生产密钥优先使用 CloudBase/腾讯云密钥管理能力；环境变量是体验版最低要求。
- 开发、测试、体验环境分开，数据库和云存储不共用。
- 第三方 API 返回体在日志中做截断和脱敏。

CloudBase 当前推荐 Node.js 20.19 运行时，并支持环境变量配置：[CloudBase 云函数配置文档](https://docs.cloudbase.net/cli-v1/functions/configs)。

## 13. 成本与性能基线

已知官方单价会变化，部署前需要再次核对。规划阶段采用以下公式：

- 文本：`输入 token × DeepSeek 输入单价 + 输出 token × DeepSeek 输出单价`。
- 语音：`音频秒数 × Qwen ASR 每秒单价`。
- 当前阿里云北京地域公开价为 0.00022 元/秒；15 秒录音约 0.0033 元。

建议性能目标：

- 文字发送到回复：P50 ≤ 4 秒，P95 ≤ 10 秒；
- 15 秒语音转写：P50 ≤ 3 秒，P95 ≤ 8 秒；
- 消息保存成功率 ≥ 99%；
- ASR 空结果率在内测样本上 < 3%；
- 任意失败都不丢失输入框中的原始文字。

## 14. 分阶段实施顺序

1. 工程骨架、四个主页面和统一输入组件；此时不接模型。
2. OpenID 身份、资料与数据权限；验证用户 A 无法读取用户 B 数据。
3. 纯文本对话、DeepSeek Provider、System Prompt、消息保存。
4. 历史聊天恢复、幂等发送和错误状态。
5. 录音、临时存储、Qwen ASR、转写回填、音频清理。
6. 长期记忆提取、检索、去重和删除。
7. 内容安全、危机响应、AI 标识、隐私与监护人同意流程。
8. UI 细节、键盘/Safe Area、弱网和安卓兼容。
9. 自动化测试和真机验收。
10. 中文 README、CloudBase 配置与体验版上传说明。

每阶段必须可以独立验收，不并行铺开全部模块。

## 15. 最终技术决策摘要

- 文本：采用 **DeepSeek V4 Flash**，默认非思考模式，通过 OpenAI-Compatible Provider 接入。
- 语音：采用 **Qwen-Audio 3.0 ASR Flash**，录完后通过 HTTP 转写；MiMo 暂不进入 MVP 生产链路。
- 输入：同一个底部输入组件内切换打字与“按住说话”；识别文字先回填、可修改、再发送。
- 后端：CloudBase Node.js 20.19 普通云函数；所有身份和第三方 API 均在服务端处理。
- 数据：CloudBase 文档数据库 + 临时云存储；不使用向量数据库。
- 安全：未成年人数据最小化、AI 标识、输入输出审核、危机规则、可删除记忆是上线前置条件。
