# Companion Platform Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将现有体验版扩展为可扫码体验的 AI 陪伴小程序，补齐新版 Qwen ASR、教师邀请码、三级年龄主题、隐私保护预警看板和管理员辅助需求汇总。

**Architecture:** 保持原生微信小程序与 CloudBase 云函数边界；新增能力以纯 JavaScript service/helper 承载并通过依赖注入测试。所有角色鉴权、邀请码消费、主题派生、预警摘要和聚合都在服务端完成。

**Tech Stack:** WXML、WXSS、JavaScript、CloudBase、Node.js、`node:test`、DeepSeek OpenAI-Compatible API、Qwen3-ASR OpenAI-Compatible API。

**Spec:** `docs/superpowers/specs/2026-08-29-companion-platform-expansion-design.md`

## Global Constraints

- 不提交或上传代码仓库；仅在本地修改并按需部署云函数。
- API Key 只存在于云函数环境变量，测试和日志不得读取或输出密钥值。
- 教师和管理员永远不能读取学生聊天正文。
- 每项生产行为先写失败测试并确认 RED，再写最小实现。
- 微信订阅模板 ID 缺失时保持站内红色预警可用，并明确提示平台配置缺失。

---

### Task 1: Qwen3 ASR 协议与配置诊断

**Files:**
- Modify: `cloudfunctions/transcribeAudio/providers/asr/qwen.js`
- Modify: `cloudfunctions/transcribeAudio/index.js`
- Test: `tests/asr/qwen-provider.test.js`

**Interfaces:**
- Consumes: `createQwenAsrProvider({ endpoint, apiKey, modelName, fetchImpl, timeoutMs })`。
- Produces: `transcribe(audioUrl, { format, vocabulary }) -> { text, durationSeconds, requestId }`。

- [ ] 写失败测试，断言请求使用顶层 `messages`/`asr_options`，并读取 `choices[0].message.content`。
- [ ] 运行 `node --test tests/asr/qwen-provider.test.js`，确认旧协议导致断言失败。
- [ ] 修改 Provider 只发送 Qwen3 OpenAI 兼容负载，并兼容 usage/request_id。
- [ ] 运行 ASR 定向测试与全量测试。

### Task 2: 角色、一次性教师邀请码与路由

**Files:**
- Modify: `cloudfunctions/authService/service.js`
- Modify: `cloudfunctions/authService/repository.js`
- Modify: `cloudfunctions/authService/index.js`
- Modify: `cloudfunctions/authService/database-bootstrap.js`
- Modify: `miniprogram/pages/login/login.{js,wxml,wxss}`
- Modify: `miniprogram/utils/account-route.js`
- Test: `tests/auth/auth-service.test.js`
- Test: `tests/miniprogram/account-route.test.js`

**Interfaces:**
- Consumes: `registerTeacher(openid, { username, password, displayName, inviteCode })`。
- Produces: 角色为 `teacher` 的会话；邀请码只能消费一次；`project_admin` 路由至管理员页。

- [ ] 写失败测试覆盖有效邀请码、过期邀请码、已使用邀请码和学生伪装教师。
- [ ] 运行定向测试确认 RED。
- [ ] 实现邀请码哈希查找、消费和教师账号创建；数据库新增 `teacherInvites`。
- [ ] 写路由失败测试并实现管理员路由。
- [ ] 修改统一注册界面，教师选项出现邀请码字段。
- [ ] 运行 auth、route 和项目校验测试。

### Task 3: 年级校验与三级主题

**Files:**
- Create: `miniprogram/utils/age-theme.js`
- Modify: `cloudfunctions/profileService/lib/validation.js`
- Modify: `miniprogram/pages/onboarding/onboarding.{js,wxml,wxss}`
- Modify: `miniprogram/pages/chat/chat.{js,wxml,wxss}`
- Modify: `miniprogram/app.wxss`
- Test: `tests/miniprogram/age-theme.test.js`
- Test: `tests/profile/profile-service.test.js`

