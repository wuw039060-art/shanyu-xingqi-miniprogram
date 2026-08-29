# 当前部署状态（2026-08-28）

## 已完成

- 微信 AppID：`wx55b23070420d5b45`
- 云环境：`cloud1-d1g96gsix0a004423`
- 小程序已显式绑定上述云环境
- 7 个云函数已收到成功部署回执：
  - `authService`
  - `profileService`
  - `teacherService`
  - `chatService`
  - `memoryService`
  - `transcribeAudio`
  - `alertService`
- `authService` 首次调用会自动、幂等创建 8 个数据库集合
- 开发者工具重新编译后，登录页 `getSession` 云调用已成功完成，不再显示权限或超时错误
- 本地测试：73 项通过
- 项目结构校验：8 个页面、7 个云函数，通过

## 上传体验版前仍需人工完成

这些步骤涉及密钥、微信账号授权或安全责任，不能由代码代替用户确认：

1. 在 `chatService` 环境变量中输入 `MODEL_API_KEY`。
2. 在 `transcribeAudio` 环境变量中输入 `ASR_API_KEY` 和含 Workspace ID 的 `ASR_BASE_URL`。
3. 云控制台网络恢复后，逐个确认 8 个集合的数据权限为“所有用户不可读写”。
4. 如需手机红色预警通知，选择微信订阅消息模板并配置模板 ID/字段名。
5. 创建至少一个教师测试账号，并完成学生注册、师生关联和预警闭环测试。
6. 最后由项目管理员在微信开发者工具点击“上传”。

## 已知开发工具网络问题

开发者工具访问云控制台时曾出现：

- `tcb/ListTables`
- `Client network socket disconnected before secure TLS connection was established`
- `ECONNRESET`
- 代理隧道 `503`

云函数 CLI 在“直连”模式下完成了部署，但数据库控制台仍有偶发 TLS 断线。这是开发者工具/本机代理链路问题，不是小程序业务代码错误。
