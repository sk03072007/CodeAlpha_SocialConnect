const API = '/api';
let token = localStorage.getItem('token');
let me = JSON.parse(localStorage.getItem('me') || 'null');
let scope = 'following';

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;

function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
}

/* ---------- icons ---------- */
const PATHS = {
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  comment: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  out: '<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};
function icon(name, size = 22, filled = false) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="${filled ? 'currentColor' : 'none'}"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));

/* ---------- avatars (colour picked from the username) ---------- */
const GRADS = [
  ['#f9a825', '#d62976'], ['#7b2ff7', '#d62976'], ['#00b4db', '#7b2ff7'],
  ['#11998e', '#38ef7d'], ['#f857a6', '#ff5858'], ['#4facfe', '#00c6a7'],
];
function hash(s) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}
function avatar(name, size = 40, ring = false) {
  const [a, b] = GRADS[hash(name) % GRADS.length];
  const inner = `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:linear-gradient(135deg,${a},${b})">${esc(name.charAt(0).toUpperCase())}</span>`;
  return ring ? `<span class="ring" style="padding:${size > 60 ? 3 : 2}px">${inner}</span>` : inner;
}

/* ---------- theme & toast ---------- */
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('theme', t);
  $('themeBtn').innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
}
$('themeBtn').onclick = () =>
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
setTheme(document.documentElement.dataset.theme || 'light');

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

/* ---------- API helper ---------- */
async function api(path, method = 'GET', body) {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) logout();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}

/* ---------- views ---------- */
function setActive(which) {
  [['navHome', 'tbHome', 'home'], ['navProfile', 'tbProfile', 'profile']].forEach(([n, t, key]) => {
    $(n).classList.toggle('active', which === key);
    $(t).classList.toggle('active', which === key);
  });
}
function showAuth() {
  $('authView').classList.remove('hidden');
  $('appView').classList.add('hidden');
}
function showApp() {
  $('authView').classList.add('hidden');
  $('appView').classList.remove('hidden');
  $('composeAvatar').innerHTML = avatar(me.username, 44, true);
  $('meCard').innerHTML = `
    <div class="me-row">
      <a href="#" class="user-link" data-user="${esc(me.username)}">${avatar(me.username, 56, true)}</a>
      <div><a href="#" class="user-link name" data-user="${esc(me.username)}">${esc(me.username)}</a>
      <small>Your profile</small></div>
    </div>`;
  showHome();
}
function showHome() {
  $('profileView').classList.add('hidden');
  $('homeView').classList.remove('hidden');
  setActive('home');
  window.scrollTo(0, 0);
  loadFeed();
  loadPeople();
}

/* ---------- auth ---------- */
function saveSession(data) {
  token = data.token;
  me = data.user;
  localStorage.setItem('token', token);
  localStorage.setItem('me', JSON.stringify(me));
}
function logout() {
  token = null;
  me = null;
  localStorage.removeItem('token');
  localStorage.removeItem('me');
  showAuth();
}

$('tabLogin').onclick = () => {
  $('tabLogin').classList.add('active');
  $('tabRegister').classList.remove('active');
  $('loginForm').classList.remove('hidden');
  $('registerForm').classList.add('hidden');
  $('authError').textContent = '';
};
$('tabRegister').onclick = () => {
  $('tabRegister').classList.add('active');
  $('tabLogin').classList.remove('active');
  $('registerForm').classList.remove('hidden');
  $('loginForm').classList.add('hidden');
  $('authError').textContent = '';
};

$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    saveSession(await api('/auth/login', 'POST', {
      email: $('loginEmail').value,
      password: $('loginPassword').value,
    }));
    showApp();
  } catch (err) {
    $('authError').textContent = err.message;
  }
};
$('registerForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    saveSession(await api('/auth/register', 'POST', {
      username: $('regUsername').value,
      email: $('regEmail').value,
      password: $('regPassword').value,
    }));
    showApp();
  } catch (err) {
    $('authError').textContent = err.message;
  }
};

/* ---------- navigation ---------- */
['navHome', 'tbHome'].forEach((id) => ($(id).onclick = showHome));
['navProfile', 'tbProfile'].forEach((id) => ($(id).onclick = () => showProfile(me.username)));
['navLogout', 'tbLogout'].forEach((id) => ($(id).onclick = logout));

/* ---------- create post ---------- */
$('postText').oninput = () => {
  const len = $('postText').value.length;
  $('charCount').textContent = len + '/280';
  $('postBtn').disabled = !$('postText').value.trim();
};
$('postBtn').onclick = async () => {
  const text = $('postText').value.trim();
  if (!text) return;
  try {
    await api('/posts', 'POST', { text });
    $('postText').value = '';
    $('charCount').textContent = '0/280';
    $('postBtn').disabled = true;
    toast('Posted');
    loadFeed();
  } catch (err) {
    toast(err.message);
  }
};

