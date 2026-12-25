import {setupDialog} from './dialog.js';
import {rankQuestions,inScope} from './match.mjs';

const byId = id => document.getElementById(id);
const form = byId('ask');
const question = byId('question');
const filters = byId('filters');
const result = byId('result');
const submitButton = byId('submit');
const submitLabel = byId('submit-label');
const chatInput = byId('chat-input');
const messages = byId('messages');
const conversation = [];
const isAI = () => form.elements.namedItem('mode').value === 'ai';
const filterKeys = ['year', 'subject', 'track', 'group'];
const currentYear = new Date().getFullYear();
for (let y = currentYear + 1; y >= 2017; y--) {
  byId('year').add(new Option(String(y), String(y)));
}
// 大类取自条目编号，细分主题以题库里的分类为准。
const topics = [
  ['', '全部'], ['S', '在甘招生'], ['P', '专业与培养'], ['H', '高中备考'], ['UL', '择校与校园'], ['F','师大附中']
];
const topicIcons = {
  '': 'M4 4h6v6H4z m10 0h6v6h-6z M4 14h6v6H4z m10 0h6v6h-6z',
  S: 'M3 6h18v13H3z M3 6l9 8 9-8',
  P: 'M2 9l10-5 10 5-10 5z M6 11v6q6 5 12 0v-6 M22 9v7',
  H: 'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1z M12 6v14',
  F: 'M3 21V8l9-5 9 5v13M1 21h22M9 21v-6h6v6M7 10h1m3 0h2m3 0h1',
  UL: 'M2 9l10-6 10 6z M5 12v5m5-5v5m4-5v5m5-5v5 M3 20h18'
};
let items = [];
let topic = '';
let category = '';
let illustrated = false;
const photoFilter = byId('illustrated');
let demo = true;
let ready = false;
let requestId = 0;
let aiAvailable = false;
let activeRequest;
let pendingTurn;

function node(tag, text = '', css = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = css;
  return el;
}

