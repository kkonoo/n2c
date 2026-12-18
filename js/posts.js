// 게시판 공통: Firestore에서 글 불러오기와 HTML 만들기
// 글 내용은 관리자가 쓴 그대로 보여 주고, 버튼·안내 문구만 한국어/영어 두 벌로 넣어요.
import { enabled, firestore } from './firebase.js';

export { enabled };

// 두 언어를 함께 넣으면 고른 언어만 보여요 (css/style.css의 [lang] 규칙)
export const bi = (ko, en) => `<span lang="ko">${ko}</span><span lang="en">${en}</span>`;

export const BOARDS = {
  notices: { ko: '공지사항', en: 'Notices' },
  seminars: { ko: '세미나/워크숍', en: 'Seminars & Workshops' },
  news: { ko: '사업단 소식', en: 'News' },
};

export const boardType = v => (v in BOARDS ? v : 'notices');
// 세미나·워크숍 글은 따로 모아 두지만, 게시판에서는 사업단 소식 안에 이 말머리로 함께 보여요
export const listType = type => (type === 'seminars' ? 'news' : type);
export const SEMINAR_TAG = '세미나/워크숍';

const DAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
const DAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const MSG = {
  empty: bi('아직 올라온 글이 없어요.', 'No posts yet.'),
  failed: bi('글을 불러오지 못했어요. 잠시 후 다시 열어 주세요.', 'Could not load posts. Please try again later.'),
};

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const dotDate = d => d.replaceAll('-', '.');
const dayIndex = d => new Date(d + 'T00:00:00').getDay();
export const weekday = d => DAY_KO[dayIndex(d)];           // 메일 본문용 (한국어)
export const weekdayBi = d => bi(DAY_KO[dayIndex(d)], DAY_EN[dayIndex(d)]);
export function today() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
const isNew = d => Date.now() - new Date(d + 'T00:00:00') < 7 * 864e5;
export const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);
// 첨부 링크가 사진인지: 이름이나 주소가 사진 확장자로 끝나면 (주소는 safeUrl을 거친 것)
export const IMAGE = /\.(jpe?g|png|gif|webp)$/i;
// 구글 드라이브 파일 공유 링크(…/file/d/ID/view, open?id=ID, uc?id=ID)는 파일 ID를 꺼내 사진으로 보여 줘요
// (드라이브에서 ‘링크가 있는 모든 사용자’로 공유해야 보여요)
export function driveId(u) {
  try {
    const x = new URL(u);
    if (!/^(drive|docs)\.google\.com$/.test(x.hostname)) return null;
    const id = x.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] || (/^\/(open|uc|thumbnail)$/.test(x.pathname) && x.searchParams.get('id'));
    return /^[\w-]{10,}$/.test(id || '') ? id : null;
  } catch { return null; }
}
export const isImage = l => IMAGE.test(l.label || '') || IMAGE.test(new URL(l.url).pathname) || !!driveId(l.url);
// 사진 <img>: 드라이브 링크는 이미지 주소로 바꾸고, 안 열리면 드라이브 미리보기 주소로 한 번 더
export function photoImg(url, alt = '') {
  const id = driveId(url);
  const src = id ? `https://lh3.googleusercontent.com/d/${id}=w1600` : url;
  const fallback = id ? ` onerror="this.onerror=null;this.src='https://drive.google.com/thumbnail?id=${id}&amp;sz=w1600'"` : '';
  return `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy"${fallback}>`;
}
export const postUrl = (type, id) => `post.html?type=${type}&id=${encodeURIComponent(id)}`;

// 쪽 번호: 1 … 4 5 6 … 20 처럼 처음·끝과 지금 쪽 둘레만
export function pageNumbers(cur, last) {
  const keep = [...new Set([1, cur - 2, cur - 1, cur, cur + 1, cur + 2, last])].filter(n => n >= 1 && n <= last).sort((a, b) => a - b);
  return keep.flatMap((n, i) => (i && n - keep[i - 1] > 1 ? ['…', n] : [n]));
}

