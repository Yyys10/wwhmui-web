'use strict';
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const root = document.documentElement;
const statusLine = one('.status');
const preferred = matchMedia('(prefers-color-scheme: dark)');
let choice;
try { choice = localStorage.getItem('wwhm.theme'); } catch {}
function theme() {
  const dark = choice ? choice === 'dark' : preferred.matches;
  root.dataset.theme = dark ? 'dark' : 'light';
  const label = dark ? '切换到浅色' : '切换到深色';
  const path = dark
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'
    : '<path d="M21 14A9.4 9.4 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z"/>';
  one('#theme').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" aria-hidden="true">'+path+'</svg>';
  one('#theme').title = label;
  one('#theme').setAttribute('aria-label',label);
}
theme();
preferred.addEventListener('change',theme);
one('#theme').onclick = () => {
  choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('wwhm.theme',choice); } catch {}
  theme();
};

async function clipboard(text) {
  if (navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); return; } catch {}
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  document.body.append(field);
  field.select();
  try { if (!document.execCommand('copy')) throw Error('无法写入剪贴板，请选中文字后复制'); }
  finally { field.remove(); }
}
let noticeTimer;
document.addEventListener('click',async event => {
  const button = event.target.closest('[data-copy], #share');
  if (!button || button.dataset.copied) return;
  const label = button.textContent;
  try {
    const icon=button.closest('[data-preview]');
    if (icon && !document.getElementById(button.dataset.copy)) await showIcon(icon,true);
    await clipboard(button.id === 'share' ? location.href : document.getElementById(button.dataset.copy).textContent);
    button.dataset.copied = 'true';
    button.textContent = '已复制';
    statusLine.textContent = '已复制'+label.replace('复制','');
    setTimeout(() => { button.textContent = label; delete button.dataset.copied; },1400);
  } catch (error) { statusLine.textContent = error.message; }
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { statusLine.textContent = ''; },1800);
});

const panels = all('.mobile button');
function drawer(visible) {
  for (const item of panels) {
    document.getElementById(item.getAttribute('aria-controls')).classList.toggle('shown', item===visible);
    item.setAttribute('aria-expanded',String(item===visible));
  }
  if (shade) shade.hidden = !visible;
}
for (const item of panels) item.onclick = () => drawer(item.getAttribute('aria-expanded')==='true' ? null : item);
const shade=one('#shade');
if (shade) shade.onclick = () => drawer();
matchMedia('(max-width:980px)').addEventListener('change', () => drawer());
for (const link of all('#rail a, #outline a')) link.addEventListener('click', () => drawer());
const current = one('#rail a[aria-current]');
if (current && current.offsetTop > one('#rail').clientHeight-60) {
  one('#rail').scrollTop = current.offsetTop - one('#rail').clientHeight/3;
}

