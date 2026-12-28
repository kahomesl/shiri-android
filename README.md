# 拾日 Shiri · Android 倒数日与纪念日

**[下载 APK · Download](https://github.com/kahomesl/shiri-android/releases/latest)**　·　[English](#english)　·　[构建 Build](#build)　·　[MIT](LICENSE)　·　[版本记录](https://github.com/kahomesl/shiri-android/releases)

![拾日 Shiri 2.1.0 for Android，中文倒数日首页与英文日历、历史上的今天](docs/shiri.png)

拾日是一款开源、无广告的 Android 倒数日应用。记下生日、纪念日、订阅续费和旅行，或在一块 2×2 桌面小组件上同时看六个日子。日常功能离线可用，无需注册。

**Shiri** is an open-source, ad-free Android countdown app for birthdays, anniversaries and subscription renewals. See six dates on one 2×2 home screen widget. Works offline without an account.

## 2.4.9 · 华为桌面的 2×2 六行清单

<p align="center">
  <img src="docs/huawei-six.png" width="36%" alt="固定六个日子，逐行显示封面、标题和天数">
  <img src="docs/huawei-scroll.png" width="27%" alt="选择八个日子，桌面缩进后首屏仍显示完整六行">
  <img src="docs/huawei-end.png" width="27%" alt="向上滑动后，末尾两条订阅进入视野">
</p>

三张图分别是固定六条、八条清单的首屏和滑到底部的效果。截图来自 Android 11 模拟器的测试桌面，使用模拟的华为版本信息和圆角，后两张额外缩减了 16 dp 的宽高。尚未在华为或三星真机上验证。

- **适用机型**　支持安装 Android APK 的华为手机。识别到鸿蒙 2.x 至 4.2 时默认启用。如果系统沿用旧版本号，可在「设置 → 桌面小组件 → 华为桌面适配」手动开启。开关仅在本机生效。三星继续沿用原来的圆角留白和字号规则。
- **添加清单**　在华为桌面双指捏合，进入「服务卡片」，滑到底部打开「窗口小工具」，找到「拾日」。部分版本可直接进入「窗口小工具」。选择「日子清单 2×2」，在「外观」里选「6 行」和「逐行封面」。[华为桌面操作说明](https://consumer.huawei.com/cn/support/content/zh-cn15978796/)
- **阅读和滚动**　按可用尺寸调整清单留白。每行保留原来的插画或相册照片，可单独设置桌面简称。多选几个日子就能上下滑动，轻点一行查看详情。旧版 WebView 也能打开组件设置和预览。

**Shiri 2.4.9** adjusts the six-row 2×2 list on Huawei phones running APK-compatible HarmonyOS 2.x through 4.2. If the version is unclear, turn on **Settings → Widgets → Huawei home screen**. Each row keeps its own cover. Scroll to see more than six dates. Samsung spacing stays the same. The images above show a simulated Android 11 widget host, including a smaller visible area in the two scrolling examples. Physical Huawei and Samsung devices have yet to be tested.

## 2.4.8 · 到期提醒和桌面角标

<p align="center">
  <img src="docs/due-home.png" width="31%" alt="拾日首页显示今日事项和逾期订阅，不影响置顶的旅行封面">
  <img src="docs/due-list.png" width="31%" alt="到期提醒按逾期和今天分组，点开手动订阅可确认已续费">
  <img src="docs/alert-checks.png" width="31%" alt="提醒与角标自检和三星 One UI 数字角标开启指引">
</p>

- **还有哪些事没办**　在「日子 → 全部」顶部查看今天的个人日子和逾期未确认的手动订阅。点卡片查看分组，点订阅可确认已续费。清除系统通知后，这些记录仍然可见。
- **三星手机显示数字**　在系统「设置 → 通知 → 高级设置 → 应用程序图标标记」中选择「数字」。打开拾日「设置 → 提醒与角标」，检查通知权限、日子提醒和渠道角标，发一条 90 秒后消失的测试提醒。菜单名称可能因 One UI 版本而异。
- **数字怎么算**　桌面角标跟随通知栏，同一日子的多次提醒最多占一条。提前提醒也算。点开或划掉对应通知、确认续费或等到午夜，失效的提醒会移除。今天没有设置提醒的日子只出现在应用内。部分桌面只显示圆点。

**Shiri 2.4.8** brings today's personal dates and overdue manual renewals together on the home screen. Clearing a notification leaves the date in this list. Open **Settings → Alerts & badges** to check notification access and send a 90-second test. For Samsung One UI, open **Settings → Notifications → Advanced settings → App icon badges** and select **Number**. The launcher counts active notifications, including advance alerts, once per date. Some launchers only show a dot.

## 2.4.7 · 搜索订阅图标

<p align="center">
  <img src="docs/icon-search.png" width="36%" alt="添加订阅时，选择图标面板顶部显示搜索框">
  <img src="docs/icon-vps.png" width="36%" alt="搜索 VPS 后列出搬瓦工、RackNerd、VMISS、DMIT、CloudCone 等服务">
</p>

打开「订阅管理 → 添加订阅 → 选择服务图标」。输入名称、别名或常用缩写，结果会随输入变化。点搜索框右侧的清除按钮恢复全部分组。也可以在普通日子的图标库里搜索。搜索在手机上完成，无需联网。

- 搜「金山」可找到 WPS 会员，搜「BWH」可找到搬瓦工。
- 搜「网盘」可对比百度网盘、115 网盘、天翼云盘、PikPak 等服务。
- 新增 85 个服务。国内订阅、海外订阅、AI 与云服务三组共有 185 个图标，每个服务都配有插画。

**Shiri 2.4.7** adds offline search to the icon picker and 85 new services. Search all 185 service icons by name or alias in English, Simplified Chinese or Traditional Chinese. Try **BWH**, **VPS** or **Kindle Unlimited**. Clear the search to return to all groups.

## 2.4.6 · 订阅图标和封面

<p align="center">
  <img src="docs/service-icons.png" width="31%" alt="国内订阅图标库中的 WPS 会员、QQ音乐和微信读书">
  <img src="docs/wps-edit.png" width="31%" alt="选中 WPS 会员后，订阅名称和封面自动填入">
  <img src="docs/wps-cover.png" width="31%" alt="WPS 会员专属文档和铅笔插画，也可以从相册选择照片">
</p>

在「订阅管理 → 添加订阅 → 选择服务图标」里，点「国内订阅」下的 **WPS 会员**，即可用上文档和铅笔封面。新版增加 15 个服务，共 100 个。已手选的照片、插画和填写的名称会保留。

- **国内订阅**　WPS 会员、QQ音乐、微信读书、芒果TV、迅雷、京东 PLUS、山姆会员、剪映。
- **海外订阅**　Disney+、Prime Video、OneDrive、Zoom、Adobe、Xbox Game Pass、PlayStation Plus。

**Shiri 2.4.6** adds 15 offline icons and matching covers, bringing the collection to 100 services. Choose **WPS Office** under **Subscriptions** to use its illustrated cover. Custom names, photos and manually selected covers stay in place.

**2.4.5** 修复从底栏向右切换时页面和底栏先下沉再弹回的问题。原有的左右切换动画和「减少动态效果」设置都保留。

**2.4.5** fixes a vertical jump when moving to a tab on the right. Horizontal transitions and the Reduce Motion preference are preserved.

## 2.4.4 · 选择日期和提醒时间

<p align="center">
  <img src="docs/date-picker.png" width="31%" alt="选择公历日期时可对照农历，点年月即可跳转">
  <img src="docs/time-picker.png" width="31%" alt="深色模式下的双列提醒时间滚轮">
  <img src="docs/renew-confirm.png" width="31%" alt="确认续费前查看金额和下一次续费日期">
</p>

- **选日期**　添加日子、订阅续费和日期计算器共用月历。点年月可快速切换月份，再点年份可跳到其他年份。横屏时选择控件移到月历旁边。
- **设提醒**　转动小时、分钟两列滚轮，或轻点要选的数字。日期和时间都在点「完成」后才会填回表单。按返回、点空白处或下滑标题栏可以取消。
- **确认操作**　删除、放弃修改、关闭提醒、确认续费、转回普通倒数日、关闭自动备份、覆盖本机记录和检查更新都使用主题面板。相册、系统文件选择器、权限和安装确认由 Android 显示。

## 2.4.3 · 人民币合计与全新选择面板

<p align="center">
  <img src="docs/cny-total.png" width="31%" alt="订阅管理显示人民币合计，同时保留下方清单的原币金额">
  <img src="docs/currency-picker.png" width="31%" alt="统计币种面板同时列出未来 30 天人民币合计和各币种费用">
  <img src="docs/monthly-giving.png" width="31%" alt="儿童基金会月捐的原创爱心气球封面">
</p>

- **一共要花多少**　打开「订阅管理」，默认看到全部未归档订阅的人民币估算。大数字是未来 30 天预计续费，下方是按周期折算的月均、年均和订阅数量。点右上角可只看某种货币。清单和备份保留原币原价。
- **切换币种**　点「人民币合计」，可以同时比较每种原币的 30 天费用。计费周期、分类、农历、语言等选择面板也会跟随主题。轻点空白处、下滑标题栏或按返回键即可取消。
- **怎么换算**　有外币时，点卡片下的汇率日期可查看参考汇率。点「更新汇率」下载公开汇率表，失败时继续用上次有效数据。离线可用，实际扣款以账单为准。
- **记录月捐**　在「国内订阅」选「联合国儿童基金会月捐」，默认填入「UNICEF 月捐」。蓝色爱心图标和气球封面为拾日原创，仅用于个人记账，应用不代收款。

## 2.4.2 · 选图标，配封面

<p align="center">
  <img src="docs/match-icon.png" width="31%" alt="订阅编辑页自动匹配网易云音乐的黑胶唱片封面">
  <img src="docs/service-cover.png" width="31%" alt="预览服务封面，也可以改选相册或原有插画">
  <img src="docs/service-tv.png" width="31%" alt="哔哩哔哩的小电视专属插画">
</p>

从「订阅管理」新建订阅，点「选择服务图标」，就能看到配好的封面。185 个服务各有一张专属封面。「国内订阅」包含 UU加速器、UU远程和联合国儿童基金会月捐。桌面小组件使用日子封面时也会同步更新。

- **自己选图**　点封面选一张内置插画，或从相册挑照片。以后改图标会保留这张图。要恢复自动匹配，点「封面 → 跟随服务图标 → 使用」并保存。
- **旧版升级**　不会批量改动原有日子。之前使用默认存钱罐的订阅，重新选服务图标即可匹配。其他旧封面可手动切换为跟随。

## 2.4.0 · 主题色与历史搜索

<p align="center">
  <img src="docs/accent.png" width="31%" alt="在设置里预览八种主题色，当前选中鸢尾紫">
  <img src="docs/calendar.png" width="31%" alt="鸢尾紫日历和历史上的今天">
  <img src="docs/history-search.png" width="31%" alt="On This Day search results for Apollo in dark mode">
</p>

- **换个颜色**　在「设置 → 主题色」试选八种颜色，满意后再保存。轻拉面板顶部就能收起。偏好静态界面时可开启「减少动态效果」。
- **找到一段历史**　打开「日历 → 历史上的今天」，输入人名、关键词或年份，就能在全年资料里查找。点结果中的日期可跳到当天，返回后继续从原位置阅读。轻点书签即可收藏，收藏随备份保存。简繁中文共享收藏，英文单独整理。
- **更轻的首页**　历史资料仍随应用离线安装，第一次打开日历时才读取所选语言。修改主题色和收藏时，无需重绘桌面清单或重新安排提醒。

## 订阅管理 · Subscription tracker

<p align="center">
  <img src="docs/subscriptions.png" width="31%" alt="拾日订阅管理，按币种查看未来 30 天的续费金额">
  <img src="docs/service-icons.png" width="31%" alt="订阅图标库，国内订阅、海外订阅及 AI 与云服务">
  <img src="docs/subscriptions-dark.png" width="31%" alt="English subscription dashboard in dark mode">
</p>

首页点「订阅管理」，可以直接新增，也可以把已有公历倒数日转为订阅。两处共用同一条记录，修改续费日期后，日历、提醒和已选中该日子的桌面小组件也会更新。

- **选服务**　点「选择服务图标」。内置 185 枚离线标志，涵盖影音会员、网盘、AI、VPS 等。「AI 与云服务」分组可找到搬瓦工、RackNerd 和 VMISS。名称留空时会自动填入服务名。普通倒数日也能用这些图标。
- **看费用**　支持 23 种货币和 7 种周期，从每周到每三年。切换卡片右上角的币种只影响统计，清单仍显示各币种的订阅。未来 30 天含今天，手动续费只计下一期。月均、年均按周期折算，周付按每年 52 期估算。
- **记续费**　手动续费到期后会显示逾期，点「已续费」并确认后只顺延一期。自动续费在日期过去后滚动到下一期。拾日不会付款、取消服务或读取账单。归档后停止计算和提醒。

## 桌面上的六个日子

![Android 17 模拟器实拍，2×2 中文和英文六行倒数日清单，繁體中文歷史上的今天。Six-row countdown widgets and On This Day](docs/widgets.png)

长按桌面空白处，打开「小组件」，搜索「拾日」并拖到桌面。在「设置 → 桌面小组件」里可以重新配置每一张卡。

| 小组件 | 尺寸 | 用法 |
| --- | --- | --- |
| 单日卡 | 1×1、2×1、2×2、4×2 | 显示指定日子的天数，跟随插画或相册封面 |
| 日子清单 | 2×2、4×2 | 自选日子与顺序，每屏 4、5 或 6 行，超出可滚动，点一行看详情 |
| 历史上的今天 | 2×2、4×2 | 每日自动换新，宽幅支持滚动阅读 |

新建 2×2 清单默认六行。打开「设置 → 桌面小组件」，选择一张清单，点「外观」试用三种样式。原来的双色分栏、背景图、纯色和渐变色也可以继续用。

- **逐行封面**　每行独立配色，用渐变小图显示这个日子的插画或相册照片。
- **一体玻璃**　共用一块半透明面板，每行保留自己的小图。玻璃高光在本机绘制，应用不读取壁纸。
- **极简透明**　只保留标题与天数。可以分别调节文字和数字颜色。

针对三星 One UI 等圆角桌面，清单会在四周预留空间。若桌面仍有裁切，可在「外观 → 清单布局」增加留白，或调整行间距、封面宽度和圆角。桌面最终尺寸与裁切由启动器决定。日子名称较长时，可在「编辑日子 → 桌面简称」单独设置小组件标题，通知和应用内保留全名。

## 日历与提醒

- **倒数与正数**　按自然日显示还剩多少天、今天或已经过去多少天。支持置顶、分类、搜索、归档和日期计算。
- **生日与节日**　支持公历、农历、按周／月／年重复。每个日子可在当天及提前 1、2、3、7、14、30 天中多选，按手机本地时间提醒。保存前可查看下次提醒。若重复日子的提前提醒已错过，而当天提醒时间还没到，可选择仅这一次当天提醒。首次使用提醒请允许通知，系统省电可能延后送达。
- **封面与图标**　内置 271 张插画、60 枚通用图标和 185 枚服务图标，也可以从系统相册选图。
- **历史上的今天**　在日历里点选任意日期，按事件、诞辰或逝世浏览。简繁中文共用 13,953 条内容，英文另有 14,140 条，均覆盖 2 月 29 日。

![拾日三语界面，逐行封面设置、English holiday calendars 与繁體中文日曆](docs/languages.png)

「设置 → 语言」提供简体中文、繁體中文和 English。两种中文沿用原有节日。选择 English 时会弹出四个选项，之后也可在 **Settings → Holidays** 切换。

| 节日方案 | Calendar | 规则 |
| --- | --- | --- |
| 保留中国节日 | Keep Chinese holidays | 24 个传统及常用节日，含农历和节气 |
| 西方基督教 | Western Christian | 8 个节日，采用西方复活节算法 |
| 东正教 | Eastern Orthodox | 8 个节日，采用儒略历传统和东正教逾越节算法 |
| 伊斯兰教 | Islamic | 6 个节日，按伊斯兰民用历估算，可能与当地观月日期不同 |

切换只改变内置日历和界面。个人标题、照片、提醒、已保存的节日和小组件手选顺序都会保留。节日用于纪念和提醒，放假安排以当地公告为准。

## 安装、更新与备份

1. 支持 Android 8.0 及以上，请保持 Android 系统 WebView 更新。在[最新正式版](https://github.com/kahomesl/shiri-android/releases/latest)下载 `.apk`，按系统提示安装。
2. 已安装 1.6.0 或更新版本时，点「设置 → 检查更新」。手机能访问 GitHub 即可。下载后由 Android 确认安装。更早版本请先导出备份，再直接覆盖安装。遇到签名不一致时请停止安装，卸载或清除存储会删除本机记录。
3. 日子与相册封面副本存放在手机上。应用仅在主动检查或下载更新、刷新汇率时联网，无广告、无统计服务。更新时会核对下载摘要、包名、版本和签名。
4. **备份位置由你选。**「设置 → 自动备份」默认关闭。建议在手机内部存储的「文档」下新建「拾日备份」。授权后立即备份，之后由 Android 每天调度一次检查，有变化才写入，保留当前目录本次授权下最近 7 份自动备份。省电限制可能推迟执行。也可以随时「导出备份」单独保存。
5. **文件未加密。** 无照片时保存 JSON，含照片时保存 ZIP。选择云盘时，文件可能经该服务自动同步。仅保存在本机的文件无法防止手机丢失，换机前请复制到新设备可访问的位置。
6. 「设置 → 导入备份」可直接选 JSON 或 ZIP。预览后默认只补缺少的日子，可选择覆盖有差异的记录、恢复语言等偏好。订阅、照片和桌面配置随备份保存。换机后请重新添加同尺寸同类型的小组件，选择「备份模板」恢复内容、顺序和样式，并重新授权备份目录。

## English

Shiri counts down to a date or shows how many days have passed. Pin a trip, set an annual lunar birthday reminder or keep a photo from an anniversary on your Android home screen.

- **Install and update.** Download the APK from [GitHub Releases](https://github.com/kahomesl/shiri-android/releases/latest) on Android 8.0 or later. Keep Android System WebView up to date. From version 1.6.0 onward, use **Settings → Check for updates**. Update in place to keep your data. Stop if Android reports a signature mismatch.
- **Service covers.** All 185 services have matching illustrations, including UU Game Booster, UU Remote and an original monthly giving design for UNICEF. Choose an icon for a new subscription to preview its cover. A photo or a manually selected illustration stays in place when you switch icons. Tap the cover, choose **Match service icon** and save to resume automatic matching. Existing covers are left untouched on upgrade.
- **Appearance.** Preview eight accent colors in **Settings → Accent color**. Drag down on a panel header to dismiss it. Turn on **Reduce motion** to skip transitions.
- **Date and time pickers.** Tap the month heading to jump to another month or year. Scroll or tap the two time wheels. Tap **Done** to apply or use Back to cancel. Confirmations and update prompts follow the same theme. Permissions and installation remain under Android control.
- **On This Day.** Open the calendar and search across all dates by name, keyword or year. Tap a result’s date, then go back to resume reading. Bookmarks are included in backups. The two Chinese editions share bookmarks, while English has its own set. Historical data loads locally when you first open the calendar.
- **Widgets.** Long-press the home screen and find Shiri under Widgets. Choose a 1×1, 2×1, 2×2 or 4×2 single date, a 2×2 or 4×2 countdown list, or an On This Day card. Pick the order, individual covers, colors, opacity and text size. Lists fit four to six rows per screen and scroll for more. Version 2.2.0 adds a shared glass panel and a text-only style alongside per-row covers. Use **List layout** to adjust padding, spacing, image width and rounding on launchers such as Samsung One UI. For long names, set a short **Widget title** in the date editor.
- **Languages and holidays.** Go to **设置 → 语言 → English**. Keep Chinese holidays or select Western Christian, Eastern Orthodox (Julian tradition) or Islamic holidays. Islamic dates use civil estimates and may differ from local moon sightings. Change the choice later under **Settings → Holidays**. Simplified and Traditional Chinese keep the original holiday calendar. Personal dates and hand-picked widgets survive the switch.
- **Calendar.** Set weekly, monthly or annual reminders, including annual Chinese lunar dates. Choose any combination of the day itself and 1, 2, 3, 7, 14 or 30 days before, at one local time. Check the next alert before saving. If you missed the advance alert for a recurring date, you can add a one-time alert on the day while it is still ahead. Browse 14,140 English historical entries offline, with separate filters for events, births and deaths. Power saving may delay alerts.
- **Subscriptions.** Tap **Subscriptions** on the home screen to add a plan or convert an existing Gregorian countdown. The same record appears in the countdown list, calendar and selected widgets. Pick from 185 offline service icons including BandwagonHost, RackNerd and VMISS, seven billing cycles and 23 currencies. The summary defaults to a combined CNY estimate. Tap the total to compare the 30-day forecast by currency, or tap the rate date to review and refresh exchange rates. Pickers for currency, billing cycle, category, lunar dates and language follow your theme. The list keeps original prices. The 30-day forecast includes today and only the next manual renewal. Auto-renew advances the date. Manual renewals stay overdue until confirmed. Shiri does not make payments.
- **Backups.** Auto backup is off by default. Select a folder in **Settings → Auto backup** to save immediately. Android schedules a daily check for changes. Shiri keeps the latest seven automatic backups for the current folder grant. Import a JSON or ZIP file to preview changes. By default Shiri only adds missing dates. After moving phones, add a matching widget and choose **Saved layouts** to restore its dates, order and appearance.
- **Privacy.** No ads, analytics or accounts. Dates and photos are local. Shiri contacts GitHub for manual app updates. Refreshing rates requests a public CNY table from jsDelivr or the exchange-api mirror. It sends no subscription information. Account links open in your browser. Backups are unencrypted and may sync if you select a cloud folder.

## Build

源码包含 Java 原生组件和本地 WebView 界面。构建使用 JDK 21、Node.js 20.9+ 和 npm、Android SDK Platform 与 Build Tools、Bash、zip 和 OpenSSL。2.4.9 使用 SDK Platform 37.0 与 Build Tools 37.0.0 构建，目标 API 36，最低 API 26。

Use JDK 21, Node.js 20.9+ with npm, Bash, zip, OpenSSL and the Android SDK. Set `ANDROID_HOME` to the SDK location. The script looks for Platform 37.0 or 37 and Build Tools 37.0.0, with a fallback to 36 and 36.0.0. Override `ANDROID_JAR` or `BUILD_TOOLS` for other paths.

```sh
git clone https://github.com/kahomesl/shiri-android.git
cd shiri-android
npm ci
npm test
./build.sh
```

After editing the service illustrations in `tools/cover-*.cjs`, run `node tools/service-covers.cjs` to regenerate the SVGs and widget colors.

The APK is written to `releases/`. The first build creates a local signing key outside the repository in `~/.local/share/shiri-android`. To choose a different location, set `SHIRI_KEYS_DIR` to a new private directory. Back up your key securely. Self-signed builds cannot replace an official installation. Use a separate device or emulator for development.

自编译版本使用自己的签名，请在独立测试环境安装。不要提交密钥、个人备份或相册文件。应用代码见 [android](android) 和 [web](web)，测试见 [tests](tests)。

## License

自有应用代码采用 [MIT](LICENSE)。第三方库保留原许可，历史文字改编版按 CC BY-SA 4.0 共享，第三方商标归各自权利人所有。详见[来源与许可](NOTICE.md)。

Original app code is MIT licensed. Historical adaptations are CC BY-SA 4.0. See [credits and third-party terms](NOTICE.md) for data sources, library licenses and brand marks. Screenshots use fictional personal dates on an Android 17 emulator.
