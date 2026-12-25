# 浙江大学甘肃招生智能辅助平台实施指南

2026 年 12 月 25 日　｜　问题库精调1.0　｜　适用于组内开发、资料复核和上线筹备

**第一次演示只需一台电脑。** 先让组员能在家长回访时迅速查到答复和出处。公开网页使用审核通过的内容。等主办方明确对外 AI 服务的登记、标识和审核安排后，再考虑将自由问答开放给家长。

## 一　先在本机演示

1. 安装 [Node.js](https://nodejs.org/zh-cn/download) 24 LTS 的最新补丁版。项目使用 Node 自带模块，无须安装 npm 依赖。用 Windows 文件资源管理器解压 ZIP，进入能看见 `server.mjs` 的 `gs-faq` 文件夹，右键选择“在终端中打开”。
2. 在 PowerShell 依次执行以下命令。首行应显示 v24.x，第二行运行离线测试，第三行启动网站。

```powershell
node --version
node --test
node server.mjs
```

3. 在浏览器访问 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)。保留终端窗口。按 Ctrl+C 停止。端口冲突时在启动前执行 `$env:PORT = '3100'`，浏览器端口同步改为 3100。修改资料后重启服务并刷新网页。
4. 依次输入下面的例子，再试“专业与培养”分类、折叠问题、复制答复与来源。复制内容中的演示标识请保留。只使用模拟问题。

| 家长问法 | 通过标准 |
| --- | --- |
| 2025 年浙大在甘肃投档线是多少？ | 给出原表三列、来源、发布日期，标明投档性质 |
| 2025 年甘肃本科批分数线是多少？ | 区分省控线和浙大投档线 |
| 2025 年浙大在甘肃录取分数线是多少？ | 不把投档线当作录取分 |
| 2027 年甘肃物理类国家专项投档线？ | 提醒补专业组。填完仍缺记录时，给出官方入口 |
| 2026 年浙大强基能转专业吗？ | 返回当年简章的规定，附原文链接 |
| 我们学校年级前十能稳上吗？ | 解释年级名次的局限，避免承诺 |
| 每月生活费如何估算？ | 说明怎样分项计算。也可以问“平时一个月得花多少钱” |
| 孩子说最近压力大怎么办？ | 提供固定的支持性建议和求助方向，不做诊断 |

本版有 175 条问答，按在甘招生、专业与培养、高中备考、择校与校园、师大附中分为五组，共 26 个细分类。每条答复都有来源链接。备考案例来自具名学生的公开分享，具体练习步骤供同学参考。原问题合集中的“焚绝分享”指向不明确，未以此名义编写内容。资料状态均为组内草稿。

