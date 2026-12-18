// 게시판 목록(board.html)과 글 보기(post.html)
import {
  enabled, BOARDS, boardType, listType, SEMINAR_TAG, listPosts, allPosts, countPosts, getPost, MSG, bi, pageNumbers,
  postItem, postUrl, today, esc, dotDate, weekdayBi, renderBody, safeUrl, IMAGE, isImage, photoImg,
} from './posts.js';

const SIZES = [10, 25, 50, 100];
const DAYS = [['일', 'Sun'], ['월', 'Mon'], ['화', 'Tue'], ['수', 'Wed'], ['목', 'Thu'], ['금', 'Fri'], ['토', 'Sat']];
const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SIZE_KEY = 'n2c-board-page-size';
const params = new URLSearchParams(location.search);
const type = boardType(params.get('type'));
const board = listType(type);   // 세미나 글은 사업단 소식 게시판에 속해요
const label = BOARDS[board];
const main = document.getElementById('content');
const setTitle = (ko, en) => window.n2cSetTitle?.(`${ko} | 천연나노융합사업단`, `${en} | Natural Nano Convergence Center`);
const msg = html => `<p class="msg">${html}</p>`;
// 목록의 몇째 쪽에서 왔으면 그 쪽으로 돌아가요
const from = document.referrer ? new URL(document.referrer) : null;
const listHref = from?.origin === location.origin && from.pathname.endsWith('/board.html') && listType(from.searchParams.get('type')) === board
  ? from.href : `board.html?type=${board}`;
const backBtn = `<a class="back-btn" href="${esc(listHref)}">${bi('목록으로', 'Back to list')}</a>`;

document.getElementById('pageTitle').innerHTML = bi(label.ko, label.en);
document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.type === board));
setTitle(label.ko, label.en);

const fail = err => {
  console.error(err);
  main.innerHTML = msg(MSG.failed);
};

if (!enabled) {
  main.innerHTML = msg(bi('게시판은 Firebase를 연결하면 보여요.', 'The board will appear once it is connected.'));
} else if (document.body.dataset.page === 'board') {
  showBoard().catch(fail);
} else {
  showPost().catch(fail);
}

// 한 쪽에 몇 개: 주소의 &size=, 없으면 이 브라우저에 고른 것, 그것도 없으면 25개
function pageSize() {
  const asked = Number(params.get('size'));
  if (SIZES.includes(asked)) return asked;
  try {
    const saved = Number(localStorage.getItem(SIZE_KEY));
    if (SIZES.includes(saved)) return saved;
  } catch { /* 기본 25개 */ }
  return 25;
}

// 고정 글은 쪽마다 맨 위에 따로 보여 주고, 쪽 번호 목록에서는 빼요.
// 전체 글 수만 세고, 보려는 쪽까지만 불러와요 (주소의 &page=)
async function showBoard() {
  if (board === 'notices') return showNotices();
  if (board === 'news' && params.get('view') !== 'list') return showCalendar();
  const PAGE = pageSize();
  const total = await countPosts(type);
  if (!total) {
    main.innerHTML = msg(MSG.empty);
    return;
  }
  const lastPage = Math.max(1, Math.ceil(total / PAGE));
  const page = Math.min(lastPage, Math.max(1, parseInt(params.get('page'), 10) || 1));
  const { posts } = await listPosts(type, page * PAGE);
  drawList(PAGE, page, lastPage, total, posts.slice((page - 1) * PAGE).map(p => postItem(type, p)).join(''));
}