/* ---------- feed ---------- */
$('tabFollowing').onclick = () => setScope('following');
$('tabAll').onclick = () => setScope('all');
function setScope(s) {
  scope = s;
  $('tabFollowing').classList.toggle('active', s === 'following');
  $('tabAll').classList.toggle('active', s === 'all');
  loadFeed();
}

function postHTML(p) {
  const mine = p.user._id === me.id;
  const big = p.text.length <= 70 && !p.text.includes('\n');
  const name = esc(p.user.username);
  return `
  <article class="post" data-id="${p._id}">
    <header class="post-head">
      <a href="#" class="user-link" data-user="${name}">${avatar(p.user.username, 38, true)}</a>
      <div class="who">
        <a href="#" class="user-link name" data-user="${name}">${name}</a>
        <span class="time">${timeAgo(p.createdAt)}</span>
      </div>
      ${mine ? `<button class="icon-btn btn-del" aria-label="Delete post">${icon('trash', 19)}</button>` : ''}
    </header>
    <p class="text ${big ? 'big' : ''}">${esc(p.text)}</p>
    <div class="actions">
      <button class="act btn-like ${p.likedByMe ? 'liked' : ''}" aria-label="Like">${icon('heart', 24, p.likedByMe)}</button>
      <button class="act btn-comments" aria-label="Comments">${icon('comment', 24)}</button>
    </div>
    <div class="counts">
      <span class="likes-line"><b>${p.likes}</b> ${p.likes === 1 ? 'like' : 'likes'}</span>
      <button class="link-btn btn-comments comments-line">${commentsLabel(p.commentCount)}</button>
    </div>
    <div class="comments hidden"></div>
  </article>`;
}
const commentsLabel = (n) => (n ? `View ${plural(n, 'comment')}` : 'Add a comment');

function emptyHTML(title, text) {
  return `<div class="empty"><strong>${title}</strong>${text}</div>`;
}

async function loadFeed() {
  try {
    const posts = await api('/posts?scope=' + scope);
    $('feed').innerHTML = posts.length
      ? posts.map(postHTML).join('')
      : scope === 'following'
      ? emptyHTML('Your feed is empty', 'Follow someone from Suggested for you, or switch to Everyone.')
      : emptyHTML('No posts yet', 'Write the first one above.');
  } catch (err) {
    $('feed').innerHTML = emptyHTML('Could not load posts', esc(err.message));
  }
}

/* ---------- suggested people ---------- */
async function loadPeople() {
  try {
    const users = await api('/users');
    $('people').innerHTML = users.length
      ? users.map((u) => `
        <div class="person">
          <a href="#" class="user-link" data-user="${esc(u.username)}">${avatar(u.username, 46, true)}</a>
          <div class="p-info">
            <a href="#" class="user-link name" data-user="${esc(u.username)}">${esc(u.username)}</a>
            <small>${esc(u.bio || 'Suggested for you')}</small>
          </div>
          <button class="follow-btn ${u.isFollowing ? 'following' : ''}" data-id="${u._id}">
            ${u.isFollowing ? 'Following' : 'Follow'}</button>
        </div>`).join('')
      : '<small style="color:var(--muted)">No other people yet. Invite a friend to sign up.</small>';
  } catch (err) {
    $('people').textContent = err.message;
  }
}

/* ---------- comments ---------- */
async function loadComments(postId, box, art) {
  const list = await api(`/posts/${postId}/comments`);
  box.innerHTML =
    list.map((c) => `
      <div class="comment">${avatar(c.user.username, 28)}
        <p><a href="#" class="user-link name" data-user="${esc(c.user.username)}">${esc(c.user.username)}</a>${esc(c.text)}</p>
      </div>`).join('') +
    `<div class="comment-form">
       <input class="comment-input" maxlength="200" placeholder="Add a comment" />
       <button class="btn-send">Post</button>
     </div>`;
  art.querySelector('.comments-line').textContent = commentsLabel(list.length);
}

/* ---------- likes ---------- */
function burst(art) {
  const h = document.createElement('div');
  h.className = 'burst';
  h.innerHTML = icon('heart', 90, true);
  art.appendChild(h);
  setTimeout(() => h.remove(), 700);
}
async function toggleLike(art, onlyLike = false) {
  const btn = art.querySelector('.btn-like');
  if (onlyLike && btn.classList.contains('liked')) return burst(art);
  const r = await api(`/posts/${art.dataset.id}/like`, 'POST');
  btn.classList.toggle('liked', r.likedByMe);
  btn.innerHTML = icon('heart', 24, r.likedByMe);
  art.querySelector('.likes-line').innerHTML = `<b>${r.likes}</b> ${r.likes === 1 ? 'like' : 'likes'}`;
  if (r.likedByMe) {
    btn.classList.remove('pop');
    void btn.offsetWidth;
    btn.classList.add('pop');
    burst(art);
  }
}

