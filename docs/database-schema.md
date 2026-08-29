# 山隅星栖数据库结构

体验版使用 CloudBase 云数据库。`authService` 在首次调用时自动、幂等地创建所有集合；小程序只通过云函数访问数据库，不从前端直接读写集合。上线前仍需在控制台逐个确认数据权限为“所有用户不可读写”，不能假设 API 创建集合时的默认权限满足敏感数据要求。

| 集合 | 用途 | 主要字段 |
| --- | --- | --- |
| `accounts` | 学生/教师/项目管理员账号和微信身份绑定 | `username`, `usernameNormalized`, `passwordHash`, `passwordSalt`, `role`, `status`, `openid` |
| `users` | 学生资料与年龄主题 | `userId`, `nickname`, `school`, `grade`, `className`, `ageTheme` |
| `teacherStudents` | 教师与名下学生关系 | `teacherId`, `studentId`, `active` |
| `conversations` | 学生对话 | `userId`, `title`, `status`, `messageCount`, `memoryLastProcessedSeq` |
| `messages` | 对话消息 | `userId`, `conversationId`, `seq`, `role`, `content`, `type`, `safetyLevel` |
| `memories` | 学生可查看/删除的长期记忆 | `userId`, `type`, `content`, `keywords`, `importance`, `status` |
| `alerts` | 黄/橙/红关爱信号与处理状态，不保存学生原话摘录 | `studentId`, `studentNickname`, `level`, `riskType`, `source`, `summary`, `status`, `deliveries` |
| `alertRecipients` | 已接受微信订阅通知的教师 | `accountId`, `openid`, `role`, `active`, `subscribedAt` |
| `teacherInvites` | 一次性教师邀请码，只保存哈希 | `codeHash`, `status`, `createdBy`, `expiresAt`, `usedBy`, `usedAt` |
| `studentNeeds` | 学生物资与支教需求，仅向管理员输出匿名汇总 | `studentId`, `kind`, `category`, `detail`, `priority`, `status` |
| `engagementMetrics` | 学生每日陪伴功能活跃时长汇总，不保存聊天内容 | `studentId`, `dateKey`, `activeMinutes`, `messageCount`, `thresholdReached`, `consecutiveDays` |
| `careActions` | 教师关爱行动时间线 | `alertId`, `studentId`, `teacherId`, `type`, `note`, `createdAt` |
| `familyLetters` | 学生确认后才能分享的星桥成长信，只保存分享令牌哈希 | `studentId`, `content`, `status`, `shareTokenHash`, `confirmedAt`, `expiresAt`, `openedAt`, `revokedAt` |

## 建议索引

1. `accounts`: `usernameNormalized` 唯一索引；`openid` 普通索引。
2. `users`: `userId` 唯一索引。
3. `teacherStudents`: `teacherId + studentId` 唯一复合索引；`studentId + active` 普通复合索引。
4. `conversations`: `userId + lastMessageAt(desc)` 复合索引。
5. `messages`: `userId + clientMessageId` 唯一复合索引；`userId + conversationId + seq(desc)` 复合索引。
6. `memories`: `userId + status + importance(desc) + updatedAt(desc)` 复合索引。
7. `alerts`: `studentId + createdAt(desc)` 复合索引。
8. `alertRecipients`: `accountId` 唯一索引。
9. `teacherInvites`: `codeHash` 唯一索引；`status + expiresAt` 复合索引。
10. `studentNeeds`: `studentId + createdAt(desc)` 和 `status + kind` 复合索引。
11. `engagementMetrics`: `studentId + dateKey` 唯一复合索引。
12. `careActions`: `alertId + createdAt(asc)` 复合索引。
13. `familyLetters`: `studentId + updatedAt(desc)` 以及 `shareTokenHash + status` 复合索引。

CloudBase 在首次执行某些复合查询时可能会提示创建索引，按提示创建与上表一致的索引即可。
