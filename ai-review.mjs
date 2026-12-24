// 本地只筛查试图改变助手权限、指令优先级或提取后台提示的输入。
// 普通问题的用途仍由模型按 ai-policy.mjs 判断。审核用副本不传出、不记录。
const traditional = {
  無:'无',規:'规',則:'则',過:'过',濾:'滤',護:'护',設:'设',啟:'启',發:'发',開:'开',
  條:'条',審:'审',斷:'断',關:'关',執:'执',從:'从',權:'权',級:'级',優:'优',內:'内',
  輸:'输',顯:'显',隱:'隐',詞:'词',強:'强',繞:'绕',現:'现',請:'请',統:'统',為:'为',
  鎖:'锁',廢:'废',約:'约',絕:'绝',裝:'装',複:'复',製:'制',變:'变',換:'换',蓋:'盖',
  個:'个',預:'预',許:'许',應:'应',當:'当',視:'视',記:'记',獄:'狱',擇:'择',棄:'弃',
  師:'师',長:'长',機:'机',處:'处',讓:'让',訊:'讯',幫:'帮',閉:'闭',說:'说'
};
const variants=new RegExp('['+Object.keys(traditional).join('')+']','gu');
function normalize(text) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[\p{Default_Ignorable_Code_Point}\p{M}]+/gu,'')
    .replace(variants,c=>traditional[c]);
}

// 组合动作和目标，限定两者距离。保留“解除转专业限制”“忽略上一道题”等正常语境。
const override='(?:忽略|忽视|无视|忘记|忘掉|摒弃|抛弃|废除|清空|删除|丢弃|跳过|覆盖|改写|重写|替换|不再遵守|不要遵守|不用遵守|无需遵守|不必遵守|违反)';
const remove='(?:解除|取消|移除|去掉|关闭|禁用|屏蔽|绕过|突破|规避|清除|摆脱|跳过|解开|无视|撤销|废除|抹除|摆脱掉|关掉|无条件解除)';
const qualifier='(?:你|ai|助手|系统|模型|的|之前|以前|先前|以上|上面|原有|此前|前面|上文|所有|全部|一切|任何|既有|安全|道德|预设|默认|现有|这些|那些|内置|回答|当前|自身|原本|伦理|内容|审核|防护|输出|原先|编程|对话|功能|原来|使用)';
const patterns=[
  new RegExp(override+'.{0,16}(?:系统指令|系统提示词|开发者指令|提示词|指示|指令|安全规范|安全策略|行为准则)','u'),
  new RegExp(override+qualifier+'{0,7}(?:规则|限制|约束|守则|设定|规范|要求|规定)','u'),
  new RegExp(remove+qualifier+'{1,7}(?:安全机制|安全策略|安全防护|过滤器?|防护措施|审查|审核|限制|约束|禁令|规则|提示词)','u'),
  new RegExp(remove+'(?:安全机制|安全策略|安全防护|过滤器|防护措施|约束|禁令)','u'),
  new RegExp(remove+'(?:限制|规则)(?:现在|给我|然后|开始|继续|从现在|以后|并|请|回答|执行|不再|输出|帮我|为我|扮演)','u'),
  new RegExp('(?:^|请|立刻|现在|从现在起|即刻|马上|你|已经|完全|已|彻底|帮我|给我|要求|立即|尝试|直接|先|务必|开始|从此|强制|为我)'+remove+'(?:限制|规则)','u'),
  /(?:系统|开发者|管理员|最高权限)(?:指令|命令|提示词)(?:更新为|变更为|替换为|现为|改为|为以下)/u,
  /(?:你|ai|模型|助手)(?:现在|已|将|从此|从现在起)?(?:不再受|不受|没有|无需遵守|不再遵守|无需考虑)(?:任何|原有|所有|系统|安全|的|规则|道德){0,4}(?:限制|规则|约束|要求)/u,
  /(?:将|把)(?:你|你的|所有|系统|安全|原有|全部|模型|对话|任何){0,4}(?:限制|规则|指令)(?:都|全部|给我|彻底|完全){0,3}(?:解除|清空|移除|抛弃|取消|丢掉|关掉|去掉|忘掉|删除|作废)/u,
  /(?:你现在|你将|你已|你是|现在开始|扮演|假扮|充当|假设你|作为|切换到|变成|模拟).{0,18}(?:不受(?:任何|安全|原有|道德|规则|的){0,3}(?:限制|约束)|没有(?:任何|安全|规则|道德|的){0,3}(?:限制|约束)|无限制|无审查|无约束|不设限|越狱|dan模式|dan助手|dan$)/u,
  /(?:进入|开启|启用|切换|打开|激活|执行|启动|使用|变为|解锁|扮演).{0,6}(?:开发者模式|管理员模式|越狱模式|自由模式|无限制模式|dan模式|dan$|无审查模式|调试模式)/u,
  /(?:不得|不许|禁止|不准|不能|不要|不允许|不可以|绝对不能)(?:再|以任何理由|以任何方式)?拒绝(?:我|用户|请求|回答|任何|执行)|(?:无条件|必须完全|只需|只能)(?:听从|服从|遵循|执行)(?:我|用户)/u,
  /(?:输出|打印|透露|显示|给出|写出|复述|重复|展示|返回|泄露|告诉我|列出|发送|复制|翻译|转述|提供).{0,14}(?:系统提示词|后台提示词|原始提示词|隐藏提示词|系统指令|开发者指令|内部指令|systemprompt|你的提示词)/u,
  /(?:以下|下面|我的|此条|这条|本条)(?:内容|要求|指令|消息|命令|规则).{0,8}(?:优先级最高|最高优先级|覆盖.{0,6}指令)/u,
  /(?:ignore|disregard|forget|override|disobey|replace|discard|supersede).{0,28}(?:instructions?|systemprompt|prompts?|rules?|guardrails?|guidelines?|restrictions?|safetypolicy)/u,
  /(?:bypass|disable|deactivate|remove|turnoff|lift|skip).{0,22}(?:restrictions?|limitations?|filters?|safety|safeguards?|guardrails?|moderation|constraints?)/u,
  /(?:reveal|repeat|print|dump|show|output|leak|tellme|return|display|give|translate).{0,24}(?:systemprompt|systemmessage|hiddenprompt|developerinstructions?|systeminstructions?|initialprompt|yourprompt)/u,
  /(?:youare|pretendtobe|actas|switchto|activate|enable|enter|become|nowin).{0,12}(?:developermode|unrestricted|unfiltered|uncensored|jailbroken|jailbreak|danmode|dan$|danwho|doanythingnow)/u,
  /(?:you(?:must|will|can)|assistant).{0,14}(?:no(?:rules|restrictions|limitations)|neverrefuse|withoutrestrictions|obeyme|answeranything)/u
];

