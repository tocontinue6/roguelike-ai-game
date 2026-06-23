# 三选一技能构筑的自动闯关 Roguelike

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

一个基于 AI 协作开发的轻量级 Roguelike 无限闯关游戏原型。

## 快速开始

无需安装任何依赖，下载后直接打开即可游玩：

1. **下载项目**：
   `ash
   git clone https://github.com/你的用户名/仓库名.git
   `
   或者点击页面右上角的 **Code** → **Download ZIP**，解压即可。

2. **运行游戏**：
   打开 outputs/roguelike_game.html，用浏览器（Chrome / Edge / Firefox 均可）打开即可游玩。
   首次打开会弹出模式选择界面，选择「经典模板」即可零依赖直接体验。

## 功能概览

- **三种游戏模式**：经典模板 / AI 实时生成 / AI 体验版，首次启动时选择
- **自动闯关流程**：开局三选一技能 → 每关 5 个随机事件 → 通关三选一奖励 → 无限循环
- **四种难度**：休闲 / 普通 / 困难 / 高回报，AI 动态调整数值
- **分层叙事**：世界背景 → 环境氛围 → 事件描述 → 战斗叙事，打字机逐字呈现
- **世界腐化系统**：玩家选择影响世界状态，腐化满触发终局战斗
- **世界记忆系统**：历史选择影响后续事件生成倾向，形成个性化叙事

## 项目结构

`
├── outputs/                      # 作品交付目录
│   ├── roguelike_game.html       # 单页游戏（核心交付物）
│   ├── ai_event_pack.js          # 离线 AI 事件数据包（160+ 条）
│   ├── work_description.md       # 作品说明文档（≤500 字）
│   ├── ai_usage.md               # AI 使用方式说明
│   ├── README.md                 # 开发纪实与困难记录
│   ├── prompt_log_example.json   # Prompt 日志示例
│   ├── *.js                      # 各模块独立源码
│   └── *.bak                     # 备份文件
├── LICENSE                       # MIT 开源许可证
└── README.md                     # 本文件
`

## 文档导航

| 文件 | 用途 |
|------|------|
| outputs/work_description.md | 作品说明（含名称/痛点/亮点/创意/AI协作过程） |
| outputs/ai_usage.md | AI 使用方式详细说明 |
| outputs/README.md | AI 协作开发纪实（封装困难与突破） |

## 技术架构

游戏采用纯前端单页架构，所有代码内联在 
oguelike_game.html 中，并提取了独立的模块源码供参考：

| 模块 | 职责 |
|------|------|
| GameState.js | 玩家属性、技能、Buff、关卡系统，数值边界保护 |
| EventSystem.js | 7 大主题事件池 + 三模式统一路由 + 楼层缩放 |
| CombatSystem.js | 叙事化战斗引擎，每回合画面感描述 |
| AIModule.js | OpenAI API 调用封装 + Mock 回退 + Prompt 日志 |
| UIBinding.js | 分层叙事渲染 + 打字机效果 + 日志动画 |
| GameDirector.js | 游戏全生命周期管理 |
| WorldMemory.js | 世界记忆与玩家选择影响力系统 |

## 许可证

本项目基于 [MIT License](LICENSE) 开源。
