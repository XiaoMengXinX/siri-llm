# Siri LLM开发交接

此仓库独立维护Siri脚本。入口与发布说明见[README](README.md)，协议、模块和构建见[开发说明](docs/DEVELOPMENT.md)。

## 修改与验证

- 使用Node.js 22.2以上运行本地面板。先执行`npm ci`，再执行`npm run dev`，访问<http://localhost:5191/>。预览数据在内存中，使用示例配置。
- 修改`src/`里的源码。面板脚本通过函数源码内嵌，`web-client.mjs`和`web-glass.mjs`中的浏览器函数要保持自包含，遵守`web-page.mjs`的CSP。
- 新增设置时同步检查`arguments.mjs`、`settings-rules.mjs`、面板、五种代理配置及使用说明。按改动选择相关的Node测试，如`node --test test/actions.test.mjs test/session.test.mjs`。
- 发布前执行下方命令，检查生成的订阅地址和`dist/`差异。订阅直接读取main分支的成品，推送前确认发布范围。设备日志、密钥和本地诊断脚本留在工作区外。

```sh
SCRIPT_BASE=https://raw.githubusercontent.com/XiaoMengXinX/siri-llm/main/dist npm run build
```

## Siri系统操作

- `main.mjs`分派请求，`actions.mjs`处理意图、识屏、选场和指令，`siri.mjs`生成SSE，`session.mjs`管理预览和回执。
- `WebSearch`和`SiriActions`默认开启，默认值见`src/config.mjs`的`TOOL_DEFAULTS`。面板保存值优先于模块参数。
- 仅在`SiriActions`开启、用户明确提出操作且当轮声明`use_device_assistant`时提交。单场预览和多场列表按session与choice匹配。首轮识屏常缺少设备工具，追问时以本轮声明为准。
- 四类模型提示词和三种执行模板在`action-settings.mjs`定义。`renderTemplate`由运行时、设置校验和浏览器预览共用，内嵌到页面后也要能独立运行。直接创建、确认和选场在提交时统一调用`deviceCommand`。
- 内置日历指令用中文，时间和可选场馆在前，`[reference]`在末尾，`contentReference`仅传标题。实机上长标题可能丢字，位置后置可能混入标题。匹配session、choice、调用ID的`done`只表示Siri接收。核对保存字段需要查看系统日历。
- Quantumult X 1.9.1 build976实测单次请求约12秒可能超时，脚本仍可继续运行。排查时分别记录请求耗时和脚本耗时。