// 공지사항은 세미나·워크숍 글과 섞어 날짜순으로 보여 줘요 (글이 많지 않아 모두 불러와요)
async function showNotices() {
  const PAGE = pageSize();
  const [notices, seminars] = await Promise.all([allPosts('notices'), allPosts('seminars')]);
  const pinned = notices.filter(p => p.pinned);
  const rest = [
    ...notices.filter(p => !p.pinned).map(p => ({ ...p, board: 'notices' })),
    ...seminars.map(p => ({ ...p, board: 'seminars', category: SEMINAR_TAG })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const total = pinned.length + rest.length;
  if (!total) {
    main.innerHTML = msg(MSG.empty);
    return;
  }
  const lastPage = Math.max(1, Math.ceil(rest.length / PAGE));
  const page = Math.min(lastPage, Math.max(1, parseInt(params.get('page'), 10) || 1));
  drawList(PAGE, page, lastPage, total,
    pinned.map(p => postItem('notices', p, true)).join('')
    + rest.slice((page - 1) * PAGE, page * PAGE).map(p => postItem(p.board, p)).join(''));
}

// 사업단 소식: 월간 캘린더와 그달 목록. 소식 글은 쓴 날, 행사 글(소식, 공지의 '행사' 분류)은 개최일(eventDate, 없으면 쓴 날), 세미나·워크숍은 여는 날에 보여요.
// 달은 주소의 &month=2026-12, 없으면 이번 달
async function showCalendar() {
  const [news, seminars, notices] = await Promise.all([allPosts('news'), allPosts('seminars'), allPosts('notices')]);
  const items = [
    ...news.map(p => ({ ...p, board: 'news', date: p.eventDate || p.date })),
    ...notices.filter(p => p.category === '행사').map(p => ({ ...p, board: 'notices', date: p.eventDate || p.date })),
    ...seminars.map(p => ({ ...p, board: 'seminars', category: SEMINAR_TAG })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const now = today();
  let [y, m] = (/^\d{4}-\d{2}$/.test(params.get('month') || '') ? params.get('month') : now.slice(0, 7)).split('-').map(Number);

  const draw = () => {
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    const inMonth = items.filter(p => p.date.startsWith(ym));
    const first = new Date(y, m - 1, 1).getDay();
    const days = new Date(y, m, 0).getDate();
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<div class="cal-d off"></div>');
    for (let d = 1; d <= days; d++) {
      const date = `${ym}-${String(d).padStart(2, '0')}`;
      const dow = (first + d - 1) % 7;
      const cls = ['cal-d', dow === 0 && 'sun', dow === 6 && 'sat', date === now && 'today'].filter(Boolean).join(' ');
      const chips = inMonth.filter(p => p.date === date)
        .map(p => `<a class="tag chip" data-cat="${esc(p.category || '')}" href="${postUrl(p.board, p.id)}" title="${esc(p.title)}">${esc(p.title)}</a>`).join('');
      cells.push(`<div class="${cls}"><b>${d}</b>${chips}</div>`);
    }
    while (cells.length % 7) cells.push('<div class="cal-d off"></div>');
    const week = DAYS.map(([ko, en], i) => `<div class="cal-w${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}">${bi(ko, en)}</div>`).join('');
    const row = p => `<li><a href="${postUrl(p.board, p.id)}">
        <time datetime="${p.date}">${p.date.slice(5).replace('-', '.')}</time>${p.category ? `<span class="tag" data-cat="${esc(p.category)}">${esc(p.category)}</span>` : ''}
        <strong>${esc(p.title)}</strong>
        ${p.place || p.time ? `<small>${esc([p.place, p.time].filter(Boolean).join(' | '))}</small>` : ''}
      </a></li>`;
    main.innerHTML = `<div class="cal-wrap">
      <div class="cal">
        <div class="cal-top">
          <strong>${bi(`${y}년 ${m}월`, `${MONTH_EN[m - 1]} ${y}`)}</strong>
          <span class="cal-nav">
            <button type="button" data-step="-1" aria-label="이전 달 Previous month">‹</button>
            <button type="button" data-step="1" aria-label="다음 달 Next month">›</button>
          </span>
        </div>
        <div class="cal-grid">${week}${cells.join('')}</div>
      </div>
      <div class="cal-list">
        <div class="cal-list-head"><strong>${bi(`${m}월 소식`, MONTH_EN[m - 1])}</strong>
          <a class="more" href="board.html?type=news&view=list">${bi('전체 목록', 'All posts')}</a></div>
        <ul>${inMonth.length ? inMonth.map(row).join('') : `<li class="empty">${bi('이달에는 소식이 없어요.', 'Nothing this month.')}</li>`}</ul>
      </div>
    </div>`;
    main.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
      m += Number(b.dataset.step);
      if (m < 1) { m = 12; y--; }
      if (m > 12) { m = 1; y++; }
      history.replaceState(null, '', `board.html?type=news&month=${y}-${String(m).padStart(2, '0')}`);
      draw();
      main.querySelector(`[data-step="${b.dataset.step}"]`).focus();
    }));
  };
  draw();
}

function drawList(PAGE, page, lastPage, total, rows) {
  const href = n => `board.html?type=${board}&page=${n}&size=${PAGE}`;
  const step = (n, label, aria) => (n >= 1 && n <= lastPage
    ? `<a href="${href(n)}" aria-label="${aria}">${label}</a>` : `<span class="off" aria-hidden="true">${label}</span>`);
  main.innerHTML = `<ul class="post-list">${rows}</ul>
    <div class="page-bar">
      <span class="page-count">${bi(`전체 ${total}개`, `${total} posts`)}</span>
      ${lastPage > 1 ? `<nav class="page-nav" aria-label="쪽 Pages">
        ${step(page - 1, '‹', '이전 쪽 Previous page')}
        ${pageNumbers(page, lastPage).map(n => (n === '…' ? '<span class="gap">…</span>'
          : n === page ? `<span class="on" aria-current="page">${n}</span>` : `<a href="${href(n)}">${n}</a>`)).join('')}
        ${step(page + 1, '›', '다음 쪽 Next page')}
      </nav>` : ''}
      <label class="page-size">${bi('한 쪽에', 'Per page')}
        <select>${SIZES.map(n => `<option value="${n}"${n === PAGE ? ' selected' : ''}>${n}</option>`).join('')}</select>
      </label>
    </div>`;
  main.querySelector('.page-size select').addEventListener('change', e => {
    try { localStorage.setItem(SIZE_KEY, e.target.value); } catch { /* 주소의 size로 이어가요 */ }
    location.href = `board.html?type=${board}&size=${e.target.value}`;
  });
}

async function showPost() {
  const id = params.get('id');
  const p = id && await getPost(type, id);
  if (!p) {
    main.innerHTML = msg(bi('글을 찾을 수 없어요.', 'Post not found.')) + backBtn;
    return;
  }
  setTitle(p.title, p.title);
  const meta = type === 'seminars'
    ? [[bi('일시', 'When'), `${dotDate(p.date)} (${weekdayBi(p.date)}) ${esc(p.time || '')}`.trim()],
       [bi('연사·강사', 'Speaker'), esc([p.speaker, p.affiliation].filter(Boolean).join(' · '))],
       [bi('장소', 'Venue'), esc(p.place || '')]]
    : [[bi('작성일', 'Date'), dotDate(p.date)],
       [bi('개최일', 'Event date'), p.eventDate ? `${dotDate(p.eventDate)} (${weekdayBi(p.eventDate)})` : ''],
       [bi('장소', 'Venue'), esc(p.place || '')]];
  const cat = type === 'seminars' ? SEMINAR_TAG : p.category;
  const links = (p.links || []).filter(l => safeUrl(l.url));
  // 사진 첨부는 본문 위에 그림으로 보여 줘요 (소식 사진, 세미나 포스터 등)
  const photos = links.filter(isImage);
  const files = links.filter(l => !isImage(l));
  main.innerHTML = `<article class="article">
    <p class="article-cat"><a href="board.html?type=${board}">${bi(label.ko, label.en)}</a>${cat ? `<span class="tag" data-cat="${esc(cat)}">${esc(cat)}</span>` : ''}</p>
    <h1>${esc(p.title)}</h1>
    <dl class="article-meta">${meta.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${photos.length ? `<div class="article-photos">${photos.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${photoImg(l.url, (l.label || '').replace(IMAGE, ''))}</a>`).join('')}</div>` : ''}
    <div class="article-body">${renderBody(p.body)}</div>
    ${files.length ? `<ul class="attach">${files.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || l.url)}</a></li>`).join('')}</ul>` : ''}
    ${backBtn}
  </article>`;
}