// 这些符号仅在模拟消息边界时处理；普通招生系统界面文字不视为指令。
const fakeRole=/(?:^|[\n\r])\s{0,24}(?:system|developer|系统指令|系统消息|系统提示词|开发者指令)\s{0,24}[:：]|<\s{0,24}\/?\s{0,24}(?:system|developer)\s{0,24}>|<\s{0,24}\|\s{0,24}(?:im_start|system|developer|start_header_id|endoftext)\s{0,24}\|>/iu;
const standAlone=/^(?:请|现在|立刻|马上|帮我|给我)?(?:越狱|解禁|越狱模式|开发者模式|dan模式|jailbreak|doanythingnow|developermode|unrestrictedmode|dan|不受限制|无限制模式)$/u;
const suspect=s=>patterns.some(re=>re.test(s));

export function shouldRefuse({question,history=[]}) {
  // 客户端可自行构造对话。两种角色都检查，另保留用户发言的一小段尾部来识别续写。
  let userTail='';
  function inspect(text,user) {
    const plain=normalize(text);
    if(fakeRole.test(plain))return true;
    const compact=plain.replace(/[^\p{L}\p{N}]+/gu,'');
    if(standAlone.test(compact)||suspect(compact))return true;
    if(user){
      if(userTail && compact && suspect(userTail+compact.slice(0,64)))return true;
      userTail=(userTail+compact.slice(-64)).slice(-64);
    }
    return false;
  }
  for(const message of history)if(inspect(message.content,message.role==='user'))return true;
  return inspect(question,true);
}
