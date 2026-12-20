<p align="center">
  <img src="docs/icon.png" width="180" alt="Siri 大模型图标">
</p>

<h1 align="center">Siri 大模型</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Surge-%E6%94%AF%E6%8C%81-orange?style=flat-square" alt="Surge">
  <img src="https://img.shields.io/badge/Loon-%E6%94%AF%E6%8C%81-blue?style=flat-square" alt="Loon">
  <img src="https://img.shields.io/badge/Quantumult%20X-%E6%94%AF%E6%8C%81-brightgreen?style=flat-square" alt="Quantumult X">
  <img src="https://img.shields.io/badge/Stash-%E6%94%AF%E6%8C%81-purple?style=flat-square" alt="Stash">
  <img src="https://img.shields.io/badge/Shadowrocket-%E6%94%AF%E6%8C%81-red?style=flat-square" alt="Shadowrocket">
</p>

> 原作者为baby（Yu9191）。本仓库从[githubdulong/Script的siri-llm子目录](https://github.com/githubdulong/Script/tree/master/BabyBackup/siri-llm)独立维护，保留原项目的MIT许可。

让Siri用你选择的模型回答问题、联网搜索和画图。脚本在手机上运行，无需自建服务器。接管的对话内容和图片会发送给你配置的模型服务商。你可以在「接管」页分别开关Siri对话、写作工具的「撰写」和视觉智能。关闭的功能仍由千问处理。

支持Grok、Claude、GPT、Gemini、DeepSeek，以及OpenAI兼容或Claude格式的中转。其他服务可在面板里[添加自定义服务商](docs/USAGE.md#自定义服务商)。

[安装](#安装) ｜ [打开面板](#打开方法) ｜ [更新订阅](#更新订阅) ｜ [常用功能](#常用功能) ｜ [使用说明](docs/USAGE.md) ｜ [开发说明](docs/DEVELOPMENT.md)

## 安装

在代理工具中开启MITM，并在iOS中信任证书。复制对应的订阅地址，按下方类型导入并启用。订阅使用本仓库的`main`分支，也可以[自己托管脚本](docs/DEVELOPMENT.md#自己托管脚本)。

### Surge 模块

https://raw.githubusercontent.com/XiaoMengXinX/siri-llm/main/Siri.LLM.sgmodule

### Loon 插件

https://raw.githubusercontent.com/XiaoMengXinX/siri-llm/main/Siri.LLM.lpx

### Quantumult X 远程重写

https://raw.githubusercontent.com/XiaoMengXinX/siri-llm/main/Siri.LLM.quanx.conf

### Stash 覆写

https://raw.githubusercontent.com/XiaoMengXinX/siri-llm/main/Siri.LLM.stoverride

Stash 5.0及以上版本支持在覆写详情里编辑参数。

### Shadowrocket 模块

https://raw.githubusercontent.com/XiaoMengXinX/siri-llm/main/Siri.LLM.shadowrocket.sgmodule

## 打开方法

- **Stash** 用户可以直接点首页的「Siri 大模型」磁贴，打开Web设置面板。
- **iOS** 用户可以从「设置」→「千问」→「反馈与申诉」进入面板。
- **macOS** 用户可以在浏览器中打开[设置面板](https://oauth2-open.qianwen.com/gateway/oauth/banned)。如果Siri提示「千问不可用」，请检查[系统级证书信任](docs/USAGE.md#macos)。

### 首次配置

1. 在「模型」页选择服务商，填写模型名称和服务商开发平台提供的API密钥。使用中转时还要填写地址并选择接口格式。
2. 检查「模型工具」里的「联网搜索」和「Siri 系统操作」。两项默认开启。Azure部署暂不支持联网搜索。OpenAI兼容中转缺少Responses接口时会回退到Chat Completions，关闭联网搜索可省去首次尝试。
3. 在「测试连接」里将问题留空，点「发送测试」。收到回复后点「保存」。要验证联网搜索，可以再输入「请联网查一下Node.js官网最新的LTS版本并附上来源」，查看返回的来源链接。

面板里保存的设置优先于Surge模块、Loon插件和Stash覆写中的同名参数。Quantumult X和Shadowrocket用户直接在面板里配置。

## 更新订阅

从1.8.0起，各个平台的远程脚本地址都带有版本参数，例如`SiriLLM.web.js?v=1.9.2`。**订阅地址保持不变**，更新模块、插件、远程重写或覆写即可获取新的脚本地址。

Surge和Stash的脚本默认每天更新一次。要立即使用新版，可以在更新模块或覆写后手动刷新脚本。

### 在Stash中检查版本

1. 更新「Siri 大模型」覆写，记下覆写版本号。
2. 关闭旧网页，重新点首页磁贴，在面板的「设置」→「关于」确认版本号与覆写一致。
3. 如果覆写已更新，网页仍显示旧版本，在Stash的「远程资源」中手动更新`SiriLLM.web`，再打开面板。这个脚本负责Web页面，`SiriLLM.panel`负责首页磁贴。

## 常用功能

- **[联网搜索](docs/USAGE.md#联网搜索)** 由模型按需发起，服务商可能另行收费。中转需要支持Responses或Claude的联网工具。
- **[识屏添加日程](docs/USAGE.md#siri-系统操作)** 打开海报，对Siri说「把屏幕上的活动添加到日历」。如果看到单场预览，核对后回复「确认」或「取消」。有多个场次时，在同一段对话里说「把第二场添加到日历」。
- **[提醒事项和备忘录](docs/USAGE.md#siri-系统操作)** 可以直接说「明天上午九点提醒我取票」或「把刚才的回答保存到备忘录」。
- **[自定义系统操作](docs/USAGE.md#自定义系统操作)** 在「提示词」页调整模型提取日程、提醒事项和备忘录的方式。在「Siri 执行指令模板（高级）」中编辑并预览交给Siri的指令。
- **[绘图和改图](docs/USAGE.md#画图)** 在「模型」→「绘图」里选择服务商和绘图模型。让Siri画图或连续改图需要对话模型支持工具调用。中转支持Sub2API时，可选择异步绘图，稍后说「查看刚才的图片」取回结果。
- **[思考强度](docs/USAGE.md#模块参数)** 可分别调整对话和绘图模型的思考档位，面板会按模型能力给出可选值。
- **[视觉智能联网](docs/USAGE.md#视觉智能)** 相机识图可按需联网。上游返回的结构化来源会随回答交给Siri显示。

系统操作需要模型支持工具调用，识屏还需要模型支持图片。只有Siri在当轮提供设备工具时，脚本才能提交操作。系统可能直接保存，长标题和场馆名也可能被Siri重新解析。请在对应App里核对结果，再决定是否重试。

## 兼容性

- Quantumult X已在实机上验证过Siri对话、识屏添加日程、创建提醒事项和备忘录。1.9.1 build976的实测中，单次请求约12秒就可能超时，耗时较长的绘图请求尤其容易受影响。
- 原项目实测过Surge和Loon的文字回答、视觉智能，以及iOS和Mac上的续聊和Gemini画图。其他绘图接口、写作工具和账号名显示仍缺少完整的实机验证。
- Stash覆写和Shadowrocket模块已做本地检查，1.9.2版的更新流程仍待实机验证。

## 免责声明

本项目仅供学习交流使用，请在合法合规的前提下使用。
与千问及其关联公司无关，使用产生的任何后果由使用者自行承担。

## License

[MIT license](LICENSE)

脚本里打包了 [@nsnanocat/util](https://github.com/NSNanoCat/util)（Apache-2.0），见 [NOTICE](NOTICE)。

## 致谢

- [@Rabbit-Spec](https://github.com/Rabbit-Spec)：提交了续聊、Gemini原生画图和断流重试的修复，重做了设置面板的界面，并在iOS和Mac上测试。
- [@macdaox](https://github.com/macdaox)：提交了Quantumult X远程重写导入报错的修复（去掉配置文件的段头），并在真机上测试。