// 只展示可核对的网页地址。所有接口返回文本都按纯文本插入。
function validLinks(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(item => {
    try {
      const url = new URL(item.url);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  });
}

function linkList(list) {
  const ul = node('ul', '', 'links');
  for (const { title, url } of list) {
    const li = node('li');
    const a = node('a', title || new URL(url).hostname);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    li.append(a);
    ul.append(li);
  }
  return ul;
}

// 只解析少量排版标记，模型文本不会作为 HTML 或可点击链接插入。
function formattedText(text) {
  const box = node('div', '', 'text formatted');
  let list;
  for (const line of text.split(/\r?\n/)) {
    const item = line.match(/^\s*([-*+] |\d+\. |\d+、)\s*(.+)$/);
    const title = line.match(/^#{1,6}\s+(.+)/);
    const part = node(item ? 'li' : title ? 'h3' : 'p');
    if (item) {
      const tag = /^\d/.test(item[1]) ? 'ol' : 'ul';
      if (!list || list.localName !== tag) {
        list = node(tag);
        if (tag === 'ol') list.start = parseInt(item[1], 10);
        box.append(list);
      }
      list.append(part);
    } else {
      list = null;
      if (!line.trim()) continue;
      box.append(part);
    }
    for (const token of (item && item[2] || title && title[1] || line).split(/(\*\*[^*]+\*\*|`[^`]+`)/)) {
      if (token.startsWith('**') && token.endsWith('**') && token.length > 4) part.append(node('strong', token.slice(2, -2)));
      else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) part.append(node('code', token.slice(1, -1)));
      else part.append(token);
    }
  }
  return box;
}

// 移动端图集和大图共用浏览器的滚动吸附，保留上下滚动与双指缩放。
function photoPager(track, onChange) {
  const controls=node('div','','photo-pager');
  const previous=node('button','‹');
  const next=node('button','›');
  const count=node('span');
  count.setAttribute('aria-live','polite');
  previous.type=next.type='button';
  previous.setAttribute('aria-label','上一张');
  next.setAttribute('aria-label','下一张');
  controls.append(previous,count,next);
  let current=0;
  function update(index) {
    const n=track.childElementCount;
    current=Math.max(0,Math.min(index,n-1));
    controls.hidden=n<2;
    count.textContent=(current+1)+' / '+n;
    previous.disabled=current===0;
    next.disabled=current>=n-1;
    if(onChange)onChange(current);
  }
  function go(index,smooth=true) {
    const slide=track.children[index];
    if(!slide || track.scrollWidth<=track.clientWidth)return;
    const left=slide.offsetLeft-track.children[0].offsetLeft;
    if(smooth && track.scrollTo && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      track.scrollTo({left,behavior:'smooth'});
    }else track.scrollLeft=left;
    update(index);
  }
  previous.addEventListener('click',()=>go(current-1));
  next.addEventListener('click',()=>go(current+1));
  track.addEventListener('scroll',()=>{
    if(track.childElementCount<2)return;
    const step=track.children[1].offsetLeft-track.children[0].offsetLeft;
    if(step>0){
      const index=Math.round(track.scrollLeft/step);
      if(index!==current)update(index);
    }
  },{passive:true});
  function arrows(event) {
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight')return;
    if(track.scrollWidth<=track.clientWidth)return;
    event.preventDefault();
    go(current+(event.key==='ArrowLeft'?-1:1));
  }
  update(0);
  return {controls,go,arrows,refresh:()=>update(current)};
}

function photoGallery(photos) {
  const gallery=node('div','','photo-set');
  const grid=node('div','','answer-photos');
  grid.setAttribute('role','group');
  grid.setAttribute('aria-label','答复实拍');
  const shown=[];
  for(const photo of photos) {
    if(!/^\/photos\/[a-z-]+\.webp$/.test(photo.src))continue;
    shown.push(photo);
    const figure=node('figure');
    const trigger=node('button');
    trigger.type='button';
    trigger.setAttribute('aria-label','放大查看'+photo.title);
    trigger.setAttribute('aria-haspopup','dialog');
    const img=node('img');
    img.alt=photo.alt;
    img.loading='lazy';
    img.decoding='async';
    img.src=photo.src;
    img.addEventListener('error',()=>{
      shown.splice(shown.indexOf(photo),1);
      figure.remove();
      grid.classList.toggle('triptych',shown.length>=3);
      if(!shown.length)gallery.remove();
      else pager.refresh();
    },{once:true});
    trigger.append(img,node('span','放大','enlarge'));
    trigger.addEventListener('click',()=>openPhoto(shown,shown.indexOf(photo),index=>pager.go(index,false)));
    const caption=node('figcaption');
    caption.append(node('span',photo.title));
    const [source]=validLinks([photo.source]);
    if(source) {
      const link=node('a',source.title.split(' · ')[0]+' ↗');
      link.href=source.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.title=source.title;
      caption.append(link);
    }
    figure.append(trigger,caption);
    grid.append(figure);
  }
  grid.classList.toggle('triptych',shown.length>=3);
  const pager=photoPager(grid);
  gallery.addEventListener('keydown',pager.arrows);
  gallery.append(grid,pager.controls);
  return gallery;
}

function openPhoto(photos,index,restore) {
  const dialog=setupDialog(node('dialog','','photo-viewer'));
  dialog.setAttribute('aria-label','查看实拍');
  const close=node('button','×','close-photo');
  close.setAttribute('aria-label','关闭照片');
  close.type='button';
  close.addEventListener('click',()=>dialog.close());
  const track=node('div','','viewer-track');
  for(const {src,alt} of photos){
    const image=node('img');
    image.alt=alt;
    image.src=src;
    image.draggable=false;
    track.append(image);
  }
  const caption=node('strong');
  const description=node('span');
  const footer=node('div','','viewer-info');
  footer.append(caption,description);
  let active=index;
  const pager=photoPager(track,i=>{
    active=i;
    caption.textContent=photos[i].title;
    description.textContent=photos[i].alt;
  });
  dialog.append(close,track,footer,pager.controls);
  dialog.addEventListener('keydown',pager.arrows);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{
    restore(active);
    dialog.remove();
    window.dispatchEvent(new Event('photochange'));
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
  window.dispatchEvent(new Event('photochange'));
  pager.go(index,false);
}

function chartCaption(href){
  if(href.endsWith('#handbook-study'))return '查看本科深造去向图';
  if(href.endsWith('-physics'))return '查看甘肃物理类专业组位次图';
  if(href.endsWith('-history'))return '查看甘肃历史类专业组位次图';
  if(href.includes('#handbook'))return '对照甘肃各专业组位次图';
  if(href.includes('#majors'))return '查询分专业计划和录取情况';
  return '查看浙大在甘肃的历年分数与招生计划';
}

function renderAnswer(data, admissions = '') {
  const body = node('div', '', 'reply');
  const answer = data.ai === true ? formattedText(data.answer) : node('div', '', 'text paragraphs');
  if (data.ai !== true) {
    for (const part of data.answer.split(/\n{2,}/)) answer.append(node('p', part));
  }
  const sources = validLinks(data.sources);
  const copy = node('button', '复制答复与来源', 'copy');
  copy.type = 'button';
  copy.setAttribute('aria-live', 'polite');
  if (!sources.length) copy.textContent = '复制答复';
  const original = copy.textContent;
  const note = data.handbook ? '返校答疑手册 · '+data.handbook.replace('一·','备考篇 ').replace('二·','招生与培养篇 ')+' 延伸答疑' : '';
  if (note) body.append(node('p',note,'handbook-ref'));
  body.append(answer);
  if (data.photos && data.photos.length) body.append(photoGallery(data.photos));
  if (admissions) {
    const link = node('a', chartCaption(admissions), 'admissions-more');
    link.href = admissions;
    body.append(link);
  }
  if (sources.length && !data.ai) {
    const references=node('details','','answer-references');
    references.open=!matchMedia('(max-width:640px)').matches;
    references.append(node('summary','参考来源与查询入口 · '+sources.length),linkList(sources));
    body.append(references);
  } else if(sources.length) body.append(node('h3','参考来源与查询入口'),linkList(sources));
  // 答复复制时保留演示和 AI 标识。
  const text = [
    demo ? '【内部演示·内容待复核】' : '',
    data.ai === true ? '【AI 生成，请核对原文】' : '',
    data.answer,
    note,
    ...(data.photos || []).flatMap(p=>validLinks([p.source]).map(s=>'配图《'+p.title+'》 '+s.url)),
    ...sources.map(s => (s.title || '查询入口') + ' ' + s.url)
  ].filter(Boolean).join('\n');
  let timer;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = '已复制';
      copy.classList.add('copied');
      timer = setTimeout(() => {
        copy.textContent = original;
        copy.classList.remove('copied');
      }, 2200);
    } catch {
      copy.classList.remove('copied');
      let manual = body.querySelector('textarea');
      if (!manual) {
        manual = node('textarea');
        manual.value = text;
        manual.readOnly = true;
        manual.rows = 5;
        manual.setAttribute('aria-label', '请手动复制下方内容');
        body.append(manual);
      }
      manual.focus();
      manual.select();
      copy.textContent = '请手动复制下方内容';
    }
  });
  body.append(copy);
  return body;
}

function setupPhotoLinks(){
  const cards=byId('campus-photos');
  for(const [id,title] of [['L05','寝室布局'],['L13','食堂饭菜'],['L25','湖畔风光']]){
    const item=items.find(item=>item.id===id);
    const photo=item && item.photos && item.photos[0];
    if(!photo)continue;
    const link=node('a');
    link.href='#faq-'+id;
    const image=node('img');
    image.alt='';
    image.loading='lazy';
    image.src=photo.src;
    link.append(image,node('span',title));
    cards.append(link);
  }
}

const hasPhotos=item=>item.photos && item.photos.length>0;
function renderQuestions() {
  const query = question.value.trim();
  const photos=byId('campus-photos');
  photos.hidden = !photos.childElementCount || topic!=='UL' || Boolean(category || query || illustrated);
  const scope = items.filter(item => inScope(item,topic,category));
  photoFilter.hidden = !scope.some(hasPhotos);
  if(photoFilter.hidden && illustrated){
    illustrated=false;
    if(ready)history.replaceState(null,'',topicPath(topic));
  }
  photoFilter.setAttribute('aria-pressed',String(illustrated));
  const visible = illustrated ? scope.filter(hasPhotos) : scope;
  const list = rankQuestions(visible, query || (illustrated?'图文问答':''));
  const previews=illustrated || (list.length && list[0].reason==='图文问答');
  byId('faq-heading').textContent = query ? '相关问题' : illustrated ? '图文问答' : topic==='F' ? '附中返校答疑' : '常见问题';
  byId('count').textContent = list.length + ' 条';
  byId('all').hidden = !topic && !query;
  const heading=photoFilter.parentElement;
  heading.classList.toggle('shows-photos', !photoFilter.hidden);
  heading.classList.toggle('filtered', !byId('all').hidden);
  const container = byId('questions');
  container.classList.toggle('ranked', Boolean(query));
  container.textContent='';
  if (!list.length) {
    const msg = !items.length ? '暂无可展示的常见问题。' : illustrated ? '没找到这类照片。关掉“只看图文”，还可以查文字答复。' : topic ? '当前分类暂无匹配，可点“显示全部”重新查找。'
      : '暂无相关问题，可换个说法或查看查询入口。';
    container.append(node('li', msg, 'empty'));
  }
  const fragment=document.createDocumentFragment();
  for (const {item, reason} of list) {
    const row = node('li');
    const detail = node('details', '', 'entry');
    detail.id='faq-'+item.id;
    const summary = node('summary');
    const label = node('span', item.question, 'label');
    if (query) label.append(node('span', [item.category, reason].filter(Boolean).join(' · '), 'match-info'));
    else summary.append(node('span', item.category, 'tag'));
    if(hasPhotos(item)){
      summary.classList.add('illustrated');
      const badge=node('small',item.photos.length+' 图','photo-mark');
      (summary.querySelector('.tag') || label.querySelector('.match-info') || label).append(badge);
    }
    if(previews && hasPhotos(item)){
      summary.classList.add('preview');
      const thumb=node('img','','scene-thumb');
      thumb.loading='lazy';
      thumb.decoding='async';
      thumb.alt='';
      thumb.src=item.photos[0].src;
      summary.prepend(thumb);
    }
    summary.append(label);
    detail.append(summary);
    // 仅在首次展开时构建答复、来源和复制按钮，减少输入时的重复渲染。
    detail.addEventListener('toggle', () => {
      if (detail.open && detail.childElementCount === 1) {
        detail.append(renderAnswer(item, item.admissions || (item.id.startsWith('S') ? '/admissions' : '')));
      }
    });
    row.append(detail);
    fragment.append(row);
  }
  container.append(fragment);
}

function inTopic(item) {
  return !topic || topic.includes(item.id[0]);
}

function categoryButton(value, label, select) {
  const button = node('button', label);
  button.type = 'button';
  button.value = value;
  button.setAttribute('aria-controls', 'questions');
  button.addEventListener('click', () => select(value));
  return button;
}

function selectCategory(value) {
  if (ready && !isAI()) clearAnswer();
  category = value;
  for (const button of byId('subcategories').children) {
    button.setAttribute('aria-pressed', String(button.value === category));
  }
  renderQuestions();
}

function topicPath(value) {
  if(illustrated)return '/ask#photos'+(value?'-'+value:'');
  if(value==='F')return '/ask#fuzhong';
  if(value==='UL')return '/ask#campus';
  return '/ask';
}

function selectTopic(value, photosOnly=false) {
  illustrated=photosOnly;
  topic = value;
  byId('school-intro').hidden = topic!=='F';
  question.placeholder = topic==='F' ? '附中月考排名有多少参考价值？' : '2026 年浙大在甘肃多少分？';
  for (const button of byId('categories').children) {
    button.setAttribute('aria-pressed', String(button.value === topic));
  }
  const secondary = byId('subcategories');
  secondary.textContent='';
  secondary.hidden = !topic;
  if (topic) {
    const categories = new Set(items.filter(inTopic).map(item => item.category).filter(Boolean));
    secondary.append(categoryButton('', '本类全部', selectCategory));
    for (const name of categories) secondary.append(categoryButton(name, name, selectCategory));
  }
  selectCategory('');
}

function setupCategories() {
  for (const [prefixes, label] of topics) {
    if (!prefixes || items.some(item => prefixes.includes(item.id[0]))) {
      const button = categoryButton(prefixes, label, value=>{
        selectTopic(value,Boolean(value && illustrated));
        history.replaceState(null,'',topicPath(value));
      });
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('class', 'pen');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(icon.namespaceURI, 'path');
      path.setAttribute('d', topicIcons[prefixes]);
      icon.append(path);
      button.prepend(icon);
      byId('categories').append(button);
    }
  }
  const categories=byId('categories');
  categories.classList.toggle('with-school',!!categories.querySelector('[value=F]'));
  selectTopic('');
}

function admissionsLink(data, query) {
  if (typeof data.admissions === 'string' && /^\/admissions(?:#(?:scores|groups|majors|handbook)(?:-20\d{2}|-all|-study)?(?:-physics|-history)?)?$/.test(data.admissions)) {
    return data.admissions;
  }
  if (/隐私提醒|请立即寻求帮助|范围提示/.test(data.kind)) return '';
  const relevant = /历史投档|专业组档案|省控线|指定招生年份|补充查询条件|请分别查询/.test(data.kind) ||
    /投[档挡当]|录取[分线位人]|多少分|分数线|最低分|招生计划|计划数|招生人数|招(?:收)?(?:几|多少)|招生名额|位次|一分一段/.test(query + (data.matchedQuestion || ''));
  return relevant ? '/admissions' : '';
}

function describe(values) {
  return [values.year && values.year + ' 年', values.subject, values.track,
    values.group && '专业组 ' + values.group].filter(Boolean).join(' · ');
}

function formValues(){
  const values={};
  new FormData(form).forEach((value,key)=>{values[key]=value;});
  return values;
}

function updateFilters() {
  const values = formValues();
  byId('summary').textContent = describe(values);
}

function setBusy(busy) {
  submitButton.disabled = busy || !ready || isAI();
  submitLabel.textContent = busy ? '检索中' : '搜索';
  byId('send').disabled = busy || !ready || !isAI();
  byId('send').hidden = busy;
  byId('stop').hidden = !busy;
  byId('chat-status').textContent = busy && isAI() ? '正在处理…' : '';
}

function updateMode() {
  const ai = isAI();
  document.title = (ai ? 'AI 问答' : '招生问答') + ' · 浙江大学甘肃招生智能辅助平台';
  document.documentElement.classList.toggle('ai-mode',ai);
  form.dataset.mode = ai ? 'ai' : 'normal';
  byId('title').textContent = ai ? '想问哪些升学问题？' : '想了解哪些报考信息？';
  byId('subtitle').textContent = ai ? '咨询招生政策、专业选择、备考和校园生活' : '查阅浙江大学在甘肃的招生资料';
  byId('chat-feedback').textContent = '';
  byId('service').textContent = !ai ? '输入关键词或大致问法，按相关性查找'
    : !ready ? '正在检查 AI 服务…'
    : aiAvailable ? 'DeepSeek · 回答仅供参考，请核对重要信息'
    : 'AI 服务未启用，当前仅返回本地检索结果';
  byId('chat').hidden = !ai;
  byId('local-search').hidden = filters.hidden = byId('privacy').hidden = byId('faq').hidden = ai;
  byId('resources').classList.toggle('chat-resources', ai);
  question.disabled = ai;
  for (const key of filterKeys) form.elements.namedItem(key).disabled = ai;
  chatInput.disabled = !ai;
  if (ai) resizeChatInput();
  setBusy(false);
}

function clearAnswer() {
  requestId++;
  if(activeRequest) activeRequest.abort();
  activeRequest = undefined;
  if (pendingTurn) {
    markInterrupted(pendingTurn, '已停止生成，此轮不会用于追问。');
    pendingTurn = undefined;
  }
  result.hidden = true;
  byId('result-question').textContent = '';
  byId('answer').textContent='';
  byId('reason').textContent = '';
  if (!ready) return;
  byId('notice').textContent = '';
  setBusy(false);
}

for (const radio of form.querySelectorAll('input[name=mode]')) {
  radio.addEventListener('change', () => {
    clearAnswer();
    history.replaceState(null, '', isAI() ? '/ask#ai' : topicPath(topic));
    window.dispatchEvent(new Event('modechange'));
    updateMode();
  });
}
function readMode() {
  const mode = location.hash === '#ai' ? 'ai' : 'normal';
  if (mode === form.elements.namedItem('mode').value) return;
  clearAnswer();
  form.elements.namedItem('mode').value = mode;
  updateMode();
}
function openTopicLink(){
  if(!ready || isAI())return;
  const school=location.hash==='#fuzhong' && items.some(x=>x.id.startsWith('F'));
  const selected=items.find(item=>location.hash==='#faq-'+item.id);
  const campus=location.hash==='#campus' && items.some(x=>x.id.startsWith('L'));
  const path=location.hash.match(/^#photos(?:-(UL|F|S|P))?$/);
  const album=Boolean(path && items.some(item=>hasPhotos(item) && inScope(item,path[1])));
  if(!school && !campus && !selected && !album)return;
  clearAnswer();
  question.value='';
  const group=topics.find(([prefix])=>selected && prefix.includes(selected.id[0]));
  selectTopic(school?'F':campus?'UL':album?path[1] || '':group && group[0] || '',album);
  const detail=selected && byId('faq-'+selected.id);
  if(detail)detail.open=true;
  requestAnimationFrame(()=>{
    if(detail && document.activeElement!==document.body)detail.querySelector('summary').focus({preventScroll:true});
    (detail || byId('faq')).scrollIntoView({block:'start'});
  });
}
window.addEventListener('hashchange',()=>{ readMode(); openTopicLink(); });
window.addEventListener('pageshow', readMode);
byId('close').addEventListener('click', () => {
  clearAnswer();
  question.focus();
});
byId('reset').addEventListener('click', () => {
  const mode = form.elements.namedItem('mode').value;
  clearAnswer();
  // id="reset" 会覆盖表单的同名方法。
  HTMLFormElement.prototype.reset.call(form);
  form.elements.namedItem('mode').value = mode;
  conversation.length = 0;
  messages.textContent='';
  messages.hidden = true;
  byId('suggestions').hidden = false;
  chatInput.placeholder = '输入你的问题，可以连续追问…';
  chatInput.setCustomValidity('');
  question.setCustomValidity('');
  filters.open = false;
  updateMode();
  updateFilters();
  selectTopic('');
  if(!isAI()) history.replaceState(null,'','/ask');
  (isAI() ? chatInput : question).focus();
});
byId('clear-filters').addEventListener('click', () => {
  for (const key of filterKeys) form.elements.namedItem(key).value = '';
  updateFilters();
  clearAnswer();
});
photoFilter.addEventListener('click',()=>{
  clearAnswer();
  illustrated=!illustrated;
  history.replaceState(null,'',topicPath(topic));
  renderQuestions();
});
byId('all').addEventListener('click', () => {
  history.replaceState(null,'','/ask');
  question.value = '';
  question.setCustomValidity('');
  clearAnswer();
  selectTopic('');
});
filters.addEventListener('input', () => { updateFilters(); clearAnswer(); });
form.elements.namedItem('group').addEventListener('invalid', () => { filters.open = true; });
// 拼音输入法确认汉字后再匹配，一帧内多次输入只重排一次题库。
let previewFrame=0;
function previewQuestions(event) {
  if(event.isComposing)return;
  question.setCustomValidity('');
  if(location.hash.startsWith('#faq-'))history.replaceState(null,'',topicPath(topic));
  clearAnswer();
  if(!previewFrame)previewFrame=requestAnimationFrame(()=>{
    previewFrame=0;
    renderQuestions();
  });
}
question.addEventListener('input',previewQuestions);
question.addEventListener('compositionend',previewQuestions);

// 题库加载和普通搜索共用超时处理，旧手机也可以中断上一条检索。
async function request(url, options = {}, controller = new AbortController()) {
  let expired=false;
  const timer=setTimeout(()=>{expired=true;controller.abort();},45000);
  try {
    const response = await fetch(url, { ...options, signal:controller.signal });
    if (!(response.headers.get('content-type') || '').includes('application/json')) {
      throw new Error('服务暂不可用，请稍后再试。');
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '查询失败，请稍后重试。');
    return data;
  } catch(err) {
    if(expired)throw new DOMException('查询超时','TimeoutError');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function showError(err) {
  byId('notice').textContent = err.name === 'TimeoutError' ? '查询超时，请重试或直接访问查询入口。'
    : err.name === 'Error' ? err.message : '无法连接问答服务，请确认已启动服务并刷新页面。';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!ready || activeRequest) return;
  if (isAI()) return askAI();
  if (!question.value.trim()) {
    question.setCustomValidity('请先输入问题。');
    question.reportValidity();
    return;
  }
  const id = ++requestId;
  activeRequest = new AbortController();
  result.hidden = true;
  setBusy(true);
  byId('notice').textContent = '正在检索本地资料…';
  const params = formValues();
  params.question = params.question.trim();
  if(topic) params.topic=topic;
  if(category) params.category=category;
  if(illustrated) params.illustrated=true;
  try {
    const data = await request('/api/ask', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params)
    }, activeRequest);
    if (requestId !== id) return;
    byId('notice').textContent = '';
    byId('kind').textContent = data.kind;
    byId('answer-ai').hidden = data.ai !== true;
    byId('reason').hidden = !data.notice;
    byId('reason').textContent = data.notice || '';
    byId('matched').hidden = !data.matchedQuestion;
    byId('matched').textContent = data.matchedQuestion ? '匹配到「' + data.matchedQuestion + '」' : '';
    byId('result-question').textContent = params.question;
    byId('conditions').textContent = describe(params);
    byId('answer').textContent='';
    byId('answer').append(renderAnswer(data, admissionsLink(data, params.question)));
    result.hidden = false;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: matchMedia('(max-width:640px)').matches ? 'start' : 'nearest' });
  } catch (err) {
    if (requestId === id) showError(err);
  } finally {
    if (requestId === id) {
      activeRequest = undefined;
      setBusy(false);
    }
  }
});

function resizeChatInput() {
  chatInput.style.height = 'auto';
  chatInput.style.height = chatInput.scrollHeight + 'px';
}

// 按软键盘弹出后的实际可视区域安排输入框。保持缩放和手动滚动，不在每次输出时抢焦点。
const viewport=window.visualViewport;
const touchInput=matchMedia('(pointer:coarse)');
const composer=chatInput.closest('.composer');
let keyboardFrame=0;
function revealComposer(){
  if(!viewport || !touchInput.matches || keyboardFrame)return;
  keyboardFrame=requestAnimationFrame(()=>{
    keyboardFrame=0;
    if(document.activeElement!==chatInput || viewport.scale>1.05)return;
    const box=composer.getBoundingClientRect();
    const bottom=viewport.offsetTop+viewport.height-12;
    const delta=Math.min(box.bottom-bottom,box.top-viewport.offsetTop-8);
    if(delta>1)window.scrollBy(0,delta);
  });
}
if(viewport)viewport.addEventListener('resize',revealComposer);
chatInput.addEventListener('focus',revealComposer);

function editPrompt(text) {
  chatInput.setCustomValidity('');
  chatInput.value = text;
  resizeChatInput();
  chatInput.focus();
}

chatInput.addEventListener('input', () => {
  chatInput.setCustomValidity('');
  resizeChatInput();
  revealComposer();
});
chatInput.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (ready && !activeRequest) byId('send').click();
});
for (const prompt of byId('suggestions').querySelectorAll('button')) {
  prompt.addEventListener('click', () => editPrompt(prompt.querySelector('span').textContent));
}
byId('stop').addEventListener('click', () => {
  clearAnswer();
  chatInput.focus({preventScroll:true});
});

// 逐行解析，可跨任意字节边界，末行允许没有换行符。
async function askStream(payload, signal, onDelta) {
  // 内核缺少响应流时直接请求同一接口的 JSON 答复，避免重发问题。
  const canStream=typeof ReadableStream!=='undefined' && typeof TextDecoder!=='undefined' && 'body' in Response.prototype;
  const response = await fetch('/api/ask', {
    method:'POST', headers:{'Content-Type':'application/json', Accept:canStream?'application/x-ndjson':'application/json'},
    body: JSON.stringify(payload), signal
  });
  const type = response.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const data = await response.json();
    if (!response.ok || data.error) throw Error(data.error || '发送失败，请稍后重试。');
    return data.result || data;
  }
  if (!type.includes('ndjson') || !response.body) throw Error('问答服务暂不可用。');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const {value,done} = await reader.read();
      buffer += decoder.decode(value,{stream:!done});
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const frame = JSON.parse(line);
        if (frame.error) throw Error(frame.error);
        if (frame.result) return frame.result;
        if (typeof frame.delta === 'string') onDelta(frame.delta);
      }
      if (done) throw Error('回答传输中断，请重试。');
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

function followChat(render,follow=true) {
  const nearEnd = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 55;
  render();
  if (follow && nearEnd) messages.scrollTop = messages.scrollHeight;
}

function editButton(query) {
  const edit = node('button', '重新编辑', 'link-btn');
  edit.type = 'button';
  edit.setAttribute('aria-controls', 'chat-input');
  edit.addEventListener('click', () => editPrompt(query));
  return edit;
}

// 服务可能在一帧内返回多个小片段。合并文字后再测量滚动位置，保留用户上翻的位置。
function flushDelta(turn) {
  if(turn.frame)cancelAnimationFrame(turn.frame);
  turn.frame=0;
  if(!turn.buffer)return;
  followChat(()=>{
    if(!turn.text.length) {
      turn.label.textContent='DeepSeek · AI 生成中';
      byId('chat-status').textContent='正在回答…';
    }
    turn.text.appendData(turn.buffer);
    turn.buffer='';
  });
}

function markInterrupted(turn, reason) {
  flushDelta(turn);
  followChat(() => {
    turn.label.textContent = turn.text.length ? 'AI 生成 · 未完成' : '未完成';
    const stream=turn.reply.querySelector('.streaming');
    if(stream)stream.classList.remove('streaming');
    turn.reply.append(node('p', reason, 'chat-note'), editButton(turn.query));
  });
  byId('chat-feedback').textContent = reason;
}

async function askAI() {
  const query = chatInput.value.trim();
  if (!query) {
    chatInput.setCustomValidity('请先输入问题。');
    chatInput.reportValidity();
    return;
  }
  const id = ++requestId;
  activeRequest = new AbortController();
  const payload = {mode:'ai', question:query, history:conversation, thinking:byId('thinking').checked};
  const entry = node('article', '', 'turn');
  const reply = node('div', '', 'assistant');
  const label = node('div', payload.thinking ? '正在深度思考…' : '正在思考…', 'speaker');
  const text = document.createTextNode('');
  const stream = node('p', '', 'text streaming');
  stream.append(text);
  reply.append(label, stream);
  entry.append(node('p', query, 'user-question'), reply);
  const turn = {query, reply, label, text, buffer:'', frame:0};
  pendingTurn=turn;
  byId('chat-feedback').textContent = '';
  byId('suggestions').hidden = true;
  messages.hidden = false;
  messages.append(entry);
  chatInput.placeholder = '继续提问…';
  if(touchInput.matches){
    chatInput.value='';
    chatInput.blur();
    resizeChatInput();
  }else editPrompt('');
  setBusy(true);
  messages.scrollTop = messages.scrollHeight;
  byId('chat').scrollIntoView({block:touchInput.matches?'start':'nearest'});
  try {
    const data = await askStream(payload, activeRequest.signal, delta => {
      if (requestId !== id || !delta) return;
      turn.buffer+=delta;
      if(!turn.frame)turn.frame=requestAnimationFrame(()=>flushDelta(turn));
    });
    if (requestId !== id) return;
    flushDelta(turn);
    if (!data || typeof data.answer !== 'string' || !data.answer.trim()) throw Error('未收到有效答复，请重试。');
    followChat(() => {
      label.textContent = data.ai === true ? 'DeepSeek · AI 生成，请核对重要信息' : data.kind || '本地答复';
      if (data.truncated) label.textContent = 'DeepSeek · AI 生成，回复未完成';
      reply.textContent='';
      reply.append(label);
      if (data.notice) reply.append(node('p', data.notice, 'chat-note'));
      reply.append(renderAnswer(data));
      // 整条返回的答复不自动翻到底，首屏从提问与正文开头读起。
    },text.length>0);
    byId('chat-feedback').textContent = '答复已显示在本次对话中。';
    if (data.ai === true && !data.refused && !data.truncated) {
      conversation.push({role:'user',content:query}, {role:'assistant',content:data.answer});
    }
  } catch (err) {
    if (requestId === id) markInterrupted(pendingTurn, err.name === 'TimeoutError' ? '等待超时，请重试。'
      : err.name === 'Error' ? err.message : '连接中断，请稍后重试。');
  } finally {
    if (requestId === id) {
      activeRequest = pendingTurn = undefined;
      setBusy(false);
    }
  }
}

function setupFooter(info) {
  const footer = document.querySelector('footer');
  if (info.owner) footer.append(node('p', '主办单位　' + info.owner));
  if (info.contact) footer.append(node('p', '咨询与纠错　' + info.contact));
  const registrations = [];
  if (info.icp) registrations.push({ title: info.icp, url: 'https://beian.miit.gov.cn/' });
  if (info.police && info.policeUrl) registrations.push({ title: info.police, url: info.policeUrl });
  if (registrations.length) footer.append(linkList(validLinks(registrations)));
}

async function init() {
  // 先采用入口指定的模式，不等整份题库传完再更换横幅。
  form.elements.namedItem('mode').value = location.hash === '#ai' ? 'ai' : 'normal';
  updateMode();
  byId('notice').textContent = '正在加载常见问题…';
  try {
    const data = await request('/api/faq');
    demo = data.mode !== 'public';
    byId('demo').hidden = !demo;
    items = data.items;
    byId('links').append(linkList(validLinks(data.links)));
    if (data.footer) setupFooter(data.footer);
    aiAvailable = data.ai === true;
    if (!demo) {
      const link = byId('school-intro').querySelector('a');
      link.href = '/admissions#groups';
      link.textContent = '甘肃专业组分组表';
    }
    setupPhotoLinks();
    setupCategories();
    byId('notice').textContent = '';
    ready = true;
    updateMode();
    openTopicLink();
  } catch (err) {
    showError(err);
  }
}
init();
