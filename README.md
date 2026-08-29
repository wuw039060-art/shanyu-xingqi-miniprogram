# 山隅星栖

> 县域乡村留守儿童综合成长 AI 陪伴智能体  
> 有人听见，有人记得，有人牵挂，有人接住。

[查看项目介绍页](https://wuw039060-art.github.io/shanyu-xingqi-miniprogram/) · [查看部署说明](#本地开发与部署)

![山隅星栖项目海报](docs/assets/shanyu-xingqi-poster.png)

## 项目想解决什么

山隅星栖面向贵州县域乡村 9 至 16 岁留守儿童，重点关注双亲外出、隔代照护和现实陪伴不足的孩子。产品从日常聊天开始，让孩子不需要先学会描述复杂情绪，也能得到一个稳定、温和的表达入口。

AI 负责倾听、整理成长信息和识别需要现实支持的信号。教师、家人和学校的关爱人员负责理解、判断和行动。产品不把 AI 设计成父母、教师或心理咨询师的替代品，也不把孩子的全部聊天交给成年人查看。

## 服务逻辑

1. **孩子自然表达。** 学生可以打字，也可以像使用微信一样长按说话。界面会根据小学低年级、小学高年级和初中三个阶段调整视觉与表达方式。
2. **小星持续陪伴。** 系统从对话中筛选稳定、适合长期保留的成长记忆，在不同会话之间共用，逐步形成兴趣、努力、开心和困扰组成的成长星图。
3. **系统识别关爱信号。** 明确的当前危险表达、上下文变化和持续过度使用等信号会进入黄、橙、红三级预警流程。
4. **教师只收到必要摘要。** 摘要会说明风险性质、紧迫程度、是否独处、是否出现危险环境或工具，以及是否已经联系帮助。教师看不到学生聊天原文和精确地址。
5. **现实中的人完成跟进。** 教师通过关爱工作台依次完成“跟进中、观察中、已完成”。每个阶段都必须添加关爱记录，不能跳过。

同一次危机会更新同一条预警。只有风险出现实质升级时，系统才再次推送，避免重复卡片和重复通知干扰判断。

## 谁使用这个产品

| 角色 | 可以做什么 | 明确不能做什么 |
| --- | --- | --- |
| 学生 | 与小星聊天、管理成长记忆、写成长家书、主动求助、提交小小心愿 | 不能自行注册为教师或查看其他账户 |
| 教师 / 班主任 | 管理自己负责的学生、查看必要预警摘要、记录关爱行动、接收红色预警通知 | 不能进入 AI 聊天，不能读取聊天原文，不能查看项目汇总 |
| 项目管理员 | 生成一次性教师邀请码、查看去标识化的物资与支教需求汇总 | 不能借汇总接口读取学生聊天内容 |
| 家人 | 阅读孩子确认分享的成长家书 | 不能绕过孩子确认直接读取成长记录 |
| 公益与支教组织 | 根据项目方提供的匿名统计安排物资与课程资源 | 不能取得学生身份和私人对话 |

## 核心产品功能

### 小星 AI 陪伴

- 支持文字输入和长按语音输入。
- 发出消息后立即显示学生文字，等待 AI 时展示轻量动画。
- 支持新建会话与历史会话，长期成长记忆在同一账户下共用。
- 内置儿童友好的陪伴提示词、风险识别提示词和长期记忆提取提示词。
- 高确定性的当前危险表达会先进入固定安全流程，不等待模型自由发挥。

### 成长星图与星桥成长信

- 把“我喜欢的事”“最近做得不错”“我在努力”“最近让我开心”“最近有一点困扰”整理成成长星图。
- 孩子可以查看并删除自己的长期记忆。
- AI 可以帮助起草成长家书，孩子编辑并确认后才会分享给家人，也可以随时撤回。

### 心理预警与教师关爱工作台

- 黄色关注用于近期情绪与适应信号。
- 橙色预警用于需要教师主动了解和持续观察的情况，也包含长时间使用陪伴功能的信号。
- 红色预警用于需要立即确认安全状态的情况，并尝试发送微信订阅通知。
- 同一账户连续三天因长时间使用触发橙色预警时，第三天自动升级为红色预警。
- 教师看到的是最小必要的 AI 摘要。摘要区分当前自伤意念、计划、危险环境、危险工具、成人陪伴和求助状态，不展示对话原文。
- 关爱流程按阶段记录，上一阶段没有完成记录时不能进入下一阶段。

### 辅助功能

“助学物资”和“支教需求”是次级模块，不占用学生端主导航。学生可以提交真实需要，项目管理员看到的是类别、关键词与数量等匿名汇总，从而减少不匹配的物资捐赠，也帮助支教组织安排更合适的课程与教师资源。

## 隐私、安全与产品边界

- 教师只查询自己已经关联的学生。
- 教师不能查看学生聊天原文；红色预警也只提供支持行动所需的结构化摘要。
- 账号密码使用随机盐和 scrypt 哈希保存，数据库不保存明文密码。
- 教师注册必须使用项目管理员生成的一次性邀请码。
- 模型 API Key 只保存在云函数环境变量中，不进入小程序前端和仓库。
- 预警是人工值守的辅助信号，可能误报或漏报，不能替代专业评估、学校安全机制或紧急服务。
- 正式处理未成年人数据前，项目需要落实监护人告知同意、数据保留和删除机制、值守责任与突发事件处置制度。

## 当前技术方案

| 层级 | 实现 |
| --- | --- |
| 客户端 | 原生微信小程序，三级年龄主题，文字与录音交互 |
| 云端 | 腾讯云 CloudBase 云函数、云数据库与临时云存储 |
| 文本模型 | 服务端 OpenAI-Compatible Provider，当前按 DeepSeek 模型配置 |
| 语音识别 | Qwen ASR，音频完成转写后尝试删除临时文件 |
| 身份 | 微信 OpenID 与项目账号绑定，服务端执行角色鉴权 |
| 质量保障 | Node.js 内置测试、项目结构校验、微信开发者工具编译与真机验证 |

## 本地开发与部署

这是一个可直接导入微信开发者工具的原生小程序与 CloudBase 项目。

> 红色预警是人工值守的辅助信号，不是 110/120 等紧急服务的替代品。体验版上线前必须确定真实的教师值守人和处理流程。

### 一、你需要准备什么

1. 一个可使用云开发的微信小程序 AppID。
2. 微信开发者工具。
3. 一个 CloudBase 云开发环境。
4. DeepSeek/OpenAI-Compatible 文本模型的 Base URL、模型名和 API Key。
5. Qwen Audio ASR 的 Workspace 调用地址和 API Key。
6. 如果需要手机推送，还需要在微信小程序后台选择一个订阅消息模板。

API Key 不需要提供给代码作者，也不要写进 `miniprogram` 目录。它们只填在对应云函数的“环境变量”中。

### 二、导入微信开发者工具

1. 打开微信开发者工具，选“导入项目”。
2. 项目目录选择本文件夹：`乡村留守儿童AI陪伴`。
3. 当前项目已经配置 AppID `wx55b23070420d5b45`；只有复制为另一个小程序时才需要更换。
4. 确认小程序目录是 `miniprogram/`，云函数目录是 `cloudfunctions/`。

### 三、创建并配置 CloudBase

1. 在微信开发者工具顶部打开“云开发”。
2. 当前项目已经绑定云环境 `cloud1-d1g96gsix0a004423`。
3. 只有新建或迁移云环境时，才需要同步修改 [`miniprogram/config/env.js`](miniprogram/config/env.js) 的 `cloudEnvId`。

### 创建数据库集合

`authService` 会在第一次启动登录页时自动、幂等地创建以下集合：

```text
accounts
users
teacherStudents
conversations
messages
memories
alerts
alertRecipients
teacherInvites
studentNeeds
engagementMetrics
careActions
familyLetters
```

集合由云函数创建，小程序业务代码只通过云函数访问。控制台网络恢复后，仍需在每个集合的“数据权限”中确认选择“所有用户不可读写”；这是涉及未成年人数据时必须完成的上线检查。字段和索引见 [`docs/database-schema.md`](docs/database-schema.md)。体验版初期遇到控制台“缺少索引”提示时，再按提示补充对应复合索引。

如果云开发控制台出现 `tcb/ListTables`、`TLS connection`、`ECONNRESET` 或 `503`，这是开发者工具代理链路异常，不代表集合或小程序代码损坏。可在“设置 → 代理设置”中切换“直连/系统代理”后重开控制台；登录页本身不依赖手工打开数据库页面即可完成初始化。

### 部署云函数

在微信开发者工具左侧找到 `cloudfunctions`，对下列每个目录右键，选择“上传并部署：云端安装依赖”：

```text
authService
profileService
chatService
transcribeAudio
memoryService
teacherService
alertService
needService
adminService
familyLetterService
```

### 四、配置 DeepSeek 文本模型

在 CloudBase 控制台打开 `chatService` 云函数的环境变量，填入：

```text
MODEL_API_KEY=你的服务端 API Key
MODEL_BASE_URL=https://api.deepseek.com
MODEL_NAME=deepseek-v4-flash
MODEL_TIMEOUT_MS=15000
MODEL_THINKING_ENABLED=false
LONG_USE_THRESHOLD_MINUTES=120
LONG_USE_MINIMUM_MESSAGES=12
LONG_USE_MAX_GAP_MINUTES=5
```

`MODEL_NAME` 必须与你当时账号实际可调用的模型 ID 完全一致。如果供应商控制台里的 DeepSeek V4 Flash 模型 ID 不同，只改这个环境变量，不需要改代码。

小星人格、长期记忆提取和预警识别提示词已内置，位于：

- [`cloudfunctions/chatService/prompts/xiaoxing-system.js`](cloudfunctions/chatService/prompts/xiaoxing-system.js)
- [`cloudfunctions/chatService/memory/extractor.js`](cloudfunctions/chatService/memory/extractor.js)
- [`cloudfunctions/chatService/safety/classifier.js`](cloudfunctions/chatService/safety/classifier.js)

不需要在控制台再填提示词。系统每累计 8 条消息（约 4 轮对话）进行一次长期记忆整理。

### 五、配置 Qwen 语音识别

在 `transcribeAudio` 云函数的环境变量中填入：

```text
ASR_API_KEY=你的服务端 API Key
ASR_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions
ASR_MODEL=qwen3-asr-flash
ASR_TIMEOUT_MS=20000
```

小程序先把 MP3 录音上传到用户隔离的云存储临时路径，云函数识别完后会尝试删除原始录音。

### 六、教师邀请码与项目管理员

学生和教师共用统一注册页。教师注册必须填写项目管理员在看板生成的一次性邀请码，使用后立即失效。项目管理员不开放自助注册，首个账号使用本地脚本生成哈希记录：

在本项目目录打开终端，运行：

```bash
npm run account:create -- admin01 "项目管理员" project_admin
```

按提示输入至少 8 位密码。密码不会显示，脚本只输出带盐的 scrypt 哈希记录。把输出的 JSON 字段新建到 `accounts` 集合即可。不要在数据库中新建明文 `password` 字段。

把输出的 JSON 新建到 `accounts` 集合后，管理员登录即可生成教师邀请码。教师在看板输入学生的登录账号，即可将学生加入自己的名单。

### 七、配置红色预警手机通知

不配置订阅消息时，教师看板仍会保存和展示红色预警，只是不会收到手机推送。

1. 在微信小程序管理后台的订阅消息中选择一个一次性模板。
2. 模板建议包含“预警级别”“学生”“时间”“处理提示”四个字段。
3. 把模板 ID 填入 [`miniprogram/config/env.js`](miniprogram/config/env.js) 的 `alertTemplateId`。模板 ID 不是密钥，可放在前端。
4. 在 `chatService` 云函数设置：

```text
ALERT_TEMPLATE_ID=同一个模板 ID
ALERT_FIELD_LEVEL=thing1
ALERT_FIELD_STUDENT=thing2
ALERT_FIELD_TIME=time3
ALERT_FIELD_ACTION=thing4
MINIPROGRAM_STATE=trial
```

`thing1` 等名字必须与你选中的微信模板字段一致。

教师进入看板后点“接收预警通知”，在微信原生弹窗中点“允许”即可。这一步不需要再输入密码或设置码。一次性订阅消息发送后，教师可在看板重新点击允许下一次通知。

### 八、运行和测试

在项目根目录运行：

```bash
npm test
npm run validate
```

然后在微信开发者工具点“编译”。建议至少手工检查：

1. 创建学生账号，填写昵称和年级，进入聊天。
2. 发送普通文字，确认 AI 自然回复且历史页可恢复。
3. “按住说话”后松开，确认识别文字只填入输入框，由用户再点发送。
4. 连续聊约 4 轮，进入“成长 → 我的成长星图”，查看和删除记忆。
5. 在成长页生成星桥草稿，确认后检查家人免登录分享页，再停止分享。
6. 教师登录后添加该学生，确认教师看不到学生聊天页和原文，只看必要摘要和关爱行动时间线。
7. 在受控测试账号中触发一条测试红色预警，确认工作台出现记录、负责教师收到订阅通知、事项可从待跟进推进到已完成。请勿使用真实学生发送危险测试文本。

### 九、上传体验版

1. 确认微信开发者工具中使用真实 AppID，且所有云函数已重新部署。
2. 用“预览”在至少一部 iPhone 和一部 Android 真机完成上述基本流程。
3. 点开发者工具右上角“上传”，填写体验版本号和简短备注。
4. 进入微信小程序管理后台的版本管理，将刚上传的开发版选为体验版。
5. 在后台添加体验成员，让学生测试账号和教师测试账号分别扫码进入。

### 十、密钥和隐私检查

- `MODEL_API_KEY` 和 `ASR_API_KEY` 只在云函数环境变量中。
- `miniprogram/config/env.js` 只放云环境 ID 和订阅消息模板 ID，这两者都不是 API Key。
- 账号密码用随机盐 + scrypt 哈希保存，数据库不保存明文密码。
- 云函数从微信上下文取 OpenID，再解析为服务端账号 ID；前端不能自由传入 `userId` 读取他人数据。
- 教师看板只查该教师在 `teacherStudents` 中已关联的学生。
- 日志不输出 API Key 或密码。

### 十一、当前体验版边界

- 教师账号需由管理员通过本地脚本创建，暂无密码找回。
- 教师的通知偏好会随账号保留；微信一次性订阅额度被实际使用后，平台仍可能要求教师补充一次授权。
- 预警识别使用本地高确定性规则 + 文本模型分类。模型和规则都可能误报或漏报，不能代替教师值守和学校安全机制。
- 当前是体验版，正式处理未成年人数据前，需要补充监护人告知同意、保留周期、删除/导出机制和值守责任制度。

## 项目目录

```text
miniprogram/                 原生微信小程序
cloudfunctions/authService  账号登录与学生注册
cloudfunctions/chatService  AI 对话、预警识别、长期使用信号、记忆提取与红色通知
cloudfunctions/transcribeAudio  Qwen ASR
cloudfunctions/memoryService 长期记忆展示/删除
cloudfunctions/teacherService 关爱工作台、行动时间线与师生关联
cloudfunctions/alertService 教师订阅授权状态与学生主动求助
cloudfunctions/needService 学生物资/支教需求收集
cloudfunctions/adminService 管理员匿名汇总与教师邀请码
cloudfunctions/familyLetterService 星桥草稿、确认、分享与撤回
docs/                       数据库和设计说明
tests/                      本地单元测试
```

完整环境变量示例见 [`cloudfunctions/.env.example`](cloudfunctions/.env.example)。

## 项目介绍页

项目介绍页位于 [`docs/index.html`](docs/index.html)，由 GitHub Pages 工作流自动发布。页面使用最终展示海报作为主视觉，并提供可检索的产品介绍、服务闭环、角色权限、隐私边界与技术方案。
