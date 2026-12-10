# MangoPi M28C 定制固件（AIC8800 + OAF + QModem/FM350）

面向 Widora / MangoPi M28C（RK3528，5G CPE 软路由）的 ImmortalWrt 定制构建配置。
配置放在本仓库的 `m28c-build/` 目录，编译流程在 `.github/workflows/build-m28c.yml`。

## 已包含的功能

| 需求 | 实现方式 |
| --- | --- |
| M28C 设备支持 | 上游源码自带 `widora_mangopi-m28c` profile（rockchip/armv8） |
| AIC8800 Wi-Fi | `kmod-aic8800-sdio` + 固件（板载 Wi-Fi 6）；同时加入 `kmod-aic8800-usb` 支持 USB 版 AIC8800 |
| OAF 行为管理 | `destan19/OpenAppFilter`：`luci-app-oaf` + `appfilter` + `kmod-oaf`，按 App 分类做时间/设备管控 |
| 5G 模组管理 | `FUjr/QModem`：`qmodem` + `luci-app-qmodem-next`，支持 FM350-GL、RM500Q、RM520N、SIM8200EA 等 |
| FM350 支持 | QModem 官方支持列表含 `fm350-gl`（USB RNDIS / PCIe MBIM）；固件已带 RNDIS/AT 串口/QMI/MBIM/NCM 驱动 |
| 插卡自动上网 | QModem 自动扫描 USB 模组并自动拨号（`enable_dial=1`），APN 留空时优先自动识别 |

## 编译

1. 把 `m28c-build/` 和 `.github/workflows/build-m28c.yml` 推送到仓库的 `m28c-custom` 分支。
2. Actions → **Build M28C firmware (AIC8800 + OAF + QModem/FM350)** → Run workflow。
   （推送到 `m28c-custom` 也会自动触发一次编译。）
3. 编译完成后在 Artifacts 或自动发布的 Release 中下载：
   `immortalwrt-rockchip-armv8-widora_mangopi-m28c-squashfs-sysupgrade.img.gz`

首次全量编译通常需要 1～3 小时，GitHub Actions 单次上限 6 小时；后续借助 `dl` 与 `ccache` 缓存会快很多。

## 刷机

- 用 balenaEtcher 把 `.img.gz` 直接写入 TF 卡，插卡上电。
- TF 卡已供电时，不要同时把正面 Type-C 数据口接电脑（VBUS 冲突可能导致保护断电）。
- 默认管理地址沿用 ImmortalWrt 默认配置（一般是 `192.168.1.1`，账号 `root`）。

## 插卡上网验证

```sh
m28c-modem-check          # 本固件内置的一键诊断脚本
uci show qmodem
ip route
```

常见 APN（在 LuCI 的 QModem 页面里修改）：

- 中国移动：`cmnet`（部分卡/模组用 `cmiot`）
- 中国联通：`3gnet`
- 中国电信：`ctnet`
- 中国广电：`cbnet`

FM350-GL 建议确认模组处于 USB 模式 41：AT 调试窗口执行 `AT+GTUSBMODE?`，若不是则执行 `AT+GTUSBMODE=41` 后重启模组。

## 重要风险与限制

1. **Widora 官方明确标注“不推荐使用 FM350 以及 MT5700 模组”**，早期 FM350 固件存在掉线/奇怪问题。本固件只是把 QModem 的 FM350 支持编进去，**不保证实机稳定**；RM500Q、RM520N、SIM8200EA、DW5931e 才是官方推荐模组。建议先备一张推荐模组做对比。
2. **OAF 与硬件/软件流量分载冲突**。固件已关闭 flow offloading；开启后应用识别会失效。OAF 也依赖路由（网关）模式，桥接模式不生效。
3. **OAF 内核模块需与内核 ABI 匹配**。本方案是与固件同一源码树一起编译的；不要单独从别处下载 `.ipk/.apk` 混装。
4. QModem 的“支持列表”表示有适配配置，不代表所有固件/接口组合都经过实机验证。不要同时运行两个管理 AT 口的插件。
5. 本配置为开源组件组合，刷机与网络配置风险自担；刷机前请备份原 TF 卡镜像。
