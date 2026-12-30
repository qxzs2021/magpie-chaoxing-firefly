# Changelog

## 1.1.1 (2026-12-30)

- 优化多轮看图追问：当前轮只发文字时自动附带最近一张（组）历史图片，支持「接着问刚才那张图」。
- 增加内存图片上传缓存（按 data URL 去重），同一图片多轮追问免重复上传。
- 优化多轮问题拼接格式，本轮问题单独放在末尾避免与历史记录重复。

## 1.2.1 (2026-12-31)

增强 Function Calling 流式与解析健壮性，修复客户端 `EMPTY_RESPONSE` 与漏写工具名的问题。

- **不再产生空 `stop` 响应**：`<tool_call>` 内文本解析不出合法工具调用时，原样作为普通正文输出；流式结束时若正文与工具调用均为空，自动非流式重采一次兜底，仍为空则返回明确提示，避免客户端报 `EMPTY_RESPONSE`。
- **支持只给参数对象漏写工具名**：根据客户端 `tools` schema 的参数名自动推断工具（如 `{"queries":[...]}` 自动识别为 `web_search`），兼容参数平铺（`{"name":"pwsh","command":"..."}`）、函数调用语法（`web_search("关键词")`）与模糊工具名（如 `search` 唯一匹配 `web_search`），并过滤白名单外的幻觉工具名。

## 1.2.0 (2026-12-31)

新增 OpenAI Function Calling 工具调用支持，让 agent 客户端（DSH、OpenCode 等）能直接驱动萤火虫执行工具。

- 自动将请求中的 `tools` 工具 schema 注入提示词，引导模型输出 `<tool_call>{"name":...,"arguments":{...}}</tool_call>` 协议；声明 `tool_call: true`。
- 支持历史 `assistant.tool_calls` 与 `role: "tool"` 工具执行结果回传，拼接多轮工具上下文供上游参考。
- 非流式与流式（SSE）响应均转换为标准 OpenAI `tool_calls` 与 `finish_reason: "tool_calls"`，支持一轮并行调用多个工具。
- 兼容模型常见的输出偏差：Markdown 代码块包裹、JSON 裸对象、HTML 实体转义（`&lt;tool_call&gt;`）或 `<tool_calls>` 外层标签，流式解析支持跨分片标签切分与半截实体暂存。
- `tool_choice: "none"` 时不启用工具协议注入。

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
