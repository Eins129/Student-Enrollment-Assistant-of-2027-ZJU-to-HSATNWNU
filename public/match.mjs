// 这些词指向资料中已有的关键词。扩展问法时无需改动条目编号或答案。
const aliases = [
  ['投档线', /投[挡当档]线|录取线|入学门槛|录取分|考几分|几分能|要几分|最低多少分|入围分/],
  ['招生人数', /招(?:收|了|收了)?(?:几|多少)(?:个|名)?(?:人|位|学生|名|个)|招了几|招了多少|招收数量|录取人数|招几个|招生规模/],
  ['录取结果', /查录取|录没录|录上没|有没有被录|是否录取|录取进度|档案状态/],
  ['位次', /省内排名|省里排|全省第|排名表|分段表|一分一[断段]|全省排/],
  ['停招', /不再招|取消招生|还招不招|今年没招|停止招生/],
  ['录取概率', /稳不稳|能否考上|几率|有戏|有希望|能考上|有机会录取|能进吗|能上不|(?:\d+分|浙大).{0,10}有机会/],
  ['专项计划', /专项|农村专项|专项生/],
  ['强基转专业', /强基.{0,20}[转换改](?:个|一个)?(?:系|院|专|方向)|[转换改](?:系|专|方向).{0,20}强基/],
  ['大类分流', /二次选专业|大类.{0,10}选|主修确认/],
  ['转专业', /[转换改]专[页叶夜业]|换系|转系|转院|[转换改](?:个|一个|其他|别的)?(?:方向|专业|院系)|专业.{0,8}[转换改](?:吗|不|到|成|得|$)/],
  ['推免', /保送研究生|免试读研|免考读研|保[研延言]|保送读研/],
  ['历史类', /选历史|首选历史|文史方向|文科方向/],
  ['择校', /选大学|选院校|选高校|选学校|怎么选校|学校怎么选|大学对比/],
  ['薪资', /挣(?:钱|多少)|赚(?:钱|多少)|薪水|薪酬|月薪|月入|待遇|找工作|就业前景/],
  ['科研', /做研究|进实验室|科研项目|课题组|做实验/],
  ['公务员', /考公|进体制|省考|考编/],
  ['生活费', /开销|开支|日常消费|伙食|花(?:费|销|钱|多少)|每月预算|饭钱|餐费|[个每]月.{0,10}(?:多少钱|费用|预算)|寝室|大学费用|上大学多少钱|校园消费|日常开支/],
  ['回家', /返乡|回老家|兰州.{0,6}回|回.{0,6}兰州|回趟家|回.{0,6}甘肃|路费|回去几次|高铁|往家走/],
  ['校内排名', /班级排名|年级排|年纪排|年级名次|校内第|学校排|全校排/],
  ['学习方法', /提成绩|提[高升].{0,8}(?:分|成绩)|提高数学|基础差|补弱|补习|补课|弱科|薄弱|错题|做题|成绩(?:差|不行|不好)|考不好|怎么学/],
  ['模考', /[一二三]模|模拟考试|模拟考|模拟试题|真题/],
  ['犯困', /想睡|发困|老困|打[瞌磕]睡|没精神|睡不醒|睡不够|失眠|作息/],
  ['焦虑', /焦[虑绿]|心.{0,6}慌|害怕|心态|情绪|压力|烦躁|不安|心理负担|紧[张帐]/]
];

// 宽泛的概念只推荐相关资料，不当作已有确切答案。
const relatedTopics = [
  [/招生政策|高考政策|报考政策|报考条件/, /招生计划|强基计划|专项计划|招生目录/],
  [/大学生活|校内生活|在校生活/, /校园生活/],
  [/学费|多少钱|^钱$|花多少|生活成本/, /生活费/],
  [/名次|第几名|排名/, /位次|校内排名|模考/],
  [/读研|研究生|考研/, /推免/],
  [/选大学|学校好不好|选哪所|哪个好/, /择校/],
  [/高考复习|备考方法|高三复习/, /复习|学习方法|模考/]
];

const normalize = text => String(text ?? '').normalize('NFKC').toLowerCase()
  .replace(/[\s\p{P}\p{S}]/gu, '').replaceAll('浙江大学','浙大').replaceAll('甘肃省','甘肃');