// 줄바꿈은 그대로, 빈 줄은 문단, 주소는 링크로
export function renderBody(text) {
  return String(text || '').trim().split(/\n{2,}/).map(para =>
    '<p>' + esc(para)
      .replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${driveId(u.replaceAll('&amp;', '&')) ? photoImg(u.replaceAll('&amp;', '&')) : u}</a>`)
      .replace(/\n/g, '<br>') + '</p>'
  ).join('');
}

// 분류마다 색이 달라요 (css/style.css의 .tag[data-cat])
function tag(category) {
  return category ? `<span class="tag" data-cat="${esc(category)}">${esc(category)}</span>` : '';
}

export function postItem(type, p, pinnedRow = false) {
  return `<li${pinnedRow ? ' class="pinned"' : ''}><a href="${postUrl(type, p.id)}">
    ${tag(p.category)}
    <span class="title">${esc(p.title)}</span>
    ${isNew(p.date) ? '<span class="badge-new" aria-label="New">N</span>' : ''}
    <time datetime="${p.date}">${dotDate(p.date)}</time>
  </a></li>`;
}

export function seminarItem(p, withTitle = false) {
  const [y, m, d] = p.date.split('-');
  const who = p.speaker || p.title;
  const sub = [p.affiliation, withTitle && p.speaker ? p.title : ''].filter(Boolean);
  return `<li${p.date >= today() ? ' class="upcoming"' : ''}><a href="${postUrl('seminars', p.id)}">
    <time class="date-tile" datetime="${p.date}"><small>${y}.${m}</small><b>${d}</b><span>${weekdayBi(p.date)}</span></time>
    <div><strong>${esc(who)}</strong>${sub.map(s => `<p>${esc(s)}</p>`).join('')}</div>
  </a></li>`;
}

// 소식 카드: 첫 사진을 위에 보여 주고, 사진이 없으면 로고를 넣어요
export function newsCard(p) {
  const photo = (p.links || []).find(l => safeUrl(l.url) && isImage(l));
  return `<a class="news-card" href="${postUrl('news', p.id)}">
    <span class="news-thumb">${photo ? photoImg(photo.url) : '<img class="logo" src="img/n2c-mark.png" alt="">'}</span>
    ${tag(p.category)}<h3>${esc(p.title)}</h3><time datetime="${p.date}">${dotDate(p.date)}</time>
  </a>`;
}

const toPost = d => ({ id: d.id, ...d.data() });
const byDateDesc = (a, b) => b.date.localeCompare(a.date);

// 최신순 n개. after(마지막 문서)를 주면 그 다음부터
export async function listPosts(type, n, after) {
  const { db, fs } = await firestore();
  const parts = [fs.collection(db, type), fs.orderBy('date', 'desc'), fs.limit(n)];
  if (after) parts.splice(2, 0, fs.startAfter(after));
  const snap = await fs.getDocs(fs.query(...parts));
  return { posts: snap.docs.map(toPost), last: snap.docs.at(-1) };
}

// 게시판의 글을 모두 최신순으로 (소식과 세미나를 섞어 보여 줄 때)
export async function allPosts(type) {
  const { db, fs } = await firestore();
  const snap = await fs.getDocs(fs.query(fs.collection(db, type), fs.orderBy('date', 'desc')));
  return snap.docs.map(toPost);
}

// 게시판의 글 수 (글을 내려받지 않고 세기만 해요)
export async function countPosts(type) {
  const { db, fs } = await firestore();
  return (await fs.getCountFromServer(fs.collection(db, type))).data().count;
}

export async function pinnedPosts(type) {
  const { db, fs } = await firestore();
  const snap = await fs.getDocs(fs.query(fs.collection(db, type), fs.where('pinned', '==', true)));
  return snap.docs.map(toPost).sort(byDateDesc);
}

// 분류가 같은 공지 (예: 규정, 모집)
export async function categoryPosts(type, category) {
  const { db, fs } = await firestore();
  const snap = await fs.getDocs(fs.query(fs.collection(db, type), fs.where('category', '==', category)));
  return snap.docs.map(toPost).sort(byDateDesc);
}

export async function getPost(type, id) {
  const { db, fs } = await firestore();
  const d = await fs.getDoc(fs.doc(db, type, id));
  return d.exists() ? toPost(d) : null;
}
