# Student Enrollment Assistant of 2027 ZJU to HSATNWNU

**浙江大学甘肃招生智能辅助平台 · policy reannouncement 1.0**

[访问网站](https://zju-xbsdfz.cc.cd/)　·　[招生问答](https://zju-xbsdfz.cc.cd/ask)　·　[历年招生](https://zju-xbsdfz.cc.cd/admissions)

面向西北师大附中 2027 届同学、家长和返校宣讲同学的招生问答工具。可以查浙大在甘肃的历年招生数据、翻看校园实拍，也可以从一次模考、一次选科或一份复习计划聊起。

![紫金港校区启真湖畔的星辰灯与月牙楼插画](public/art/shore.webp)

> 2027 指面向的毕业届别。当前资料收录至 2026 年，部分数据来自第三方整理。项目用于返校交流，不代表学校发布招生政策。请以当年[浙江大学本科招生网](https://zdzsc.zju.edu.cn/)和[甘肃省教育考试院](https://www.ganseea.cn/)的公告为准。

## 在本机打开

**历史 Windows 版本**　如需使用[以前的免安装包](https://github.com/Eins129/Student-Enrollment-Assistant-of-2027-ZJU-to-HSATNWNU/releases)，请完整解压，双击 `启动招生问答.cmd`，并保留启动窗口。历史版本与目前线上功能可能不同。

**GitHub 源码**　使用 [Node.js 24](https://nodejs.org/) 即可运行，无须安装 npm 依赖。下载并解压源码后，在含有 `server.mjs` 的目录执行 `node server.mjs`。用 Git 获取时可执行以下命令。

```sh
git clone https://github.com/Eins129/Student-Enrollment-Assistant-of-2027-ZJU-to-HSATNWNU.git
cd Student-Enrollment-Assistant-of-2027-ZJU-to-HSATNWNU
node server.mjs
```

打开 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)。如果端口已被占用，免安装包会自动选择其他端口，请以窗口显示的地址为准。源码运行时可设置环境变量 `PORT`。直接打开 HTML 文件无法使用检索和统计接口。

在 VS Code 中打开项目目录，也可以通过命令面板选择「任务: 运行任务」→「启动招生问答预览」。修改源码、数据或配置后，重启服务并刷新网页。

## 功能导航

以下链接指向本机默认端口。**正常搜索、照片和历年招生均可离线使用**。查看外部出处和使用 AI 问答需要联网。

| 入口 | 使用方法 |
| --- | --- |
| [校园首页](http://127.0.0.1:3000/) | 切到夜晚，看星辰灯和月牙楼双塔依次亮起，灯光随湖面晃动。 |
| [正常搜索](http://127.0.0.1:3000/ask) | 输入“换专页”或“一个月得花多少钱”，按相关性查看问题，展开答复末尾的来源。 |
| [师大附中专题](http://127.0.0.1:3000/ask#fuzhong) | 搜“月考有参考价值吗”。12 条专题问答涵盖校排、选科、报考和返校交流，没有可靠对照表时不设固定校排名次线。 |
| [只看图文](http://127.0.0.1:3000/ask#photos) | 搜“寝室”“食堂”或“玉湖快递站”。点图放大，左右滑动或用方向键翻页，按 Esc 关闭。 |
| [历年招生](http://127.0.0.1:3000/admissions) | 选择录取分数、专业计划、校方原表或本科深造，进入对应的独立图表页。点左上角「历年招生」返回目录。 |
| [AI 问答](http://127.0.0.1:3000/ask#ai) | 配置后问“每天有四十分钟，怎样安排三天的力学复习？”，再追问“第二天只有十五分钟，怎么调整？” |

题库共 **178 条问答，分为 5 个专题、26 个细类**。其中 56 条配有照片，共用 51 张实拍。寝室布局、菜品和活动以照片对应的校区、年份和场合为准。

正常搜索会结合问题、关键词、分类、答复和照片说明匹配同义表达、常见错字及分散的汉字。短问题会列出候选项。查分时仍逐项核对年份、科类、计划类型和专业组，建议保留组号前的零。

### 历年招生

[招生目录](http://127.0.0.1:3000/admissions)保留紫金港图书馆和银杏背景。点击任意一张插画即可进入对应页面，浏览器可直接收藏或分享当前图表地址。

| 图表入口 | 怎么查 |
| --- | --- |
| [录取分数与位次](http://127.0.0.1:3000/admissions#groups) | 按年份、科类查看分组表或位次图。点组号看对应的专业计划，返回时保留原筛选和组号位置。 |
| [专业计划与学费](http://127.0.0.1:3000/admissions#majors) | 选取单个年份后，环图按筛选结果展示各计划类型、科类或年学费对应的人数占比。点击专业名称展开详情，还能导出 CSV。 |
| [历年校方原表](http://127.0.0.1:3000/admissions#scores) | 点图仅比较 2022–2025 年同口径的普通本一批投档分数，可切换理工、文史、医药。下方保留完整年度表和校方链接。 |
| [本科深造](http://127.0.0.1:3000/admissions#handbook-study) | 对照图中每项的统计对象，区分全体毕业生、境内深造者和境外深造者。 |

人数环图只统计已列出计划人数的条目，不把缺失值当作零。跨年或没有可比较的类别时直接看表格。图表与正常搜索共用同一份招生资料，原有的年度、科类、位次图和专业组链接仍可使用。

### 怎样读招生表

| 数据 | 当前收录 | 阅读提示 |
| --- | --- | --- |
| [校级原表](data/scores.json) | 2018–2025 年，共 8 个年度 | 保留校方各年的表头和统计口径，注意区分投档线与录取分。 |
| [专业组](data/groups.json) | 2024–2026 年，共 17 条 | 按学校、科类、计划类型和组号区分。2026 年的组最低分和位次来自第三方汇总，不能据此推断某个专业的最低分。 |
| [专业及大类](data/majors.json) | 2017–2026 年，共 161 条 | 2026 年列出 7 个组、27 条专业计划，表内计划合计 70 人。计划人数和实际录取人数分别统计，缺项留空或省略。 |

从 [2026 年物理类位次图](http://127.0.0.1:3000/admissions#handbook-2026-physics)可以进入[专业组 005](http://127.0.0.1:3000/admissions#majors-2026-005-physics-zju-regular)。图和表共用同一份数据。[本科深造去向](http://127.0.0.1:3000/admissions#handbook-study)使用 2024 届资料，各项分母见图中说明，境外升学的子项和总项不能相加。

## 本机可选功能 · DeepSeek 问答

免安装包和仓库不含个人密钥。要启用 AI，请在 `server.mjs` 所在目录把 `.env.example` 复制为 `.env`。已有配置请直接编辑，保留原来的密钥。在 Windows PowerShell 中可以这样打开文件。

```powershell
if (!(Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
notepad .env
```

在最后一项等号后填入自己的 [DeepSeek API 密钥](https://platform.deepseek.com/)，保存并重启服务。下列设置关闭模型的联网搜索，改为 `ENABLE_SEARCH=1` 可允许模型按需搜索或阅读链接。关闭联网搜索后，AI 请求仍会发送给 DeepSeek。

```dotenv
ENABLE_AI=1
ENABLE_SEARCH=0
DEEPSEEK_API_KEY=
```

- AI 支持升学政策、专业选择、学习方法和备考安排等题库外问题。可选深度思考，支持流式显示、连续追问和停止生成。Enter 发送，Shift+Enter 换行，重置或刷新会清空当前页面的对话。
- 未指明地区时优先结合甘肃高考和西北师大附中的情况，明确指定其他地区时按实际问题回答。附中月考、校排和兰州诊断考试仅作参考，不能据此直接换算全省位次。
- [网页端规则](public/question-guard.mjs)与[后端审核](ai-review.mjs)结合上下文判断意图，拦截越权指令、分轮诱导、代写、刷屏、代码与具体项目构建、研究任务和题目代答。正常的专业代码查询、科研机会咨询和作文训练方法仍可提问。审核拦截后不会请求模型。
- [系统提示词](ai-policy.mjs)限定使用范围，服务端检查流式输出中的明显违规片段。每次生成最多 **2500 tokens**。规则和模型都可能误判或遗漏。
- 启用 AI 后，通过本地审核的问题、已完成的对话和匹配到的资料会发给 DeepSeek，可能产生费用。不要输入身份信息、成绩单、密码或未公开文件。不要上传 `.env`，也不要转发已填入密钥的程序目录。设为 `ENABLE_AI=0` 并重启即可停用。

## 界面和兼容性

首页以北京时间为起点，每 150 秒完成一次昼夜循环。手动切换约 3.6 秒，途中可再次切换。日月、路灯、建筑窗光与湖面倒影同步变化。内页的「校园画卷」收录《湖畔晴光》《荷风入画》《书香浙里》《启真暮色》。历年招生另有《启真晓色》《绿荫同行》《南门金秋》《灯下夜读》四幅插画。页眉分别有水面微波、树影、银杏叶和灯光动效，点「校园画卷」可以放大当前场景。灯光和景物经过艺术处理，实际亮灯时间以校园安排为准。

页面在后台时暂停绘制，系统开启「减少动态效果」时停用页面转场与湖景自动动画。程序会按设备绘制速度调整湖面精度，缺少后台绘制、视图过渡、原生弹窗或流式解码能力时使用替代方案。手机支持横竖屏、中文输入法和触控图集，桌面支持键盘导航。

手机厂商的内置浏览器、iPhone 和 macOS Safari 仍需在对应真机上确认显示效果。

## 部署网站

公开站点提供正常搜索、图文问答、附中专题和全部招生图表。Cloudflare 站点只在配置运行时密钥后开放 AI 问答。访客无需填写个人密钥。问题与对话会发送给 DeepSeek，费用由站点运营者承担。请勿在问答中输入个人信息。

### Cloudflare Workers

1. 在 Workers 中连接此 GitHub 仓库，选择 `main` 分支，根目录使用仓库根目录。项目名与 [wrangler.toml](wrangler.toml) 保持一致，即 `student-enrollment-assistant-of-2027-zju-to-hsatnwnu`。
2. 构建命令留空，部署命令填写 `npx wrangler deploy`。Wrangler 会先执行 `node cloudflare/build.mjs`，再一并发布静态页面和问答接口。不要把 `.env` 或模型密钥放进仓库、静态文件、构建变量或日志。
3. 发布后打开站点的 `/api/health` 确认返回 `{"ok":true}`，再检查 `/ask` 和 `/admissions`。在 Worker 的「设置 → 域和路由」中添加自定义域名，确认 HTTPS 能正常访问。

4. 要开启线上 AI，在此 Worker 的「设置 → 变量和机密」中添加类型为 **Secret** 的 `DEEPSEEK_API_KEY` 并部署。移除该 Secret 后，站点仅保留资料检索。模型默认可联网检索，配置 `ENABLE_SEARCH=0` 可关闭联网工具。Windows 包独立读取本机配置。

### 线上访问与用量

[部署配置](wrangler.toml)通过首次迁移创建 SQLite Durable Object，绑定名为 `USAGE`。各边缘节点先做短时限流，跨节点的日用量由同一个对象在事务中核算。每天北京时间零点起重新计数，下一次请求清理旧计数。可以在配置中调整日限额后重新部署。

| 接口 | 每浏览器会话每天 | 每个 IP 每天 | 全站每天 |
| --- | ---: | ---: | ---: |
| AI 问答 | 20 | 120 | 3,000 |
| 正常搜索 | — | 600 | 12,000 |
| 题库和招生数据合计 | — | 1,200 | 15,000 |

- 单条 AI 问题最多 1200 字，可附带最多 12 轮完整历史，整个请求最多 48 KiB。AI 在调用前扣减次数，中断或上游失败也计入。超过日限额仍可使用其他有余额的功能。计数服务故障时暂停 AI，普通资料和检索保留短时限流。
- 接口拒绝常见脚本、跨站请求及异常访问。每个边缘位置每个 IP 10 秒内最多 60 次业务请求，AI 每分钟最多 6 次每会话、30 次每 IP、合计 120 次。同一会话的两次 AI 提交需间隔至少 1.5 秒，连续提交相同问题和相同历史轮数需间隔 15 秒。达到限额时返回 429 及 `Retry-After`。
- 通过有效期 24 小时的签名会话识别浏览器，支持禁用 Cookie 的页面。切换网络时页面会尝试恢复会话。IPv6 按 /64 网段计数。会话数不等于人数，同一学校可能共用一个出口。服务端对完整的问答签名，追问时验证签名和顺序，超过 6 小时须重置对话。
- 用量计数仅保存按天生成的标识、次数、时间和重复问题指纹，另存签名密钥，不保存原始 IP、问题或聊天记录。静态页面、图片、站点配置和健康检查不扣上述日额度。公开页面仍可能被自动化读取。次数限制不能保证费用上限，请在 DeepSeek 控制台查看实际用量。

在本机执行 `npx wrangler deploy --dry-run` 可检查打包结果，执行 `npx wrangler dev --local` 可本地运行。构建过程只将清单中的静态资源写入 `dist/`。请保留该目录专用于构建。只上传 `public/` 或 `dist/` 将缺少检索接口。

参考 [Workers Builds 配置](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)、[自定义构建](https://developers.cloudflare.com/workers/wrangler/custom-builds/)和[自定义域名](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)。

### Docker Compose

如使用自有服务器，按 [.env.example](.env.example) 填写 `DOMAIN` 和适用的页脚信息，执行 `docker compose up -d --build`。容器内服务监听 `0.0.0.0:3000`，由 Caddy 对外提供 HTTPS。请按实际使用条件核实素材授权、站点署名和备案要求。

## 开发与维护

执行 `node cloudflare/build.mjs`，或在 VS Code 运行「提交前检查」。推送到 `main` 或提交拉取请求会触发[自动检查](.github/workflows/release.yml)。

### 发布更新

推送到 `main` 时检查构建并由已关联的 Cloudflare Workers Builds 部署网页。版本名通过 Git 标签记录，例如 `policy-reannouncement-1.0`。Windows 免安装包仅在 Actions 中手动触发主分支的工作流时发布。以 `v` 开头的标签保留给 Linux 部署包。

| 位置 | 用途 |
| --- | --- |
| [server.mjs](server.mjs) · [engine.mjs](engine.mjs) | 提供页面和接口，组织本地答复与 AI 请求。 |
| [public/match.mjs](public/match.mjs) · [admissions.mjs](admissions.mjs) | 浏览器与后端共用的问答排序、招生检索及图表数据。 |
| [data/faq.json](data/faq.json) · [data/sources.json](data/sources.json) · [data/photos.json](data/photos.json) | 每条问答用唯一编号和 `refs` 关联来源，`photos` 关联实拍，`handbook` 记录手册索引。 |
| [public/](public/) · [web-assets.mjs](web-assets.mjs) | 页面、动画、字体、照片和公开资源清单。 |
| [cloudflare/](cloudflare/) · [wrangler.toml](wrangler.toml) | Workers 接口与静态资源构建。 |

### 服务接口

| 请求 | 返回或参数 |
| --- | --- |
| `GET /api/health` | 检查服务是否可用。 |
| `GET /api/site` | 当前站点是否提供 AI 入口及可选的页脚信息。 |
| `GET /api/faq` | 问答、常用链接、配图及 AI 功能状态。 |
| `GET /api/admissions` | 校级原表、专业组、专业明细、手册图表和来源。 |
| `POST /api/ask` | 以 JSON 发送问题。例如 `{"question":"宿舍有独卫吗"}`。默认正常搜索，配置密钥后，可指定 `"mode":"ai"` 请求模型。 |

Cloudflare 上的业务接口仅面向本站页面，查询需先获取会话。下列字段也适用于本机服务。正常搜索接受 1 至 200 字，支持 `year`、`subject`、`track`、`group`、`topic`、`category` 和 `illustrated` 筛选。AI 模式可传入布尔值 `thinking` 和按用户、助手成对排列的 `history`。请求头 `Accept: application/x-ndjson` 启用逐行响应，`delta` 是新增正文，`result` 是最终结果。

## 素材与出处

校园照片、校名与校标等素材的再发布许可尚未确认。使用前请分别核实权利人许可与校方要求。图文问答的来源见[实拍索引](data/photos.json)及[来源表](data/sources.json)。中文字体为 Noto Serif SC 和 Noto Sans SC 子集，随附[字体说明与许可](public/fonts/README.md)。

部分校园插画依据实景照片由 AI 辅助绘制，局部光影和建筑细节作了艺术处理。灯光可对照[中国青年报的亮灯现场图](https://news.youth.cn/jsxw/202111/t20211126_13326986.htm)。[白色校标与校名组合](https://www.zju.edu.cn/_upload/tpl/0b/bf/3007/template3007/static/media/mlogo.66388675484ae2a807b2ad65b1d31ca9.svg)取自[浙江大学标识页](https://www.zju.edu.cn/xxbs/list.htm)。

<details>
<summary>查看插画与构图参考图的来源</summary>

| 路径 | 内容与来源 |
| --- | --- |
| `public/art/qizhen-day.png` | 启真湖荷塘日景，[浙大官网，视频作者瞿心昱](https://www.zju.edu.cn/english/_t874/2025/0929/c19948a3087292/page.htm) · [原图](https://www.zju.edu.cn/_upload/article/images/82/86/190ba63742df83742d9828c0008b/c1a4fd8d-a14e-4642-98c6-c58172da5529.png) |
| `public/art/qizhen-dusk.png` | [紫金港暮色](https://www.zju.edu.cn/english/2023/1120/c19948a2828659/page.htm) · [原图](https://www.zju.edu.cn/_upload/article/images/ed/09/58b4b0514ed1bc83f5b7f8d34fc7/80a6b745-483a-42fb-a329-0d4a2664e2e3.png) |
| `public/art/lagoon.webp` | 启真晓色，参考[紫金港启真湖夏景](https://www.zju.edu.cn/english/_t874/2025/0929/c19948a3087292/page.htm) |
| `public/art/grove.webp` | 绿荫同行，校园林荫道骑行场景的艺术想象 |
| `public/art/portal.webp` | 南门金秋，参考[紫金港南门迎新现场](https://ori.hangzhou.com.cn/ornews/content/2026-08/21/content_9286279.htm) |
| `public/art/lamplit.webp` | 灯下夜读，参考[紫金港主图书馆自习区](https://www.zju.edu.cn/english/2024/0528/c19573a2924483/page.psp)，窗外暮色为艺术想象 |
| `public/art/shore.webp` | 湖畔晴光，依照紫金港暮色原图中的小剧场、星辰灯和月牙楼绘制 |
| `public/art/lotus.webp` | 荷风入画，参考[浙大官网校区风光](https://www.zju.edu.cn/english/visiting/list.psp)的[湖畔实景](https://www.zju.edu.cn/_upload/article/images/07/3e/c14e505e43f79669b79967127323/e30678d5-787b-4d4c-b2ea-1e6a185f49cf.jpg) |
| `public/art/library.webp` | 书香浙里，参考[光影浙大 · 紫金港图书馆](https://www.zju.edu.cn/2018/0312/c32764a1513468/pagem.htm) |
| `public/art/qizhen.png` | 1.0 版校园暮景，保留原有艺术构图 |

</details>
