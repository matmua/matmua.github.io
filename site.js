'use strict';
const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const chinese = document.documentElement.lang === 'zh-CN';
const nav = one('#nav');
const menu = one('.menu-toggle');
const theme = one('.theme');
const language = one('.locale');
const altPage = language.getAttribute('href');
const papers = all('.paper-dialog');
const filters = all('[data-filter]');
const cards = one('.cards');
const viewer = one('#lightbox');
const stage = one('.image-stage', viewer);
const zoom = one('button', stage);
const mainLinks = all('nav a');
const sections = all('main>section,.appointment,#all-papers,#personal-tools,#service,footer');
let filter = 'all';
let focusSection = 'profile';
let activePaper = null;
let previousHash = '';
let scheduled = false;

// Keep navigation and the language link in sync with the visible section.
function languageTarget() {
  const query = new URLSearchParams();
  if (filter !== 'all') query.set('view', filter);
  if (document.documentElement.dataset.mode === 'dark' || location.protocol === 'file:') {
    query.set('mode', document.documentElement.dataset.mode || 'light');
  }
  const target = activePaper?.id || focusSection;
  language.href = altPage + (query.size ? '?' + query : '') + (target === 'profile' ? '' : '#' + target);
  if (activePaper) one('.paper-lang', activePaper).href = language.href;
}
function trackPosition() {
  const top = one('.mast').offsetHeight + 92;
  focusSection = sections.filter(el => el.getBoundingClientRect().top < top).at(-1)?.id || 'profile';
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) focusSection = 'contact';
  const current = one('#' + focusSection)?.closest('main>section,footer')?.id;
  const key = current === 'contact' ? 'awards' : current;
  for (const link of mainLinks) {
    if (link.hash === '#' + key) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
  languageTarget();
  scheduled = false;
}
function scheduleTrack() {
  if (!scheduled) requestAnimationFrame(trackPosition);
  scheduled = true;
}
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('click', e => { if (!menu.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});
document.addEventListener('focusin',e => { if (!e.target.closest('.mast')) setMenu(false); });
matchMedia('(max-width:850px)').addEventListener('change', () => setMenu(false));

function setTheme(dark) {
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(dark));
  one('meta[name="theme-color"]').content = dark ? '#10151f' : '#ffffff';
  languageTarget();
}
setTheme(document.documentElement.dataset.mode === 'dark');
try {
  if (new URLSearchParams(location.search).has('mode')) {
    localStorage.setItem('tg-mode',document.documentElement.dataset.mode);
  }
} catch {}
theme.addEventListener('click', () => {
  const dark = document.documentElement.dataset.mode !== 'dark';
  setTheme(dark);
  try { localStorage.setItem('tg-mode', dark ? 'dark' : 'light'); } catch {}
  const url = new URL(location.href);
  if (url.searchParams.has('mode')) {
    url.searchParams.delete('mode');
    replaceURL(url);
  }
});

function replaceURL(url) {
  try { history.replaceState(null, '', url); } catch {}
}
function applyFilter(key, updateQuery) {
  filter = filters.some(f => f.dataset.filter === key) ? key : 'all';
  for (const btn of filters) btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter));
  one('.lead-note').hidden = filter !== 'lead';
  for (const row of all('.entry')) row.hidden = filter === 'lead' && row.dataset.lead !== '1';
  const rows = all('.entry');
  const shown = rows.filter(row => !row.hidden).length;
  one('.archive-header h3 span').textContent = shown === rows.length ? String(rows.length) : shown + ' / ' + rows.length;
  if (updateQuery) {
    const url = new URL(location.href);
    if (filter === 'all') url.searchParams.delete('view');
    else url.searchParams.set('view', filter);
    url.hash = 'all-papers';
    replaceURL(url);
  }
  trackPosition();
}
filters.forEach(btn => btn.addEventListener('click', () => applyFilter(btn.dataset.filter, true)));
applyFilter(new URLSearchParams(location.search).get('view'), false);
one('.jump-list').addEventListener('click', event => {
  if (!(event.ctrlKey || event.metaKey || event.shiftKey)) applyFilter('all', true);
});

