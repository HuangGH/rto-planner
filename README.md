# RTO Planner

A local-first desktop planner for return-to-office goals, WFH/PTO planning, and holiday-aware workday calendars.

Currently bundles China official holiday data, with the core calendar model kept simple for future regional calendar support.

## 中文说明

### 功能

- 按中国官方工作日计算到岗进度，支持调休和法定节假日。
- 每个已过去的官方工作日默认算作到岗。
- 用户只需要手工标记例外日期：远程办公或请假。
- 支持月度到岗目标和季度到岗目标，可只启用一个，也可两个都启用。
- 首页指标可配置显示，包括：
  - 月度到岗进度
  - 预计本月到岗
  - 月度目标剩余
  - 到岗进度
  - 预计本季度到岗
  - 目标剩余
  - 本季度已弹性时间
  - 本季度远程办公
  - 本季度请假
  - 本月工作日
  - 本季度工作日
  - 弹性余量
  - 本月弹性余量
  - 今年工作日
  - 今年剩余节假日
- 支持中文和英文界面。
- 系统托盘支持打开窗口、标记今天、清除今天标记、退出。
- 本地系统通知支持阈值提醒和节假日数据缺失提醒。
- 数据只保存在本机。
- 当前内置中国官方节假日数据，日历模型保留后续扩展其他地区节假日的空间。

### 运行环境

- Node.js `>= 24.18.0`
- npm `>= 11.16.0`
- Windows 优先支持

### 安装依赖

```bash
npm install
```

### 本地运行

```bash
npm start
```

`npm start` 会先构建再启动 Electron。开发模式使用的是 Electron 自带可执行文件，Windows 任务栏图标可能仍显示 Electron 默认图标；正式打包后的 exe 会使用项目图标。

### 打包发布

```bash
npm run dist
```

输出目录：

- 安装包：`release/RTO Planner Setup 1.0.0.exe`
- 免安装版：`release/RTO Planner-1.0.0-portable.exe`
- 解包目录：`release/win-unpacked/RTO Planner.exe`

快速生成解包目录：

```bash
npm run pack
```

### 测试和构建

```bash
npm run typecheck
npm test
npm run build
```

### 节假日数据

v1 内置 `holiday-cn` 2026 年数据，格式参考：

- https://github.com/NateScarlet/holiday-cn
- https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/schema.json

判断规则：

- `isOffDay: false`：强制算工作日，例如周末补班。
- `isOffDay: true`：强制算休息日，例如法定节假日。
- 未列出的日期：按普通周一到周五判断。

如果需要下一年的节假日数据，在设置页导入对应年份的 `holiday-cn` 年度 JSON 文件即可。没有导入当前年份数据时，日历仍会显示，但会按普通周一到周五估算，并显示提醒。

### 本地数据位置

数据文件由 Electron 写入：

```text
app.getPath("userData")/rto-planner.json
```

Windows 上通常是：

```text
%APPDATA%/RTO Planner/rto-planner.json
```

数据包含：

- `settings`：目标、提醒、语言、首页指标、开机启动等设置
- `dayOverrides`：手工标记的远程办公或请假日期
- `notifications`：当天已发送过的通知类型
- `holidayCalendars`：导入的年度节假日数据

### 提醒规则

- 每天到设置的提醒时间检查一次。
- 如果 App 启动时已经过了当天提醒时间，会补检查一次。
- 修改设置、标记或清除日期后，会即时检查一次。
- 同一天同一提醒范围最多弹一次。
- 节假日数据缺失提醒独立生效，每天最多一次。

### 项目结构

```text
src/core      纯 TypeScript 业务逻辑和测试
src/desktop   Electron main/preload，本地文件、托盘、通知、打包资源
src/ui        React UI
build         应用图标资源
release       打包输出，已在 .gitignore 中忽略
```

### 第三方数据

中国节假日数据来自 `NateScarlet/holiday-cn`，MIT License。详见 `THIRD_PARTY_NOTICES.md`。

---

## English

### Features

- Calculates office progress using China official workdays, including make-up workdays and statutory holidays.
- Past official workdays count as office days by default.
- You only mark exceptions manually: WFH or PTO.
- Supports monthly and quarterly office targets. You can enable either one or both.
- Configurable home metrics:
  - Monthly office progress
  - Projected month office days
  - Monthly target remaining
  - Office progress
  - Projected quarter office days
  - Target remaining
  - Quarter flex used
  - Quarter WFH days
  - Quarter PTO days
  - Month workdays
  - Quarter workdays
  - Flexible allowance
  - Month flexible allowance
  - Year workdays
  - Remaining holidays
- Supports Chinese and English UI.
- System tray actions: open window, mark today, clear today, quit.
- System notifications for threshold reminders and missing holiday data.
- All data stays local.
- Currently bundles China official holiday data, with the calendar model kept simple for future regional calendar support.

### Requirements

- Node.js `>= 24.18.0`
- npm `>= 11.16.0`
- Windows-first support

### Install

```bash
npm install
```

### Run Locally

```bash
npm start
```

`npm start` builds the app and starts Electron. In development mode, Windows may still show Electron's default taskbar icon because the process is Electron's own executable. Packaged builds use the project icon.

### Package for Windows

```bash
npm run dist
```

Output:

- Installer: `release/RTO Planner Setup 1.0.0.exe`
- Portable exe: `release/RTO Planner-1.0.0-portable.exe`
- Unpacked app: `release/win-unpacked/RTO Planner.exe`

Create only the unpacked build:

```bash
npm run pack
```

### Checks

```bash
npm run typecheck
npm test
npm run build
```

### Holiday Data

v1 bundles `holiday-cn` 2026 data. Schema reference:

- https://github.com/NateScarlet/holiday-cn
- https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/schema.json

Rules:

- `isOffDay: false`: forced workday, such as make-up weekends.
- `isOffDay: true`: forced rest day, such as statutory holidays.
- Dates not listed in the data fall back to normal Monday-Friday logic.

To support future years, import the matching `holiday-cn` yearly JSON file from the settings page. If the current year is missing, the calendar still renders with normal weekday estimates and shows a warning.

### Local Data

Electron writes data to:

```text
app.getPath("userData")/rto-planner.json
```

On Windows this is usually:

```text
%APPDATA%/RTO Planner/rto-planner.json
```

Stored data includes:

- `settings`: targets, reminders, language, home metrics, launch at login
- `dayOverrides`: manually marked WFH/PTO dates
- `notifications`: notification types already sent today
- `holidayCalendars`: imported yearly holiday data

### Reminder Rules

- Checks once per day at the configured reminder time.
- If the app starts after that time, it checks once on startup.
- Settings changes and day mark changes check immediately.
- Each reminder scope notifies at most once per day.
- Missing holiday data reminders are independent and fire at most once per day.

### Project Structure

```text
src/core      Pure TypeScript business logic and tests
src/desktop   Electron main/preload, local files, tray, notifications, packaged resources
src/ui        React UI
build         App icon resources
release       Build output, ignored by .gitignore
```

### Third-party Data

China holiday data comes from `NateScarlet/holiday-cn`, MIT License. See `THIRD_PARTY_NOTICES.md`.