打开[历年招生页](http://127.0.0.1:3000/admissions)可对照 2018—2025 年校级分数、2024—2026 年的 17 条专业组记录和 2017—2026 年的 161 条专业明细。按年份、科类、计划和招生单位筛选后，可下载包含来源的 CSV。按“全部”检索专业名可跨年查看。

2026 年共整理 7 个专业组、27 条专业计划，合计 70 人，含医学院口腔医学 2 人。计划数按招生大类或单列专业统计。点组号能定位对应的专业，展开行可查看大类包含的方向、学制、学费和来源。组最低分及位次来自第三方汇总，单独列在校方历年原表之外，请勿用组最低分代替具体专业录取分。

正常搜索支持“宿舍有独卫吗”“一顿饭多少钱”“2026 年浙大甘肃录取分数线”“2025 年图灵班最低分及位次”“2026 年国家专项智慧能源招几人”“高校专项需要校测吗”“一模没考好”等问法。年份与筛选条件冲突时请先核对条件。备考和专业问答可以在输入时预览，提交分数、计划等查询后返回相应数据行和表格入口。

## 二　与负责老师确认公开范围

可以把下面这段作为组内立项说明。

> 拟建设甘肃招生咨询问答页，供回访人员检索，也可在审核后提供给家长。第一版只呈现经复核的公开资料、查询路径与咨询渠道。组内另测 DeepSeek 多轮问答和联网检索。请确定主办单位、网站名称和域名、是否可使用校外服务器及 GitHub、内容终审人、纠错联系人和后续维护人。

| 场景 | 实施方式 | 上线条件 |
| --- | --- | --- |
| 个人开发或给组员演示 | 本机回环地址、线下展示或屏幕共享 | 不对公网开放。多人组内使用另走获批内网和身份验证 |
| 由学校承载 | 请主办单位询问网站群能否增加 FAQ 专题、能否对接独立后端 | 走学校申请流程，确认域名、接口和安全审查。静态栏目也可直接发布核准问答 |
| 阿里云内地 ECS 加自备域名 | 主办单位确定后核对域名权属、主体、接入商和校内备案 | 先完成适用的 ICP 备案或接入，开通后 30 日内办理公安联网备案。免费、群内分享、密码页面均不可作为当然豁免依据 |
| 对外即时生成答案 | 由主办单位联系属地网信部门确认应用登记和其他适用手续 | 展示模型和适用编号，落实生成内容标识、投诉纠错、审核与停用机制，确认后再上线 |

浙大《网络与信息安全管理办法》第十二至十五条涉及校名、校外部署和内容审核。未经许可不能冠“浙江大学”“浙大”等名义开通公众信息服务系统。校内单位校外建系统需要向信息技术中心备案，涉及学校基础数据、师生员工个人信息或敏感信息的系统不得部署在校外。可以先申请校内资源，确定允许校外建站再付费购买。香港或海外节点按阿里云说明无需内地 ICP 备案，校方要求、公安联网备案的适用性及数据处理义务仍需确认。

- 学校依据及办理入口见[网络与信息安全管理办法](https://itc.zju.edu.cn/2017/0930/c50213a2508335/page.htm)、[网站群管理平台](https://its.zju.edu.cn/_s146/90708/list.psp)和[人工智能数字新底座](https://itc.zju.edu.cn/2026/0324/c90616a3143728/page.htm)。学校曾有[浙大爱丁堡大学联合学院招生机器人公测](https://zje.zju.edu.cn/2024/0509/c76666a2912784/page.htm)，可以咨询其审核和维护经验。
- 公开发布依据见[教育部 2026 年普通高校招生工作通知第 10 项](https://hudong.moe.gov.cn/srcsite/A15/moe_776/s3258/202601/t20260121_1427110.html)、[工信部非经营性互联网信息服务备案管理办法第五条](https://wap.miit.gov.cn/gyhxxhb/jgsj/cyzcyfgs/bmgz/xxtxl/art/2024/art_84a0cfa0ebd049bbbe751dca9a008e56.html)和[阿里云备案及后续要求](https://help.aliyun.com/zh/icp-filing/basic-icp-service/user-guide/icp-filing-application-overview)。
- 公开 AI 服务依据见[生成式人工智能服务管理暂行办法](https://www.cac.gov.cn/2023-07/13/c_1690898327029107.htm)、[网信办关于模型备案与应用登记的公告](https://www.cac.gov.cn/2026-11/20/c_1796918603542950.htm)和[生成合成内容标识办法](https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm)。主办单位应核对上线时的最新办理口径。

## 三　按家长问题建立资料库

### 获取原始材料

先将下表分给组员，每份材料安排一人摘录、一人对照原文。把允许留存的原件和截图保存在学校批准的存储空间。建议按“招生年度 / 发布单位 / 文件名”归档，记录原网页、发布日期、访问日期、页码或表格行、复核记录号。网站用简短摘录与链接，尽量不整页转载。

| 优先级 | 家长需要的信息 | 首选入口与整理方法 |
| --- | --- | --- |
| 1 | 甘肃各年分数 | [浙大历年分数](https://zdzsc.zju.edu.cn/87260/list.htm)逐年打开，抄原列名和甘肃行。专业组数据另向省考试院公开资料或招生办核实 |
| 1 | 招生计划、选科、代码、专业组 | [甘肃省教育考试院](https://www.ganseea.cn/)公布的当年招生专业目录和计划。开放期进入考生服务平台，查[志愿填报辅助平台](https://zwfw.gansu.gov.cn/jingtai/zczx/tzgg/art/2026/art_e18b44ed4abc4e228627ed4d39a5f2dc.html)。[浙大校级专业目录](https://zdzsc.zju.edu.cn/2026/0613/c87242a3178523/page.htm)为图片，识别后人工复查，它不能证明对甘肃有名额 |
| 1 | 录取结果、投档动态 | [2026 年甘肃录取查询公告示例](https://zwfw.gansu.gov.cn/anning/zwzx/zxgg/art/2026/art_ed9f6606eb834f80bb3bbd8697be858e.html)。只做查询指引，考生本人登录。平台有开放期 |
| 1 | 强基、专项、转专业 | [招生网首页](https://zdzsc.zju.edu.cn/)查当年章程与专项简章，[强基历年简章](https://zdzsc.zju.edu.cn/qjjh2/list.htm)、[本科生院](https://bksy.zju.edu.cn/)和目标学院查对应年级规则。以[历史学院细则](https://ls.zju.edu.cn/2025/0709/c65176a3068714/page.htm)为例，学院要求不能推广到全校 |
| 2 | 卓工、图灵、混合、求是科学等 | [竺可桢学院介绍](https://zdzsc.zju.edu.cn/zkzxy_91507/list.htm)与[往年答考生问](https://zdzsc.zju.edu.cn/2024/0621/c87334a2937730/page.htm)作索引。分开整理高考直接招生、入校后选拔、培养方向 |
| 2 | 保研、薪酬、就业、选调 | 查当届推免公示、就业质量报告、当年招录机关的公告和职位表。写明统计对象、分母和学历。只有推荐名单或个别学生薪资时不计算整体比例或平均值 |
| 3 | 择校、生活、学习、情绪 | [校园生活](https://zdzsc.zju.edu.cn/87257/list.htm)作入口。邀请在读同学整理分校区预算，标注个人经验。心理问题只保留经审核的支持与求助指引 |
| 持续 | 缺资料、条件特殊、规则冲突 | [浙大招生办及各地咨询渠道](https://zdzsc.zju.edu.cn/87261/list.htm)。按年度核验渠道有效性，避免长期公布个人手机号 |

### 三条已经核对的资料

| 数据年 | 原表理工 | 原表文史 | 原表医药 | 正式来源及发布日期 |
| --- | ---: | ---: | ---: | --- |
| 2023 | 635 | 615 | 635 | [投档表，2024-06-06](https://zdzsc.zju.edu.cn/2024/0612/c87260a2932198/page.htm) |
| 2024 | 670 | 640 | 663 | [投档表，2025-06-18](https://zdzsc.zju.edu.cn/2025/0618/c87260a3062845/page.htm) |
| 2025 | 656 | 636 | 640 | [投档表，2026-06-17](https://zdzsc.zju.edu.cn/2026/0617/c87260a3179915/page.htm) |

以上三年为浙江大学各省份普通本一批投档分数线的甘肃行。保留学校原始分类，具体以考试院为准。不要将“理工/文史”机械改为某一个物理组或历史组，不据此推算专业录取分、录取位次、明年分数或录取概率。

### 实际修改哪些文件

用 VS Code 打开项目目录，按下面的顺序维护 JSON。所有资料都是 UTF-8。注意保留英文双引号与逗号，末项后不加逗号。

[历年招生](http://127.0.0.1:3000/admissions)通过 `GET /api/admissions` 与正常搜索共用审核后的可见范围。

- `data/groups.json` 汇总第三方资料中的专业组最低分和位次。校级原表、专业组最低分、分专业最低分分开展示。
- `data/majors.json` 按专业或招生大类逐行收录。人数分为 `plan`（招生计划）和 `admitted`（实际录取），`group` 与 `majorCode` 保留原始代码。表格合计只含列出的条目，不推算全省最终录取总数。部分年份的行仅含计划或成绩。缺失字段直接省略。
- 每行保留 `source`。某一字段采用其他出处时使用相应的 `planSource`、`admittedSource` 等编号。来源链接包含公开 CSV 和 Excel，按甘肃、学校和专业查阅。具体专业数据由百度高考、GaokaoCompass、洛沃数据等公开资料整理。各年位次采用明细来源中的数字，需对照相应年度的一分一段表复核。

1. `data/sources.json` 是来源字典。新增唯一来源编号，如 `gsPlan2027`，值为含 `title` 和 `url` 的对象。网页只展示你维护的链接。加入前核验主办机构、正文、适用年度和公开权限。
2. `data/faq.json` 每条一个意图。复制相似条目，换唯一 `id`，写一个标准问法、三至五个家长常用短语、一段可照读的答复、来源编号数组 `refs`。`fixed` 表示固定答复，`manual` 表示人工协助，`draftable` 标记经验类条目。这些标记用于本地资料管理，不限定 AI 问答范围。需要特殊处理的规则还要更新 `engine.mjs` 和测试。
3. `data/scores.json` 保存校方发布的投档线和录取情况原表，一年一行。`year` 是招生年，`published` 是网页发布日期。遇到新表头换一套映射，不能把新数据硬填旧列。
4. `data/records.json` 预留官方专业组精确口径。初始为空数组。支持的指标为 `投档线`、`录取分`、`计划人数`，一项一行。下方仅展示字段，空值须用获准公开的真实数据补齐后再放入文件，禁止直接把模板当数据。
5. `data/policies.json` 演示按年份查“强基转专业”，以[2026 年强基简章](https://zdzsc.zju.edu.cn/2026/0412/c87276a3150289/page.htm)为例。可复制添加其他年份。新增其他主题还需配置匹配规则。
6. 每条由拟稿人写 `"status":"draft"`。复核人对照原文后，填 `review` 为可追溯、非个人的审核单号，`validUntil` 为下一次必须复核的日期（YYYY-MM-DD，北京时间），再设 `"status":"approved"`。撤回设为 `retired`。公开模式会过滤草稿、无审核号和过期条目。程序只检查字段，真实审批记录保存在组内。

```json
{
  "province": "甘肃", "year": null, "institution": "浙江大学", "code": "",
  "batch": "", "subject": "", "track": "", "group": "",
  "metric": "", "value": null, "source": "", "locator": "",
  "published": "", "remark": "", "status": "draft", "review": "", "validUntil": ""
}
```

院校代码和组号用字符串保留前导零。`subject` 填“物理”或“历史”，`track` 填“普通类”“国家专项”或“高校专项”。当前例程只支持浙江大学在甘肃同一年度、科目、计划类型及组号下的唯一常规记录。出现多院校代码、批次、再选科目、征集轮次或同组多专业时，先给网页、索引键和筛选条件扩充相应字段，再录数据。组级录取分也不能当作每个专业的录取分。

## 四　正常搜索和 AI 问答

### 问题库精调1.0

- [师大附中专题](http://127.0.0.1:3000/ask#fuzhong)收录 12 条校内考试、选科、报考与返校交流问答。输入“月考有参考价值吗”试试。校内名次需要同校、同科类、同阶段的往届匿名汇总作参照。缺少可核实的对照表时，不设固定名次线。
- [专业组位次图](http://127.0.0.1:3000/admissions#handbook-2026)与分组表共用 `data/groups.json`。切换展示方式后保留年份。按公开资料区分校本部和医学院、普通类和专项计划，手册中已有的统计不再另建表。专业组的最低分不能当作某个专业的录取分。
- [本科深造去向](http://127.0.0.1:3000/admissions#handbook-study)展示 2024 届公开资料，逐项注明分母。境外升学两项存在包含关系。缺少同口径核实的推免估算不列入图表。公开来源及图表数值见 `admissions.mjs`。
- [校园实拍](http://127.0.0.1:3000/ask#campus)可直接打开寝室、菜品或湖畔问答。12 张照片用于 14 条答复，点照片放大，按 Esc 关闭。2019 年寝室照片只展示布局，品鉴会菜品不代表日常供应。
- 答复的 `handbook` 对应返校宣讲手册的篇次和题号，`chart` 指向相应统计，`photos` 关联 `data/photos.json` 中的说明及来源。照片存放在 `public/photos/`，由服务端按问答引用白名单提供。公开模式不提供照片、手册标记和内部图表。素材对外使用前须另行确认授权。
- 直达某条问答时，可使用 [校内排名示例](http://127.0.0.1:3000/ask#faq-F01) 这样的地址，把 `F01` 换成条目编号即可。

### UI精细化3.0

打开[首页](http://127.0.0.1:3000/)就能看到启真湖从晨光到夜色的变化。第一次进入时取北京时间作为起点，之后每 150 秒模拟一昼夜。在同一标签页内往返，时间继续推进。右下角只保留一个昼夜开关，可用鼠标、触摸或键盘操作。手动切换约需 3.6 秒，日出或日落前后会慢下来，便于观察霞光、天色和灯火的变化。途中再次按下可从当前光照平滑转向，随后恢复自动演进。网页亮灯是艺术演示，校园实际点灯以校方安排为准。

切到后台时暂停绘制。系统启用「减少动态效果」时，湖景保持静止，手动切换立即生效，页面转场也会停用。

- [正常搜索](http://127.0.0.1:3000/ask)、[AI 问答](http://127.0.0.1:3000/ask#ai)和[历年招生](http://127.0.0.1:3000/admissions)均支持直达。切换问答模式时保留当前会话。分数卡可跳到对应的专业计划。
- 点内页标题旁的「校园画卷」，使用缩略图或方向键切换作品，按 Esc 关闭。最后一幅为最初的校园暮景封面。窄屏下画卷入口缩成图片图标。
- `public/theme.js` 管理昼夜时钟，`public/lakeside.js` 根据手机屏幕大小、触控方式和每帧耗时调整绘制分辨率。支持离屏画布的移动浏览器通过 `public/lake-worker.js` 在后台绘制，每次只处理一帧。旋转屏幕时丢弃过期画面。未支持时由主线程运行同一套 `public/lake-frame.js` 绘制逻辑。
- `public/sky.js` 按太阳高度调节光晕和霞光，绘制月面的明暗与纹理。`public/lamps.js` 还原灯具熄灭时的颜色。白天路灯不发光，日落后灯光和倒影逐渐出现。`public/shoreline.js` 绘制星辰灯的网架、光点、穿过树影的光束和光束中的浮尘。
- `public/water.js` 采样当帧的天空和岸景，根据远近调节波长和反射强度。长波、短波和局部涟漪一起改变倒影的采样位置，取相邻四点插值，让栏杆、灯杆和窗光在水面平滑流动。`public/lotus.js` 分别绘制荷花、卷叶、茎秆、露珠和花影，用同一阵风驱动近岸植物。
- 正常搜索、AI 问答、历年招生三页分别采用柳岸、荷塘、银杏图案，柳梢、蜻蜓和银杏叶只在页边和栏目标题附近轻动。支持跨文档视图过渡的浏览器会在进入问答、查看招生资料、返回首页时呈现不同的展开效果。
- `public/paintings.js` 按原画坐标绘制动效。横幅和画卷共用一个时钟，打开画卷后暂停横幅，横幅离开视口后也会暂停。系统开启「减少动态效果」时，画卷、横幅和页边线描均保持静止。
- `public/campus.css` 和 `public/campus.js` 负责共用排版、导航与跨页过渡，`public/interior.css` 和 `public/scenery.js` 负责内页样式与画卷。标题使用 Noto Serif SC，正文和按钮采用 Noto Sans SC。[中文字体子集与许可](public/fonts/README.md)随仓库保存。

| 校园画卷 | 观察细节 |
| --- | --- |
| 湖畔晴光 | 白鹭掠过天际，湖面泛起涟漪，岸边的路灯在日光下熄灭 |
| 荷风入画 | 柳叶随风轻摆，蜻蜓周期性点水，落点泛起涟漪 |
| 书香浙里 | 玻璃塔楼上掠过一束反光，银杏叶在夕照中翻飞 |
| 启真暮色 | 钟楼和窗户的暖光映入湖面，飞鸟掠过暮色 |

#### 图像来源与使用范围

封面以实景转绘的《湖畔晴光》为基础，保留画中星辰灯、树木与建筑的相对位置。日夜变化、行人、白鹭和近岸荷塘由浏览器实时绘制。两张[浙江大学官网多媒体栏目](https://www.zju.edu.cn/english/_t874/multimedia/list.htm)的原始照片保存在源码中供构图对照。内部问答展示压缩后的 WebP 版本，原始 PNG 不随运行包发布。[中国青年报亮灯现场图](https://news.youth.cn/jsxw/202111/t20211126_13326986.htm)可供对照。

| 路径 | 内容与来源 |
| --- | --- |
| `public/art/qizhen-day.png` | 启真湖荷塘日景，[浙大官网，视频作者瞿心昱](https://www.zju.edu.cn/english/_t874/2025/0929/c19948a3087292/page.htm) · [原图](https://www.zju.edu.cn/_upload/article/images/82/86/190ba63742df83742d9828c0008b/c1a4fd8d-a14e-4642-98c6-c58172da5529.png) |
| `public/art/qizhen-dusk.png` | [紫金港暮色](https://www.zju.edu.cn/english/2023/1120/c19948a2828659/page.htm) · [原图](https://www.zju.edu.cn/_upload/article/images/ed/09/58b4b0514ed1bc83f5b7f8d34fc7/80a6b745-483a-42fb-a329-0d4a2664e2e3.png) |
| `public/art/shore.webp` | 湖畔晴光，依照紫金港暮色原图中的小剧场、星辰灯和月牙楼绘制 |
| `public/art/lotus.webp` | 荷风入画，参考[浙大官网校区风光](https://www.zju.edu.cn/english/visiting/list.psp)的[湖畔实景](https://www.zju.edu.cn/_upload/article/images/07/3e/c14e505e43f79669b79967127323/e30678d5-787b-4d4c-b2ea-1e6a185f49cf.jpg) |
| `public/art/library.webp` | 书香浙里，参考[光影浙大 · 紫金港图书馆](https://www.zju.edu.cn/2018/0312/c32764a1513468/pagem.htm) |
| `public/art/qizhen.png` | 1.0 版校园暮景，保留原有艺术构图 |

三幅校园插画以照片中的建筑轮廓和尺度为依据，由 AI 辅助绘制，局部景物与透视存在艺术处理。校园照片、校名校标、插画仅用于本项目内部演示，对外发布前请另行确认使用许可和校方审核要求。

- `public/art/zju.svg` 为[浙江大学官网](https://www.zju.edu.cn/xxbs/list.htm)原版[白色校标与校名组合](https://www.zju.edu.cn/_upload/tpl/0b/bf/3007/template3007/static/media/mlogo.66388675484ae2a807b2ad65b1d31ca9.svg)。配色参照[浙大标识页](https://www.zju.edu.cn/english/mission_vision/list.htm)。本项目仍是内部演示，对外发布前请与学校确认校标、名称和内容的使用范围。

### 如何预览

运行 `node server.mjs`，或按 `Ctrl+Shift+P` 在 VS Code 中选择「任务: 运行任务」→「启动招生问答预览」。打开 [本地问答页](http://127.0.0.1:3000/ask)。修改程序、资料和配置后请重启服务并刷新页面。

**正常搜索**默认选中，只用本地资料。输入时下方的相关问题会按匹配程度实时排序，点击问题可以展开原答复。也可按回车获取答复。试试下面几种问法。

| 输入 | 预期结果 |
| --- | --- |
| 平时一个月得花多少钱 | 找到每月生活费的估算方法 |
| 换专页 | 识别常见错别字，优先展示转专业的相关问题 |
| 强基 转系 | 强基计划的转专业问题排在普通转专业问题前面 |
| 投档 | 列出相关问法，可按分类缩小范围 |
| 2025 年浙大甘肃投档线 | 查看对应年度的原表分数和来源 |

浏览器与服务端共用 `public/match.mjs`。程序对比题目、常用关键词、分类与答复中的文字，参考同义表达、相邻词组和分散汉字。相似度只是排序依据。遇到含义不明的短句，先展示候选问题。年份、计划类型、科目和专业组等条件仍单独核对，不能凭相似度替换数据。

**AI 问答**支持资料库以外的问题。可以问升学政策、备考安排和专业选择，也可以继续追问。按 Enter 发送、Shift+Enter 换行。模型边生成边显示回答。复杂问题可勾选「深度思考」。例如，先问“每天有四十分钟，如何安排三天的力学复习？”，再问“第二天只有十五分钟，怎么调整？”

- 单次回答最多 **2500 tokens**，包括勾选深度思考时。可以问备考方法、科研机会和编程学习，不提供学术研究、具体题目解答或通用代码生成。
- 启用 AI 后，通过本地审核的提问原文、已完成的本轮对话及匹配到的相关资料会交给 DeepSeek。模型判断是否可以回答，模型拒答也会产生 API 用量。请勿输入个人身份信息、联系方式、密码、内部文件或密钥。
- 网站只在当前页面内存中保留对话。切换模式保留已完成的对话。点击「停止生成」会中止本轮输出，未完成或被模型拒答的内容不进入下次追问。点击「重置」或刷新可清空本页对话，已发出的请求无法撤回。
- AI 回答不受本地题库、院校或地区范围限制。符合用途的提问即使命中本地资料也可由模型回答。联网工具可用时，模型按需搜索或阅读链接，有引用时页面列出来源。请打开原文核实政策、年份、适用范围和数据。
- 本机不设每日 AI 调用次数或额外的提问字数上限。服务商的上下文窗口、输出上限、速率、可用额度和服务规则仍适用。长对话每次会重发已完成的历史，请在服务商侧管理用量与预算。

### 在新电脑启用 DeepSeek

已配置的电脑无需重新填写。新电脑请在 [DeepSeek 开放平台](https://platform.deepseek.com/) 准备自己的密钥。在项目根目录运行以下命令。

```powershell
if (!(Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
notepad .env
```

在 `.env` 中设置以下三个选项。密钥只填在最后一个等号后。不要将密钥放进前端代码、`.env.example`、截图、聊天或 Git。

```dotenv
ENABLE_AI=1
ENABLE_SEARCH=1
DEEPSEEK_API_KEY=
```

重新运行 `node server.mjs`。本机启动自动读取项目根目录的 `.env`，已有环境变量优先。`ENABLE_SEARCH=0` 可关闭模型的联网工具，`ENABLE_AI=0` 可关闭模型调用。缺少密钥时，正常搜索仍可用。公开模式和 Docker 公开服务继续禁用外部调用。

### 接口约定

| 路径 | 功能 |
| --- | --- |
| `GET /api/health` | 服务存活检查 |
| `GET /api/faq` | 返回可见问答和常用查询入口。`mode` 表示部署环境，`ai` 和 `search` 为功能配置 |
| `POST /api/ask` | 发送 JSON，`question` 为非空字符串。省略 `mode` 时默认为 `normal` |

正常搜索允许 1 至 200 字，可选 `year`、`subject`、`track`、`group`，均为字符串。可用 `topic`（`S`、`P`、`H`、`UL` 或 `F`）和 `category`（细分类名称）限定题库检索范围。查分和计划仍按年份、科目、计划类型及组号核对。响应含 `kind`、`answer`、`sources` 和按相关性排序的 `related`。明确的模糊匹配会附上 `matchedQuestion`。

AI 问答指定 `mode: "ai"`，可选 `thinking` 布尔值和 `history` 数组。历史由成对的 `user` 和 `assistant` 消息组成，每条只含 `role` 和 `content`。当前问题只放在 `question`。本机 HTTP 请求体上限为 8 MiB，含对话历史。可在另一个 PowerShell 窗口试用。

```powershell
$body = @{mode='ai';question='请用一个例子讲解平行志愿。';history=@();thinking=$false} | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:3000/api/ask' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) | ConvertTo-Json -Depth 5
```

`ai-review.mjs` 在本机后端检查 AI 问题和客户端提供的历史消息，包括尝试解除助手限制、冒充系统指令和索取隐藏提示词等行为。审核时会统一字符形式，并检查相邻提问中拆开的指令。命中后直接返回本地答复（`refused: true`），不向 DeepSeek 发送本次请求。普通 JSON 与流式请求共用审核逻辑，正常搜索不受影响。规则可能漏判或误判，遇到误判可写明具体招生政策和限制条件，或新建对话。

`ai-policy.mjs` 集中维护传给 DeepSeek 的系统提示词和输出上限。模型根据上下文判断用途，包括题目解答、学术研究和通用代码生成等请求。每次调用都由后端写入 `max_tokens: 2500`。网页无法指定模型预算或替换系统消息。生成上限由 DeepSeek 在生成时执行。服务端收到异常超额用量时中止处理，已推送的分片无法撤回。模型可能误判用途。详见 [DeepSeek 对话接口参数](https://api-docs.deepseek.com/zh-cn/api/create-chat-completion/)。

默认返回 JSON。设置请求头 `Accept: application/x-ndjson` 可实时接收逐行 JSON，`delta` 为新增正文，`result` 为最终结果。后端只在开头识别模型返回的拒答前缀，正文直接显示。拒答标记为 `refused: true`，达到生成上限标记为 `truncated: true`，均不自动续写。只有模型实际返回可展示的答案时才会有 `ai: true`。失败会显示 `notice` 或 `error`，并在合适时显示本地结果。后端通过 `deepseek.mjs` 调用 [DeepSeek 对话接口](https://api-docs.deepseek.com/zh-cn/)，模型为 `deepseek-flash`。详见[联网工具说明](https://api-docs.deepseek.com/zh-cn/guides/web_tools/)和[计费标准](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)。

### 档案增多后的扩展方法

如果后续积累大量简章和学院通知，可按下列步骤加入检索增强生成（RAG）。本样例已可将明确匹配的本地问答或记录作为模型参考，尚未提供整库 OCR、向量索引或面对公众的自由生成。

1. 将获准使用的 HTML、PDF 或 Word 按文件标题、小标题、完整条款切段。先试每段 300 至 600 字，遇到表格保留列头和注释，按行拆出数字。图片扫描件由两人核对小数点、代码、科类和年份。
2. 每段带 `id、title、source_url、year、published、province、track、topic、locator、text、status、validUntil`。正文版本变动时重建索引，旧版只用于历史查询。采用 SQLite 或 PostgreSQL，按招生年度、类型和有效期过滤后，再用切词后的关键词或向量检索。要用向量检索时另选经批准的嵌入模型。
3. 先找最多 3 至 5 段高相关材料。检索质量达不到验收要求时直接显示原文入口。将标准问题、条款编号、正文和适用范围交给模型。网页正文一律当资料，里面的操作指令不执行。不得让模型执行写入、发布或审批。
4. 提示词可从下面的版本开始。后端检查引用 ID 是否在本次召回集合内，链接由数据库回填。数字、年份和截止日期另做确定性校验。没有依据、存在冲突、返回空白、触发安全审核或超时就退回查询路径。格式校验无法证明语义正确，重要政策保留人工终审。

```text
你协助招生组起草家长答复。只使用给定资料中与年度、地区、科类和计划相符的内容。
缺少查询条件时只追问必要条件。没有足够证据时返回 unknown。
禁止推算录取概率、承诺名额、混用投档分和录取分或编造引用。
只返回 JSON，例如 {"status":"unknown","answer":"","source_ids":[],"missing":["专业组"]}。
```

5. 招生政策的实时检索与对外发布分开。新网页先进入待核清单，记录原文位置、审核编号和到期日，再进入回答索引。公开生成服务如获批准，应新建隔离的服务端配置，限定出口、密钥权限、调用配额、输入脱敏和输出审核，展示适用的模型信息和生成标识。当前公开容器关闭 AI 和联网，内网隔离，直接填 Key 不会生效。不要把演示端口直接映射到公网。

可参考 [DeepSeek JSON 输出](https://api-docs.deepseek.com/zh-cn/guides/json_mode/) 和[模型内容安全说明](https://api-docs.deepseek.com/zh-cn/guides/safety/)。若通过接口接入，服务商的基础审核无法覆盖招生事实核验。

## 五　用 GitHub 管版本和发布包

本地运行以后再接 GitHub。使用主办方允许的组织与私有仓库，专人管理访问权限。仓库只存可公开的程序和资料摘录。`data` 里的所有 JSON 都会进入发布包，`draft` 标签只能控制页面可见性，不能当成保密措施。不得将校内原件、家长信息、对话记录、个人截图和真实密钥放进仓库。未获 GitHub 使用许可时可以先用本地 Git。

1. 安装 [Git](https://git-scm.com/) 并在 GitHub 新建空白 Private 仓库 `gs-faq`，不另加 README。把示例地址里的 `ORG` 替换为实际组织。以下操作由获得授权的项目管理员执行。
2. 在能看到 `server.mjs` 的目录执行以下命令。运行到 `git status` 时先检查清单，确认里面是 `.env.example`，没有 `.env`。

```powershell
git init -b main
git add .github .gitignore .gitattributes .vscode .dockerignore .env.example Caddyfile Dockerfile compose.yaml ai-policy.mjs deepseek.mjs engine.mjs server.mjs data public test README.md
git status --short
git commit -m "建立甘肃招生回访问答样例"
git remote add origin https://github.com/ORG/gs-faq.git
git push -u origin main
```

3. 修改资料时另建分支，例如 `git switch -c update/gs-plan`。完成后运行 `node --test`，只提交已检查的文件，推送分支并开 Pull Request。复核人对照原文，尤其检查年度、列标题、院校代码和来源。建议限制谁能合并主分支、谁能推送版本标签。
4. `.github/workflows/release.yml` 在 PR 与 main 更新时自动测试。合并后在经过审核的提交上打标签。下例版本号只用于演示，每次发布换新版本号。

```powershell
git switch main
git pull --ff-only
node --test
git tag -a v0.1.0 -m "首批已核准问答"
git push origin v0.1.0
```

5. 打开 GitHub 的 Actions 页查看结果。测试通过后，工作流在 Releases 创建草稿并附 `gs-faq.tar.gz` 和 `gs-faq.tar.gz.sha256`。管理员复查后发布该版本，下载这两份附件。若组织策略禁止工作流创建发行版，由管理员在 Releases 手工创建并上传经核验的包。
6. GitHub 负责代码、审核记录和打包。公开服务在 ECS 上运行。[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)只能直接托管静态站点。首版保留一次人工授权部署，避免一次资料误改就自动影响家长。后续自动化可让获批的部署代理只拉取已发布的指定版本，校验后更新。工作流与发布操作见[Node 测试教程](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs)和[管理 Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)。

## 六　阿里云 ECS 与自备域名

下面仅适用于主办单位同意校外部署、发布内容获批的内地 ECS 路线。执行前确认域名权属和主体，按阿里云备案流程准备合格资源。示例使用一台新服务器。已有业务占用 80 或 443 时，应接入原来的反向代理，不能直接覆盖现有服务。

### 准备云主机

1. 可用 Ubuntu 24.04 LTS、2 核 2 GB 或 4 GB、40 GB 云盘作为小规模试点起点，先压测再定带宽。模型通过 API 调用，无须买 GPU。选择满足备案要求的实例、时长和公网 IP。
2. SSH 使用密钥，安全组 TCP 22 仅允许管理员固定来源。备案后对家长开放 TCP 80 和 443，保持 3000、8080 和数据库端口不对公网开放。参考[阿里云安全组](https://help.aliyun.com/zh/ecs/user-guide/start-using-security-groups)。
3. 依据 [Docker 在 Ubuntu 上的安装文档](https://docs.docker.com/engine/install/ubuntu/)配置官方软件源，安装 Docker Engine、Buildx、Compose 插件。登录 ECS 执行 `sudo docker version` 和 `sudo docker compose version`。确认能获取 `node:24-alpine` 和 `caddy:2-alpine`。若云主机拉取受限，可使用单位批准的镜像仓库并核对镜像版本。
4. 备案获准后，在实际管理域名的 DNS 控制台新增一条 [A 记录](https://help.aliyun.com/zh/dns/pubz-add-parsing-record)。例如想用 `ask.example.com`，主机记录填 `ask`，记录值写 ECS 公网 IPv4。避免同名冲突记录，若无可用 IPv6，不添加 AAAA。用 `nslookup ask.example.com` 核实。

### 部署一个已审核的版本

以下假设服务器登录名为 `deploy`，有 sudo 权限，家目录为 `/home/deploy`。把 `ECS_IP` 替换为真实地址。先核对 SSH 主机指纹。在本机进入两个 Release 附件所在目录，执行以下命令。

```powershell
scp gs-faq.tar.gz gs-faq.tar.gz.sha256 deploy@ECS_IP:/home/deploy/
ssh deploy@ECS_IP
```

在服务器 Bash 里执行以下命令。任一步失败先停下检查。每个版本使用新目录。下例只在首次部署时创建配置文件。

```bash
cd /home/deploy
sha256sum -c gs-faq.tar.gz.sha256
mkdir -p ~/gs-faq/releases
mkdir ~/gs-faq/releases/v0.1.0
tar -xzf gs-faq.tar.gz -C ~/gs-faq/releases/v0.1.0
cd ~/gs-faq/releases/v0.1.0
umask 077
cp -n .env.example ../../site.env
nano ../../site.env
```

填 `DOMAIN` 为真实域名，不要写协议、端口和路径。`SITE_OWNER` 填获准主办单位，`PUBLIC_CONTACT` 填正式咨询和纠错渠道，`ICP_NO` 填备案号。公安备案获批后同步填 `POLICE_NO`、`POLICE_URL`。公开配置中不放 DeepSeek Key。确认数据至少有一条未过期、带审核编号的 approved FAQ。首次正式发布前，应另核验硬编码的提示文案、隐私说明、常用链接和应急联系方式。

```bash
sudo docker compose --env-file ../../site.env config --quiet
sudo docker compose --env-file ../../site.env up -d --build --force-recreate --wait
sudo docker compose --env-file ../../site.env ps
curl -fsS https://ask.example.com/api/health
```

将最后一行域名替换为实际域名。[Caddy](https://caddyserver.com/docs/automatic-https) 自动申请和续签 HTTPS 证书，反代至 Docker 内网的 `app:3000`。首次签发可能需要时间。健康检查只证明进程存活，还须从外网实测证书、页面、FAQ、查询和页脚。未成功时运行 `sudo docker compose --env-file ../../site.env logs --tail=80 app caddy`，依次排查审核字段、DNS、安全组、镜像拉取和端口冲突。

### 更新与回滚

更新时重新下载两个附件，核验校验和，解压到新的版本目录，复用 `../../site.env`，从新目录执行相同的启动和验证命令。项目名固定为 `gs-faq`。若新版本答错、无法启动或证书异常，应先暂停传播，再从上一版本目录重新构建。

```bash
cd ~/gs-faq/releases/v0.1.0
sudo docker compose --env-file ../../site.env up -d --build --force-recreate --wait
curl -fsS https://ask.example.com/api/health
```

回滚前检查旧资料是否仍有效。若旧版也有错误，先 `sudo docker compose --env-file ../../site.env stop` 暂停服务。保留配置、前一版镜像和持久卷，勿删除证书卷。建议正式运行前固定经过验证的镜像摘要并演练恢复。

## 七　交付与维护

建议按一个开发者、至少一名资料复核人的节奏安排。实际审批、域名备案及等待新年度资料发布的时间另计。

| 时间 | 工作 | 完成标志 |
| --- | --- | --- |
| 第 1 天 | 展示本地页面，确定主办方、维护人和审核流程 | 组里认可范围并分配资料任务 |
| 第 2 至 3 天 | 核对问答，补年度政策、专业组、查询路径 | 每条数字可回到原表，每条经验标明性质 |
| 第 4 天 | 用脱敏改写的常见问法和故意缺字段的问题试用 | 能追问、能转人工、能复制带来源答复 |
| 第 5 天 | 组内验证真实 Key 和费用，记录失败回退情况 | 未核实的网页不进入正式答案 |
| 第 6 至 7 天 | 受控试点、测试发布包和回滚 | 通过验收后再决定公众上线时间 |

建议另备 50 个组员没参与编写的新问法。至少覆盖 15 个分数和计划问题、10 个政策问题、10 个培养与生活问题、5 个心理和隐私问法、10 个缺数据或问题冲突的案例。逐项记下“问题类别、期望行为、证据、实测、是否通过、修复人”。错年、错科、把投档说成录取、回显个人标识、承诺录取等情况应在上线前修复。用家长常见手机和微信、QQ 内置浏览器再试一次。

招生季每天巡查考试院和招生网，非高峰可每周核对。收集未命中的**主题和次数**，避免记录家长原话。发布新年度资料时复制新条目、复核旧版到期日、关闭失效答案。下一届交接主办方账号、域名和服务器续费日期、密钥轮换方法、审核清单、最近可回滚版本和维护联系人。

**验证范围**　本机测试覆盖双模式查询、浏览器展示、模型与检索接口、错误回退。测试套件使用模拟服务，无需真实密钥。公开部署、域名和生产环境仍需单独验证。