// The hash is also a shareable paper identifier. Native dialogs supply the
// focus trap, Escape key and focus restoration, including for nested figures.
function openPaper(paper, direct = false) {
  if (!paper || paper.open) return;
  if (activePaper) activePaper.close();
  const featured = one('[data-paper="' + paper.id + '"]', cards);
  const parent = featured ? '#publications' : '#all-papers';
  previousHash = direct ? parent : location.hash;
  activePaper = paper;
  if (direct) {
    const row = one('.entry [data-paper="' + paper.id + '"]').closest('.entry');
    if (row.hidden) applyFilter('all', false);
    if (featured) one(parent).scrollIntoView({behavior:'instant'});
    else row.scrollIntoView({block:'center', behavior:'instant'});
  }
  paper.showModal();
  paper.scrollTop = 0;
  if (!direct) {
    const url = new URL(location.href);
    url.hash = paper.id;
    replaceURL(url);
  }
  languageTarget();
}
for (const link of all('[data-paper]')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const paper = document.getElementById(link.dataset.paper);
    if (paper && paper.showModal) { event.preventDefault(); openPaper(paper); }
  });
}
for (const dialog of all('dialog')) {
  one('[data-close]', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const r = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom)) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog !== activePaper) return;
    if (location.hash === '#' + dialog.id) {
      const url = new URL(location.href);
      url.hash = previousHash;
      replaceURL(url);
    }
    activePaper = null;
    trackPosition();
  });
}
function followLink() {
  const paper = papers.find(item => '#' + item.id === location.hash);
  if (paper) openPaper(paper, true);
  else if (activePaper) activePaper.close();
  scheduleTrack();
}
window.addEventListener('hashchange',followLink);
window.addEventListener('pageshow',followLink);
window.addEventListener('scroll',scheduleTrack,{passive:true});
window.addEventListener('resize',scheduleTrack);
followLink();

for (const item of all('[data-lightbox]')) {
  item.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || !viewer.showModal) return;
    event.preventDefault();
    const text = item.dataset.caption || one('img',item).alt;
    const caption = one('#caption');
    caption.textContent = text;
    for (const [url, label] of [[item.dataset.source, chinese ? '图片来源' : 'Photo source'],
                                [item.dataset.program, chinese ? '奖学金介绍' : 'Scholarship details']]) {
      if (!url) continue;
      const link = document.createElement('a');
      link.textContent = label + ' ↗';
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      caption.append(' ', link);
    }
    one('img',stage).src = item.href;
    one('img',stage).alt = text;
    zoom.setAttribute('aria-pressed','false');
    viewer.showModal();
    stage.scrollTo(0,0);
  });
}
zoom.addEventListener('click', e => {
  const r = zoom.getBoundingClientRect();
  const x = e.detail ? (e.clientX-r.left) / r.width : .5;
  const y = e.detail ? (e.clientY-r.top) / r.height : .5;
  const enlarge = zoom.getAttribute('aria-pressed') !== 'true';
  zoom.setAttribute('aria-pressed', String(enlarge));
  stage.scrollTo(enlarge ? zoom.clientWidth*x - stage.clientWidth/2 : 0,
                 enlarge ? zoom.clientHeight*y - stage.clientHeight/2 : 0);
});

const copy = one('#copy');
const statusText = one('.email [role=status]');
let clearMessage;
copy.addEventListener('click',async () => {
  const address = one('.email a');
  try {
    await navigator.clipboard.writeText(address.textContent);
    statusText.textContent = chinese ? '已复制' : 'Copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const ok = document.execCommand('copy');
    statusText.textContent = ok ? (chinese ? '已复制' : 'Copied') : (chinese ? '请手动复制已选中的邮箱' : 'Select and copy the address');
    if (ok) selection.removeAllRanges();
  }
  clearTimeout(clearMessage);
  clearMessage = setTimeout(() => { statusText.textContent = ''; }, 2200);
});

