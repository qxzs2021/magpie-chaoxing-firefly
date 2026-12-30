# Changelog

## 1.1.0 (2026-12-30)

新增图文识题（多模态图片输入）。

- 支持 OpenAI `image_url`（对象或字符串）、base64 data URL、纯 base64 以及 HTTP 图片链接输入，自动上传至超星云盘 `/stat2/bot/upload-img` 并以 `uploadType: 1` + `files` 发送给上游。
- 支持纯图片提问（默认按「解读图片」处理）、最多 3 张图片、带浏览器 UA 下载外链图片避免防盗链 403。
- 模型声明更新为 `attachment: true`、`modalities.input: ["text", "image"]`。

## 1.0.0 (2026-12-30)

首次公开发布。

- 支持账号密码登录（AES 加密提交学习通 `/fanyalogin`）与 Cookie 粘贴登录，可指定自定义机器人 `bot_id`。
- 三层自动续登录态：`auth.refresh` 到期前续期、会话缓存新鲜度检查、上游 401/403/429 自动重登重试。
- OpenAI 兼容非流式与流式（SSE）对话输出，支持多轮上下文拼接与推荐追问开关。
- 多账号并存与账号卡片信息展示（手机号 + 自动续期标识）。
- 使用学习通官方图标与「学习通萤火虫对话AI」名称；声明 `magpie.summary` 双语简介。