**Interfaces:**
- Consumes: `grade`。
- Produces: `getAgeTheme(grade) -> junior_playful|primary_warm|middle_calm`。

- [ ] 写失败测试覆盖八个允许年级、非法年级和三级映射。
- [ ] 运行定向测试确认 RED。
- [ ] 实现共享映射和服务端白名单校验。
- [ ] 扩展 onboarding 年级选择器并把主题写入页面 data。
- [ ] 为聊天和资料页增加主题 class、卡通装饰和低成本动画。
- [ ] 运行主题、资料和项目校验测试。

### Task 4: 隐私保护的分级预警与教师看板

**Files:**
- Modify: `cloudfunctions/chatService/service.js`
- Modify: `cloudfunctions/chatService/alerts/notifier.js`
- Modify: `cloudfunctions/teacherService/service.js`
- Modify: `cloudfunctions/teacherService/repository.js`
- Modify: `miniprogram/pages/teacher-dashboard/teacher-dashboard.{js,wxml,wxss}`
- Test: `tests/chat/chat-service.test.js`
- Test: `tests/teacher/teacher-service.test.js`
- Test: `tests/alerts/alert-notifier.test.js`

**Interfaces:**
- Consumes: `normal|attention|high|immediate` 风险结果。
- Produces: 去原文的预警 `{ level, type, summary, confidence, studentId, createdAt }` 和按等级统计的教师看板。

- [ ] 写失败测试证明 attention/high/immediate 都落库、只有 immediate 发送订阅通知，返回数据没有聊天正文。
- [ ] 运行定向测试确认 RED。
- [ ] 实现最小必要风险摘要与分级落库。
- [ ] 为教师看板增加红橙黄统计、排序、筛选和处理状态。
- [ ] 运行 chat、teacher、alert 测试。

### Task 5: 项目管理员与辅助需求汇总

**Files:**
- Create: `cloudfunctions/needService/{index.js,service.js,repository.js,package.json}`
- Create: `cloudfunctions/adminService/{index.js,service.js,repository.js,package.json}`
- Create: `miniprogram/pages/needs/needs.{js,json,wxml,wxss}`
- Create: `miniprogram/pages/admin-dashboard/admin-dashboard.{js,json,wxml,wxss}`
- Modify: `cloudfunctions/authService/database-bootstrap.js`
- Modify: `miniprogram/pages/profile/profile.{js,wxml,wxss}`
- Modify: `miniprogram/app.json`
- Test: `tests/needs/need-service.test.js`
- Test: `tests/admin/admin-service.test.js`

**Interfaces:**
- Produces: `submitNeed(studentSession, input)`、`getOverview(adminSession)`、`createTeacherInvite(adminSession, input)`。

- [ ] 写失败测试覆盖学生提交、教师拒绝、管理员去标识汇总和一次性邀请码创建。
- [ ] 运行定向测试确认 RED。
- [ ] 实现两个小型 service/repository 和 `studentNeeds` 集合。
- [ ] 添加低曝光学生表单和管理员看板，不加入主 tabBar。
- [ ] 运行 needs、admin 和项目校验测试。

### Task 6: 全量验证、部署与真机验收

**Files:**
- Modify: `scripts/validate-project.js`
- Modify: `docs/database-schema.md`
- Modify: `docs/deployment-status.md`
- Modify: `README.md`

**Interfaces:**
- Produces: 可复现的自动化验收结果、云函数部署状态和剩余微信平台配置清单。

- [ ] 运行 `npm test`，修复至零失败。
- [ ] 运行 `npm run validate`，确认页面、云函数和配置完整。
- [ ] 扫描仓库，确认没有真实 API Key。
- [ ] 用微信开发者工具编译并检查控制台错误。
- [ ] 部署所有变更云函数，逐一核对云端状态。
- [ ] 用测试账号验收学生登录、聊天、语音回填、教师看板和权限拒绝。
- [ ] 创建预览码并完成真机扫码、弱网与超时提示检查。
- [ ] 更新部署状态，明确订阅模板或管理员种子账号等无法自动完成的平台项。