const words = str => str.toLowerCase().trim().split(/\s+/).filter(Boolean);
const filter = one('#filter');
const group = one('#group');
const iconBatches=new Map();
function readIcons(path) {
  if (!iconBatches.has(path)) {
    iconBatches.set(path,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=path;
      script.onload=()=>{ resolve(script.icons); script.remove(); };
      script.onerror=()=>{
        script.remove();
        iconBatches.delete(path);
        reject(Error('无法读取图标预览，请检查 '+path));
      };
      document.head.append(script);
    }));
  }
  return iconBatches.get(path);
}
const nearby=new Set();
async function showIcon(card,copying=false) {
  const slot=card.querySelector('.swatches');
  if (slot.firstChild) return;
  const items=await readIcons(card.dataset.preview);
  if ((copying || nearby.has(card)) && !slot.firstChild) slot.innerHTML=items[card.id];
}
if (group) {
  // Keep a buffer in both directions. Only the lightweight index remains
  // mounted for distant cards, so their search and hash targets stay valid.
  const observer=new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting) {
        nearby.add(target);
        showIcon(target).catch(error=>{ statusLine.textContent=error.message; });
      } else if (nearby.delete(target)) {
        target.querySelector('.swatches').replaceChildren();
      }
    }
  },{rootMargin:'1200px 0px'});
  for (const card of all('[data-preview]')) observer.observe(card);
}
const cards = all('[data-terms]').map(card=>({card,terms:card.dataset.terms.toLowerCase(),group:card.dataset.group}));
function filterCards() {
  const terms = words(filter.value);
  const selectedGroup = group?.value;
  let n = 0;
  for (const item of cards) {
    const hidden = Boolean(selectedGroup && selectedGroup !== item.group) ||
                   !terms.every(word=>item.terms.includes(word));
    if (item.card.hidden !== hidden) item.card.hidden = hidden;
    if (!hidden) ++n;
  }
  for (const section of all('.collection')) section.hidden = !section.querySelector('[data-terms]:not([hidden])');
  one('#count').textContent = n ? n+' / '+cards.length+' 项' : '没有匹配项，请换个关键词或清除筛选。';
}
if (filter) {
  filter.addEventListener('input',filterCards);
  group?.addEventListener('change',filterCards);
  filterCards();
}
const prop = one('#property-filter');
const common = one('#common');
const rows = all('#properties + .tools + .table tbody tr');
function filterProps() {
  const terms = words(prop.value);
  let n=0;
  for (const row of rows) {
    row.hidden = (common?.checked && !row.cells[0].querySelector('small')) || !terms.every(word => row.textContent.toLowerCase().includes(word));
    if (!row.hidden) ++n;
  }
  one('#row-count').textContent = n ? n+' / '+rows.length+' 个属性' : '找不到该属性，请清除筛选后重试。';
}
if (prop) {
  prop.addEventListener('input',filterProps);
  common?.addEventListener('change',filterProps);
  filterProps();
}

const outline = all('#outline a').map(link=>[link,document.getElementById(decodeURIComponent(link.hash.slice(1)))]);
let activeLink;
function spy() {
  const top = parseFloat(getComputedStyle(root).scrollPaddingTop) + 8;
  const match = outline.findLast(([,node])=>node && node.getBoundingClientRect().top<=top && node.getClientRects().length);
  const link = (match || outline[0])?.[0];
  if (!link || activeLink === link) return;
  activeLink?.removeAttribute('aria-current');
  link.setAttribute('aria-current','location');
  const side = one('#outline');
  if (link.offsetTop < side.scrollTop || link.offsetTop+link.offsetHeight > side.scrollTop+side.clientHeight)
    side.scrollTop = link.offsetTop-70;
  activeLink = link;
}
let pending=false;
window.addEventListener('scroll',()=>{
  if (!pending) requestAnimationFrame(()=>{ spy(); pending=false; });
  pending=true;
},{passive:true});
function reveal() {
  let target;
  try { target=document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return; }
  if (!target) return;
  if (target.closest('.collection[hidden]')) { filter.value=''; filterCards(); }
  if (prop && target.closest('tr[hidden]')) { prop.value=''; if(common) common.checked=false; filterProps(); }
  if (filter && target.closest('[hidden]')) {
    filter.value=''; if(group) group.value=''; filterCards();
  }
  for (let parent=target; parent; parent=parent.parentElement) {
    if (parent.tagName==='DETAILS') parent.open=true;
  }
  target.scrollIntoView({block:'start',inline:'nearest'});
}
window.addEventListener('hashchange',reveal);
window.addEventListener('load',()=>{ reveal(); spy(); });