/* ---------- click handling (posts, people, profile) ---------- */
async function handleClick(e) {
  const link = e.target.closest('.user-link');
  if (link) {
    e.preventDefault();
    return showProfile(link.dataset.user);
  }

  const followBtn = e.target.closest('.follow-btn, .p-follow');
  if (followBtn) {
    try {
      const r = await api(`/users/${followBtn.dataset.id}/follow`, 'POST');
      if (followBtn.dataset.profile) return showProfile(followBtn.dataset.profile);
      followBtn.textContent = r.isFollowing ? 'Following' : 'Follow';
      followBtn.classList.toggle('following', r.isFollowing);
      if (scope === 'following') loadFeed();
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  const art = e.target.closest('.post');
  if (!art) return;
  try {
    if (e.target.closest('.btn-like')) {
      await toggleLike(art);
    } else if (e.target.closest('.btn-del')) {
      if (!confirm('Delete this post?')) return;
      await api(`/posts/${art.dataset.id}`, 'DELETE');
      art.remove();
      toast('Post deleted');
    } else if (e.target.closest('.btn-comments')) {
      const box = art.querySelector('.comments');
      box.classList.toggle('hidden');
      if (!box.classList.contains('hidden')) {
        await loadComments(art.dataset.id, box, art);
        box.querySelector('.comment-input').focus();
      }
    } else if (e.target.closest('.btn-send')) {
      const input = art.querySelector('.comment-input');
      const text = input.value.trim();
      if (!text) return;
      await api(`/posts/${art.dataset.id}/comments`, 'POST', { text });
      await loadComments(art.dataset.id, art.querySelector('.comments'), art);
      art.querySelector('.comment-input').focus();
    }
  } catch (err) {
    toast(err.message);
  }
}
['feed', 'profilePosts', 'people', 'profileHeader', 'meCard'].forEach((id) =>
  $(id).addEventListener('click', handleClick)
);
['feed', 'profilePosts'].forEach((id) => {
  // double-click a post's text to like it
  $(id).addEventListener('dblclick', (e) => {
    const art = e.target.closest('.post');
    if (art && e.target.closest('.text')) toggleLike(art, true).catch((err) => toast(err.message));
  });
  // press Enter to send a comment
  $(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('comment-input')) {
      e.preventDefault();
      e.target.closest('.post').querySelector('.btn-send').click();
    }
  });
});

/* ---------- profile ---------- */
async function showProfile(username) {
  $('homeView').classList.add('hidden');
  $('profileView').classList.remove('hidden');
  window.scrollTo(0, 0);
  try {
    const u = await api('/users/' + encodeURIComponent(username));
    setActive(u.isMe ? 'profile' : '');
    const action = u.isMe
      ? '<button class="p-follow following" id="editBio">Edit bio</button>'
      : `<button class="p-follow ${u.isFollowing ? 'following' : ''}" data-id="${u._id}" data-profile="${esc(u.username)}">
           ${u.isFollowing ? 'Following' : 'Follow'}</button>`;
    $('profileHeader').innerHTML = `
      <div class="p-top">
        ${avatar(u.username, 92, true)}
        <div class="p-main">
          <div class="p-row"><h2>${esc(u.username)}</h2>${action}</div>
          <div class="stats">
            <span><b>${u.posts.length}</b> ${u.posts.length === 1 ? 'post' : 'posts'}</span>
            <span><b>${u.followers}</b> ${u.followers === 1 ? 'follower' : 'followers'}</span>
            <span><b>${u.following}</b> following</span>
          </div>
        </div>
      </div>
      <p class="p-bio">${esc(u.bio || (u.isMe ? 'Add a bio so people know who you are.' : 'No bio yet.'))}</p>`;
    if (u.isMe) {
      $('editBio').onclick = async () => {
        const bio = prompt('Your bio (up to 160 characters):', u.bio || '');
        if (bio === null) return;
        try {
          await api('/users/me', 'PUT', { bio });
          showProfile(u.username);
        } catch (err) {
          toast(err.message);
        }
      };
    }
    $('profilePosts').innerHTML = u.posts.length
      ? u.posts.map(postHTML).join('')
      : emptyHTML('No posts yet', u.isMe ? 'Your posts will show up here.' : `${esc(u.username)} hasn't posted yet.`);
  } catch (err) {
    $('profileHeader').innerHTML = emptyHTML('Profile not found', esc(err.message));
  }
}

/* ---------- start ---------- */
if (token && me) showApp();
else showAuth();
