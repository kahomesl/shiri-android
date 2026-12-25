# 许可与来源 · Licenses and credits

拾日自有应用代码采用 [MIT 许可](LICENSE)。第三方代码、历史条目与品牌标识分别适用下列条款。发布修改版时，请保留相应的来源和许可说明。

The [MIT license](LICENSE) covers the original Shiri application code. The following components retain their own terms.

## 日历与工具 · Calendar and tools

- [lunar-javascript](https://github.com/6tail/lunar-javascript) 1.7.9 by 6tail is bundled as `web/vendor/lunar.js`. [MIT notice](web/vendor/lunar-LICENSE.txt).
- [PrintNow/TodayInHistory](https://github.com/PrintNow/TodayInHistory) by Chuwen provided source data for Chinese entries. [MIT notice](web/vendor/today-in-history-LICENSE.txt). The underlying Wikipedia text is separately attributed below.
- [OpenCC JS](https://github.com/nk2028/opencc-js) was used offline for the Traditional Chinese adaptation. [sharp](https://github.com/lovell/sharp) generates thumbnails at build time. Neither tool ships in the APK.

## 历史上的今天 · On This Day

历史文字经过选编、删节、改写、分类和排序。各日期在应用内附有来源。简繁体和英文改编条目均按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享。转载或改编这些条目时，请注明作者和来源、附上许可链接、标明修改并遵循相同方式共享要求。

Shiri selects, edits, abridges, categorizes and reorders historical entries. The adaptations are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Preserve attribution and license links, indicate further changes and share adaptations under compatible terms.

- `web/history.js` and `web/history-zh-TW.js` credit Chinese Wikipedia contributors to the corresponding month-and-day articles, including [1月1日](https://zh.wikipedia.org/wiki/1月1日) and [2月29日](https://zh.wikipedia.org/wiki/2月29日), via PrintNow. The Traditional Chinese version also adapts the script and phrasing.
- `web/history-en.js` credits English Wikipedia contributors to the corresponding month-and-day articles, including [January 1](https://en.wikipedia.org/wiki/January_1) and [February 29](https://en.wikipedia.org/wiki/February_29), via [Muffinlabs Today in History](https://history.muffinlabs.com/) ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)). The English collection is selected independently.
- Each key is a month and day. For example, `12-19` maps to [12月19日](https://zh.wikipedia.org/wiki/12月19日) or [December 19](https://en.wikipedia.org/wiki/December_19). The app includes the corresponding source URL for each day.

## 品牌标识 · Brand marks

BandwagonHost、RackNerd 和 VMISS 封面和服务图标中的第三方名称及标识归各自权利人所有，不在 MIT 授权范围内。使用这些封面不代表合作或背书。

The names and marks in `web/art/bandwagon.svg`, `web/art/racknerd.svg` and `web/art/vmiss.svg` belong to their respective owners and are excluded from the MIT grant. Their inclusion implies no affiliation or endorsement.

[订阅图标及逐项来源](docs/brands/README.md) 使用 Simple Icons、Lobe Icons、SVGLOGO、HD-Icons、SVGL、TheSVG、服务官网及现有封面中的标志。这些标志也出现在对应的服务封面中。服务名称和图标仅用于识别，归各自权利人所有，不表示官方授权或推荐。

[Subscription icons and individual credits](docs/brands/README.md) include marks from Simple Icons, Lobe Icons, SVGLOGO, HD-Icons, SVGL, TheSVG, service websites and existing covers. The same marks also appear on the matching service covers. Service names and marks are used solely for identification and belong to their respective owners. Their inclusion implies no affiliation or endorsement.

## 汇率与月捐图标 · Exchange rates and monthly giving

人民币折算使用 [exchange-api](https://github.com/fawazahmed0/exchange-api) 的 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 数据。离线快照摘自 2026-12-20 的人民币报价。手动刷新从 [jsDelivr](https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/cny.min.json) 或[备用地址](https://latest.currency-api.pages.dev/v1/currencies/cny.min.json)获取整张汇率表。应用只在本机折算和缓存支持的币种，参考估算不含支付渠道手续费。

“联合国儿童基金会月捐”的图标与插画由拾日独立设计，仅用来标记个人记录。拾日与联合国儿童基金会无隶属关系，亦未获其背书。

CNY estimates use CC0 data from exchange-api. The bundled snapshot is dated December 20, 2026. Manual refresh requests the public rate table. Estimates exclude payment fees. The monthly giving icon and illustration are original artwork for personal records and imply no affiliation with or endorsement by UNICEF.
