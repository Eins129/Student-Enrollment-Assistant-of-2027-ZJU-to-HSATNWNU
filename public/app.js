'use strict';

const byId = id => document.getElementById(id);
const form = byId('ask');
const question = byId('question');
const filters = byId('filters');
const result = byId('result');
const submitButton = byId('submit');
const submitLabel = byId('submit-label');
const isAI = () => form.elements.namedItem('mode').value === 'ai';
const filterKeys = ['year', 'subject', 'track', 'group'];
const currentYear = new Date().getFullYear();
for (let y = currentYear + 1; y >= currentYear - 7; y--) {
  byId('year').add(new Option(String(y), String(y)));
}
let items = [];
let category = '';
let demo = true;
let ready = false;
let requestId = 0;
let aiAvailable = false;
let activeRequest;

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

function renderAnswer(data) {
  const body = node('div', '', 'reply');
  const answer = node('p', data.answer, 'text');
  const insight = data.ai === true && typeof data.insight === 'string' ? data.insight.trim() : '';
  const sources = validLinks(data.sources);
  const candidates = validLinks(data.candidates);
  const copy = node('button', '复制答复与来源', 'copy');
  copy.type = 'button';
  copy.setAttribute('aria-live', 'polite');
  if (!sources.length) copy.textContent = '复制答复';
  const original = copy.textContent;
  body.append(answer);
  if (insight) {
    const explanation = node('section', '', 'insight');
    explanation.append(node('h3', 'AI 解读'), node('p', insight, 'text'));
    body.append(explanation);
  }
  if (sources.length) body.append(node('h3', '参考来源与查询入口'), linkList(sources));
  if (candidates.length) body.append(node('h3', '联网检索线索，待核对', 'pending'), linkList(candidates));
  // 未经核实的搜索线索不随答复复制，保留演示和 AI 标识。
  const text = [
    demo ? '【内部演示·内容待复核】' : '',
    data.ai === true && !insight ? '【AI 生成，请核对原文】' : '',
    data.answer,
    insight ? '【AI 解读，请核对原文】\n' + insight : '',
    ...sources.map(s => (s.title || '查询入口') + ' ' + s.url)
  ].filter(Boolean).join('\n');
  let timer;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = '已复制';
      timer = setTimeout(() => { copy.textContent = original; }, 2200);
    } catch {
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

function normalize(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');
}

function renderQuestions() {
  const query = normalize(question.value);
  const list = items.filter(item => {
    if (category && item.category !== category) return false;
    if (!query) return true;
    return [item.question, item.category, ...(item.keywords || [])].some(value => {
      const term = normalize(value);
      return term.includes(query) || (term.length >= 2 && query.includes(term));
    });
  });
  byId('count').textContent = list.length + ' 条';
  byId('all').hidden = !category && !query;
  const container = byId('questions');
  container.replaceChildren();
  if (!list.length) {
    const msg = !items.length ? '暂无可展示的常见问题。' : '没有匹配的常见问题，可在上方提交问题或查看查询入口。';
    container.append(node('p', msg, 'empty'));
  }
  for (const item of list) {
    const detail = node('details', '', 'entry');
    const summary = node('summary');
    summary.append(node('span', item.category, 'tag'), node('span', item.question, 'label'));
    detail.append(summary, renderAnswer(item));
    container.append(detail);
  }
}

function renderCategory() {
  for (const button of byId('categories').children) {
    button.setAttribute('aria-pressed', String(button.value === category));
  }
  renderQuestions();
}

function setupCategories() {
  const categories = new Set(items.map(item => item.category).filter(Boolean));
  for (const value of ['', ...categories]) {
    const button = node('button', value || '全部');
    button.type = 'button';
    button.value = value;
    button.addEventListener('click', () => {
      category = value;
      renderCategory();
    });
    byId('categories').append(button);
  }
  renderCategory();
}

function describe(values) {
  return [values.year && values.year + ' 年', values.subject, values.track,
    values.group && '专业组 ' + values.group].filter(Boolean).join(' · ');
}

function updateFilters() {
  const values = Object.fromEntries(new FormData(form));
  byId('summary').textContent = describe(values);
}

function setBusy(busy) {
  submitButton.disabled = busy || !ready;
  submitLabel.textContent = busy ? (isAI() ? '整理中' : '检索中') : (isAI() ? 'AI 搜索' : '搜索');
  form.setAttribute('aria-busy', String(busy));
}

function updateMode() {
  form.dataset.mode = isAI() ? 'ai' : 'normal';
  byId('service').textContent = !isAI() ? '在本地招生资料中检索'
    : !ready ? '正在检查 AI 服务…'
    : aiAvailable ? 'DeepSeek 根据招生资料整理答复，请核对来源'
    : 'AI 服务未启用，当前仅返回本地检索结果';
  question.placeholder = isAI() ? '强基计划适合谁？' : '2025 年浙大甘肃投档线';
  setBusy(false);
}

function clearAnswer() {
  requestId++;
  activeRequest?.abort();
  activeRequest = undefined;
  result.hidden = true;
  byId('result-question').textContent = '';
  byId('answer').replaceChildren();
  byId('reason').textContent = '';
  if (!ready) return;
  byId('notice').textContent = '';
  setBusy(false);
}

for (const radio of form.elements.namedItem('mode')) {
  radio.addEventListener('change', () => {
    clearAnswer();
    updateMode();
  });
}
byId('close').addEventListener('click', () => {
  clearAnswer();
  question.focus();
});
byId('reset').addEventListener('click', () => {
  // id="reset" 会覆盖表单的同名方法。
  HTMLFormElement.prototype.reset.call(form);
  category = '';
  question.setCustomValidity('');
  filters.open = false;
  clearAnswer();
  updateMode();
  updateFilters();
  renderCategory();
  question.focus();
});
byId('clear-filters').addEventListener('click', () => {
  for (const key of filterKeys) form.elements.namedItem(key).value = '';
  updateFilters();
  clearAnswer();
});
byId('all').addEventListener('click', () => {
  category = '';
  question.value = '';
  question.setCustomValidity('');
  clearAnswer();
  renderCategory();
});
filters.addEventListener('input', () => { updateFilters(); clearAnswer(); });
form.elements.namedItem('group').addEventListener('invalid', () => { filters.open = true; });
question.addEventListener('input', () => {
  question.setCustomValidity('');
  clearAnswer();
  renderQuestions();
});

async function request(url, options = {}) {
  const timeout = AbortSignal.timeout(45000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const response = await fetch(url, { ...options, signal });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('服务暂不可用，请稍后再试。');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '查询失败，请稍后重试。');
  return data;
}

function showError(err) {
  byId('notice').textContent = err.name === 'TimeoutError' ? '查询超时，请重试或直接访问查询入口。'
    : err.name === 'Error' ? err.message : '无法连接问答服务，请确认已启动服务并刷新页面。';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!ready || activeRequest) return;
  if (!question.value.trim()) {
    question.setCustomValidity('请先输入问题。');
    question.reportValidity();
    return;
  }
  const id = ++requestId;
  activeRequest = new AbortController();
  result.hidden = true;
  setBusy(true);
  byId('notice').textContent = isAI() && aiAvailable ? '正在检索资料并整理答复…' : '正在检索本地资料…';
  const params = Object.fromEntries(new FormData(form));
  params.question = params.question.trim();
  try {
    const data = await request('/api/ask', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params),
      signal: activeRequest.signal
    });
    if (requestId !== id) return;
    byId('notice').textContent = '';
    byId('kind').textContent = data.kind;
    byId('ai').hidden = data.ai !== true;
    byId('ai').textContent = data.insight ? '含 AI 解读，请核对原文' : 'AI 生成，请核对原文';
    byId('reason').hidden = !data.notice;
    byId('reason').textContent = data.notice || '';
    byId('result-question').textContent = params.question;
    byId('conditions').textContent = describe(params);
    byId('answer').replaceChildren(renderAnswer(data));
    result.hidden = false;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'nearest' });
  } catch (err) {
    if (requestId === id) showError(err);
  } finally {
    if (requestId === id) {
      activeRequest = undefined;
      setBusy(false);
    }
  }
});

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
  byId('notice').textContent = '正在加载常见问题…';
  try {
    const data = await request('/api/faq');
    demo = data.mode !== 'public';
    byId('demo').hidden = !demo;
    items = data.items;
    byId('links').append(linkList(validLinks(data.links)));
    if (data.footer) setupFooter(data.footer);
    aiAvailable = data.ai === true;
    setupCategories();
    byId('notice').textContent = '';
    ready = true;
    updateMode();
  } catch (err) {
    showError(err);
  }
}
init();