const handbookBase=document.currentScript.src;
const search=one('#search'), panel=one('#panel'), results=one('#results');
let loaded, selected=-1;
function loadIndex() {
  if (!loaded) loaded = new Promise((resolve,reject)=>{
    const src=document.createElement('script');
    src.src=new URL('search-index.js',handbookBase).href;
    src.onload=()=>resolve(window.humuiIndex.map(([title,hint,href])=>({
      title,href,name:title.toLowerCase(),text:(title+' '+hint).toLowerCase()
    })));
    src.onerror=reject;
    document.head.append(src);
  });
  return loaded;
}
function dismiss() {
  panel.hidden=true;
  search.removeAttribute('aria-activedescendant');
  selected=-1;
}
let revision=0;
async function find() {
  const q=words(search.value), turn=++revision;
  dismiss();
  results.replaceChildren();
  if (!q.length) return;
  let index;
  try { index=await loadIndex(); }
  catch { loaded=null; statusLine.textContent='文档搜索加载失败，请刷新后重试。'; return; }
  if (turn!==revision) return;
  const query=q.join(' '), hits=new Map();
  const member=query.replace(/^wwhm\./,'');
  for (const row of index) {
    if (!q.every(w=>row.text.includes(w))) continue;
    const exact=row.name===query || row.name===member;
    const score=exact ? 0 : row.name.startsWith(query) ? 1 : row.name.includes(query) ? 2 : 3;
    if (!hits.has(row.href) || hits.get(row.href).score>score) hits.set(row.href,{...row,score});
  }
  const top=[...hits.values()].sort((a,b)=>a.score-b.score).slice(0,40);
  one('#matches').textContent = !top.length ? '没有匹配项。试试更短的关键词。'
    : hits.size+' 项匹配'+(hits.size>40?'，显示前 40 项':'');
  if (!top.length) top.push({title:'按任务选组件',href:'components.html#tasks'});
  for (const row of top) {
    const li=document.createElement('li'), link=document.createElement('a'), badge=document.createElement('small');
    link.href=new URL(row.href,handbookBase).href;
    link.id='hit-'+results.children.length;
    link.textContent=row.title;
    badge.textContent=row.href.startsWith('api-')?'API':row.href.startsWith('component-')?'组件':
      row.href.startsWith('icons.')?'图标':row.href.startsWith('../')?'示例':'指南';
    link.append(badge); li.append(link); results.append(li);
  }
  panel.hidden=false;
}
search.addEventListener('focus',find);
search.addEventListener('input',find);
search.addEventListener('keydown',e=>{
  if (panel.hidden || e.isComposing) return;
  const items=all('#results a');
  if (e.key==='Enter') { e.preventDefault(); items[Math.max(selected,0)]?.click(); return; }
  if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  items[selected]?.classList.remove('selected');
  selected=selected===-1 && e.key==='ArrowUp' ? items.length-1 :
           (selected+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
  items[selected].classList.add('selected');
  search.setAttribute('aria-activedescendant',items[selected].id);
  items[selected].scrollIntoView({block:'nearest'});
});
document.addEventListener('keydown',e=>{
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k') {
    e.preventDefault(); drawer(); search.focus(); search.select();
  }
  if (e.key==='Escape') {
    ++revision; dismiss(); drawer(); search.blur();
  }
});
document.addEventListener('click',e=>{
  if (!e.target.closest('.search') || e.target.closest('#results a')) { ++revision; dismiss(); }
});
document.addEventListener('focusin',e=>{ if (!e.target.closest('.search')) {++revision; dismiss();} });

// Tokenize only visible snippets. Source stays text, including literal markup.
function highlight(node) {
  const pattern = /("(?:\\.|[^"\\])*"|'[^'\n]*')|(\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--.*?-->)|(\b(?:if|else|return|const|int|bool|void|char|static|auto|struct|typedef|enum|true|false|class|NULL|cmake|Copy-Item|Resolve-Path)\b)|(\$\w+|<\/?[\w.-]+|\b(?:Wwhm|wwhm_|WWHM_)\w+|\b[\w-]+(?==))/g;
  const source=node.textContent, out=document.createDocumentFragment();
  let from=0;
  for (const m of source.matchAll(pattern)) {
    out.append(source.slice(from,m.index));
    const span=document.createElement('span');
    span.className=m[1]?'str':m[2]?'note':m[3]?'kw':'op';
    span.textContent=m[0]; out.append(span); from=m.index+m[0].length;
  }
  out.append(source.slice(from));
  node.replaceChildren(out);
}
const syntax=new IntersectionObserver(entries=>{
  for (const entry of entries) if (entry.isIntersecting) {
    syntax.unobserve(entry.target); highlight(entry.target);
  }
},{rootMargin:'250px'});
for (const node of all('pre code')) syntax.observe(node);