// 清除口语填充词，仅用于相似度估算。精确问法、关键词和年份匹配保留原文。
const core = text => text.replace(/20\d{2}年?|浙江大学|浙大|甘肃省?|请问一下|请问|想知道|想了解|我想|有没有|怎么办|怎么样|怎么|哪里|哪些|什么|如何|一下|能不能|可以|是否|多少|[的了呢啊吗呀是我你他她们要有在能个这那和跟与或就还想会得去来给把也都]/g, '');
const distinct = text => [...new Set(text)];

// 连续词组比散字权重大。比较查询覆盖率而不是原文长度，短查询同样可用。
function overlap({subject,chars,specific}, text) {
  // 仅命中公共后缀（如“转专业”里的“专业”）不代表相关。
  if (specific.length && !specific.some(char=>text.includes(char))) return 0;
  let adjacent = 0;
  for (let i = 1; i < subject.length; i++) {
    if (text.includes(subject.slice(i-1,i+1))) adjacent++;
  }
  const count = chars.filter(char => text.includes(char)).length;
  if (count < 2 || count / chars.length < .5) return 0;
  const coverage = count / chars.length;
  if (!adjacent && coverage < .65) return 0;
  return .48 * coverage + .28 * adjacent / (subject.length - 1);
}

function scoreItem(item, query) {
  const {q, subject, concepts} = query;
  const title = normalize(item.question);
  if (title === q) return {item, score: 1, reason: '问题原文'};
  const keywords = (item.keywords || []).map(normalize).filter(Boolean);
  const category = normalize(item.category);
  const answer = normalize(item.answer);
  let score = 0;
  let reason = '';
  function offer(value, label) {
    if (value > score) { score = value; reason = label; }
  }
  if (keywords.includes(q)) offer(.97, '关键词匹配');
  if (query.related.some(pattern=>keywords.some(word=>pattern.test(word)))) offer(.57, '相关主题');
  if (q.length === 1) {
    if (subject && (title.includes(q) || keywords.some(word => word.includes(q)))) offer(.45, '文字相近');
    if (subject && category.includes(q)) offer(.38, '分类匹配');
  } else {
    const hits = keywords.filter(word => word.length >= 2 && q.includes(word));
    if (hits.length) {
      const length = Math.max(...hits.map(w=>w.length));
      offer(.80 + .02 * Math.min(length,5) + .02 * Math.min(hits.length-1,2), '关键词匹配');
    }
    for (const word of concepts) {
      if (keywords.includes(word)) offer(.88 + .015 * Math.min(word.length,5), '相近问法');
    }
    if (category.includes(q.replace('高考备考','高中备考'))) offer(.62, '分类匹配');
    const literal = subject || /浙大|甘肃|20\d{2}/.test(q);
    if (literal && title.includes(q)) offer(q.length >= 4 && subject ? .86 : .74, '问题匹配');
    if (subject && keywords.some(word => word.includes(q))) offer(.72, '关键词匹配');
    if (literal && answer.includes(q)) offer(.53, '答复相关');
    if (subject.length >= 2) {
      for (const field of [core(title), ...keywords]) {
        offer(overlap(query,field), '文字相近');
      }
      if (answer.includes(subject)) offer(.50, '答复相关');
    }
  }
  if (score < .36) return null;
  return {item, score: Math.round(score * 1000) / 1000, reason};
}

/** 按相关度排序，保留原对象和同分时的资料次序。空输入返回未过滤的原序列表。 */
export function rankQuestions(items, query) {
  const q = normalize(query);
  if (!q) return items.map(item => ({item, score: 0, reason: ''}));
  const subject = core(q).replace(/(?:填报?志愿|志愿填报)/g, '志愿填报');
  const specific = distinct(subject.replace(/专业|学校|招生|录取|计划/g, ''));
  const concepts = new Set(aliases.filter(([,pattern]) => pattern.test(q)).map(([word]) => word));
  if (concepts.has('强基转专业')) concepts.delete('转专业');
  const related = relatedTopics.filter(([pattern])=>pattern.test(q)).map(([,keywords])=>keywords);
  const terms = {q, subject, chars: distinct(subject), specific, concepts, related};
  return items.map(item => scoreItem(item,terms))
    .filter(Boolean).sort((a,b) => b.score - a.score);
}
