# MangoPi M28C 定制固件（ImmortalWrt）

> 本仓库基于 [ImmortalWrt](https://github.com/immortalwrt/immortalwrt) 为 **香橙派 MangoPi M28C**（瑞芯微 RK3528，armv8）定制的固件，通过 GitHub Actions 自动编译并发布到 Releases。
>
> 默认登录地址：<http://192.168.1.1> 或 <http://immortalwrt.lan>，用户名 `root`，密码 `admin`（SSH 同样用 `admin`）。

## 两条固件线

仓库维护两条互相独立的固件线，按需选择刷入：

| | **主线固件**（推荐） | **FM350 专用固件** |
|---|---|---|
| 代码分支 | `m28c-qmodem` | `m28c-fm350` |
| 最新 Release | [m28c-fw-14](https://github.com/a87736426/immortalwrt/releases/tag/m28c-fw-14) | [m28c-fm350-fw-15](https://github.com/a87736426/immortalwrt/releases/tag/m28c-fm350-fw-15) |
| 拨号方案 | QModem（QMI 引擎） | luci-app-fm350（fm350d，Rust 后端） |
| 5G 模块 | **FM350 + FM650 均免设置自动拨号** | **仅 FM350-GL** |
| FM650 | ✅ 支持 | ❌ 不支持（QModem 已移除） |
| FM350 深度功能（锁频/短信/信号/AT 调试） | ❌ | ✅ |
| 中文界面 | ✅ | ✅ |
| 分支用途 | 日常主用，双模块即插即用 | FM350 深度玩法试验线 |

> ⚠️ 两条线的拨号方案不同，**不可混用**：FM350 专用版以移除 QModem 为代价换来 FM350 的深度功能，因此 FM650 在该版本下无法拨号。主线固件则让两个模块都能免设置自动拨号。

## 下载

进入对应 Release 页面下载升级包（`.img.gz`）：

- **主线固件（推荐，FM350 + FM650 双模块）**：[m28c-fw-14](https://github.com/a87736426/immortalwrt/releases/tag/m28c-fw-14)
  - [squashfs-sysupgrade.img.gz](https://github.com/a87736426/immortalwrt/releases/download/m28c-fw-14/immortalwrt-rockchip-armv8-widora_mangopi-m28c-squashfs-sysupgrade.img.gz)
  - [ext4-sysupgrade.img.gz](https://github.com/a87736426/immortalwrt/releases/download/m28c-fw-14/immortalwrt-rockchip-armv8-widora_mangopi-m28c-ext4-sysupgrade.img.gz)
- **FM350 专用固件**：[m28c-fm350-fw-15](https://github.com/a87736426/immortalwrt/releases/tag/m28c-fm350-fw-15)
  - [squashfs-sysupgrade.img.gz](https://github.com/a87736426/immortalwrt/releases/download/m28c-fm350-fw-15/immortalwrt-rockchip-armv8-widora_mangopi-m28c-squashfs-sysupgrade.img.gz)
  - [ext4-sysupgrade.img.gz](https://github.com/a87736426/immortalwrt/releases/download/m28c-fm350-fw-15/immortalwrt-rockchip-armv8-widora_mangopi-m28c-ext4-sysupgrade.img.gz)

每个 Release 同时提供 `.manifest` 包清单和 `config` 编译配置，可核对固件内实际包含的软件。最新版本请到 [Releases](https://github.com/a87736426/immortalwrt/releases) 页面查看。

## 固件内容

### 两条线共有的内容

- **移除**：`ddnsto`、`luci-app-ddnsto`、网络看板 `nlbwmon`（含 `luci-lib-chartjs`）、`PWM 风扇调速`（`kmod-hwmon-pwmfan`）及相关 LuCI/rpcd 文件；风扇温控曲线恢复上游默认值。
- **保留**：LuCI 简体中文界面（语言代码 `zh_cn`）、磁盘管理、TTYD、argon / bootstrap 主题、AIC8800 Wi-Fi 驱动。
- 中文界面为默认语言；如升级后仍显示英文，多为浏览器缓存（`Ctrl+F5` 强刷）或沿用了旧配置，可在 `系统 → 系统 → 语言` 手动选“简体中文”，或升级时选择不保留配置。

### 主线固件（`m28c-qmodem` 分支）

- 使用 **QModem**（含 Tom 定制拨号引擎、vendor-qmi-wwan、ndisc6），针对 M28C 做了四处专项加固：
  1. 关闭 PCIe 扫描、强制 USB 扫描（M28C 无 PCIe 插槽）——FM350 拨号正常的关键；
  2. 启用 vendor-qmi-wwan 驱动与 Tom 定制拨号引擎；
  3. USB 3.0 Hub 与 5G 模组常醒防休眠（含 FM350 VID `0e8d`）；
  4. 关闭 `wwan0` 的 IPv6，避免 QMAP 父口 watchdog 超时。
- **FM350-GL 与 FM650 两个 5G 模块均免设置自动拨号**，插上即可用。

### FM350 专用固件（`m28c-fm350` 分支）

- 编入 [`luci-app-fm350`](https://github.com/LianXia233/luci-app-fm350)（Rust 后端 `fm350d`），提供 FM350-GL 的深度功能：锁频、锁小区、短信收发、信号仪表盘、AT 调试、IMEI 写入等。
- **已移除 QModem**（两者会争抢同一 AT 口和 RNDIS 网卡），因此本线**仅支持 FM350-GL，FM650 无法拨号**。
- 为稳定工作，建议按项目说明刷入配套的 patched 模组固件（处理模组内部 `AT+EMBIND` RNDIS 绑定），否则可能出现“TX 增长、RX 为 0”。

## 5G 模块支持说明

- **FM650**（高通平台）：免驱免拨号，主线固件即插即用。
- **FM350-GL**（联发科平台）：主线固件经上述加固后同样即插即用；若需要锁频/短信等深度功能，改用 FM350 专用固件。
- FM350 供电需稳定（建议独立 12V），部分卡有 FCC 锁需先解锁。

## 自行编译

编译在 GitHub Actions 完成，工作流见 `.github/workflows/build-m28c.yml`，两条固件线分别由 `m28c-qmodem`、`m28c-fm350` 分支的 push 或手动派发触发；FM350 专用线会在构建前自动安装 Rust 工具链并克隆插件源码。产物以独立 tag 发布（`m28c-fw-N` 与 `m28c-fm350-fw-N`），互不覆盖。

本地编译环境要求与上游一致，可参考 [ImmortalWrt 构建文档](https://github.com/immortalwrt/immortalwrt#development)。

## 致谢与许可

本项目基于 ImmortalWrt（OpenWrt 的分支）。ImmortalWrt is licensed under [GPL-2.0-only](https://spdx.org/licenses/GPL-2.0-only.html).
