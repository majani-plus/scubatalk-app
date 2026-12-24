// Demo mode's ScubaBoard: the SDK's mock site, serving XenForo-shaped pages built from `data.ts`. Only the
// markup the SDK's parsers read is rendered. Nothing here talks to the network.
import { createMockSite, reply, type MockRoute } from 'scubatalk-sdk/testing';
import {
  ABOUT,
  ABOUT_HTML,
  ALERT_REACTIONS,
  ALERTS,
  CATEGORIES,
  CHAT,
  CHAT_ONLINE,
  CONVERSATIONS,
  type DemoMember,
  type DemoThread,
  lastActivity,
  ME,
  MEMBERS,
  SKETCH,
  THREADS,
  VISITOR,
  type Who,
} from './data';

const BASE = '/community';
const ORIGIN = 'https://scubaboard.com';
const now = () => Math.floor(Date.now() / 1000);
const time = (agoMin: number) => `<time class="u-dt" data-timestamp="${now() - agoMin * 60}"></time>`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);

const forums = CATEGORIES.flatMap((c) => c.forums);
const forumOf = (id: number) => forums.find((f) => f.id === id)!;
const forumUrl = (id: number) => `${BASE}/forums/${slug(forumOf(id).title)}.${id}/`;
const threadUrl = (t: DemoThread) => `${BASE}/threads/${slug(t.title)}.${t.id}/`;
const memberUrl = (m: DemoMember) => `${BASE}/members/${m.name.toLowerCase()}.${m.id}/`;
const postId = (t: DemoThread, i: number) => t.id * 100 + i + 1;
const threadById = (id: number) => THREADS.find((t) => t.id === id);
const memberById = (id: number) => Object.values(MEMBERS).find((m) => m.id === id);

/** No `<img>`: avatars draw as initials in the app, and nothing loads from the site. */
const user = (w: Who) => {
  const m = MEMBERS[w];
  return `<a href="${memberUrl(m)}" class="username" dir="auto" data-user-id="${m.id}">${esc(m.name)}</a>`;
};
const avatar = (w: Who) =>
  `<a href="${memberUrl(MEMBERS[w])}" class="avatar avatar--s" data-user-id="${MEMBERS[w].id}"></a>`;
const pairs = (k: string, v: string) => `<dl class="pairs pairs--justified"><dt>${k}</dt><dd>${v}</dd></dl>`;

/** A logged-in page as the demo account, with the bits the SDK reads from every page. */
function page(o: { title?: string; canonical?: string; head?: string; body: string }) {
  return `<!DOCTYPE html><html data-template="demo" data-logged-in="true" data-csrf="1700000000,00000000000000000000000000000000"><head>${
    o.canonical ? `<link rel="canonical" href="${ORIGIN}${o.canonical}" />` : ''
  }</head><body>
<a href="${BASE}/account/" class="p-navgroup-link p-navgroup-link--user"><span class="avatar avatar--xxs avatar-u${ME.id}-xxs"></span><span class="p-navgroup-linkText">${ME.name}</span></a>
<div class="p-body-header">${o.head ?? ''}${o.title ? `<h1 class="p-title-value">${o.title}</h1>` : ''}</div>
<div class="p-body-pageContent">${o.body}</div></body></html>`;
}
const html = (body: string) => reply.html(body);
/** XenForo JSON mode, with the unread counts for the tab badges. */
const json = (body: object = {}) =>
  reply.json({
    status: 'ok',
    visitor: {
      conversations_unread: String(VISITOR.conversations),
      alerts_unviewed: String(VISITOR.alerts),
      total_unread: String(VISITOR.conversations + VISITOR.alerts),
    },
    ...body,
  });

// ---------------------------------------------------------------- forums and thread lists

function node(f: (typeof forums)[number]) {
  const latest = THREADS.filter((t) => t.forum === f.id).sort((a, b) => lastActivity(a) - lastActivity(b))[0];
  const last = latest && latest.posts.reduce((a, b) => (b.ago < a.ago ? b : a));
  return `<div class="node node--forum node--id${f.id}${f.unread ? ' node--unread' : ''}">
<div class="node-main"><h3 class="node-title"><a href="${forumUrl(f.id)}">${esc(f.title)}</a></h3><div class="node-description">${esc(f.description)}</div>
<div class="node-stats">${pairs('Threads', f.threads)}${pairs('Messages', f.messages)}</div></div>
${
  latest
    ? `<div class="node-extra"><a href="${threadUrl(latest)}unread" class="node-extra-title">${esc(latest.title)}</a><div class="node-extra-user">${user(last.by)}</div>${time(last.ago)}</div>`
    : ''
}</div>`;
}

function threadItem(t: DemoThread, watched = false) {
  const last = t.posts.reduce((a, b) => (b.ago < a.ago ? b : a));
  return `<div class="structItem structItem--thread js-threadListItem-${t.id}${t.unread ? ' is-unread' : ''}">
<div class="structItem-cell structItem-cell--icon"><div class="structItem-iconContainer">${avatar(t.by)}</div></div>
<div class="structItem-cell structItem-cell--main">${watched ? `<input type="checkbox" name="thread_ids[]" value="${t.id}" />` : ''}
<div class="structItem-title"><a href="${threadUrl(t)}" data-tp-primary="on">${t.prefix ? `<span class="label label--primary">${t.prefix}</span>` : ''}${esc(t.title)}</a></div>
<div class="structItem-minor"><ul class="structItem-parts"><li>${user(t.by)}</li><li class="structItem-startDate">${time(t.ago)}</li><li><a href="${forumUrl(t.forum)}">${esc(forumOf(t.forum).title)}</a></li></ul></div></div>
<div class="structItem-cell structItem-cell--meta">${pairs('Replies', String(t.replies))}${pairs('Views', t.views)}</div>
<div class="structItem-cell structItem-cell--latest">${time(last.ago)}<div class="structItem-minor">${user(last.by)}</div></div></div>`;
}

const byActivity = (list: DemoThread[]) => [...list].sort((a, b) => lastActivity(a) - lastActivity(b));
const threadList = (list: DemoThread[], watched = false) =>
  `<div class="structItemContainer">${byActivity(list)
    .map((t) => threadItem(t, watched))
    .join('\n')}</div>`;

const forumList = (art: Art) =>
  page({
    title: 'Forums',
    canonical: `${BASE}/forums/`,
    body:
      CATEGORIES.map(
        (c) =>
          `<div class="block block--category block--category${c.id}"><div class="block-container"><h2 class="block-header"><a href="${BASE}/categories/${slug(c.title)}.${c.id}/">${esc(c.title)}</a></h2><div class="block-body">${c.forums.map(node).join('\n')}</div></div></div>`,
      ).join('\n') + adUnits(art),
  });

function forumPage(id: number, art: Art) {
  const f = forumOf(id);
  if (!f) return reply.notFound('forum');
  return html(
    page({
      title: esc(f.title),
      canonical: forumUrl(id),
      head: `<div class="p-description">${esc(f.description)}</div>`,
      body: `<a href="${forumUrl(id)}post-thread">Post thread</a>${threadList(THREADS.filter((t) => t.forum === id))}${adUnits(art)}`,
    }),
  );
}

const watchedForums = () =>
  page({
    title: 'Watched forums',
    body: forums
      .filter((f) => f.id === 31 || f.id === 22)
      .map((f) =>
        node(f).replace(
          '</div>\n<div class="node-extra">',
          '<ul class="node-bonus"><li>New messages</li><li>Alerts</li></ul></div>\n<div class="node-extra">',
        ),
      )
      .join('\n'),
  });

// ---------------------------------------------------------------- threads

function post(t: DemoThread, i: number, art: Art) {
  const x = t.posts[i];
  const id = postId(t, i);
  const m = MEMBERS[x.by];
  const mine = x.by === 'me';
  const votes =
    x.votes === undefined
      ? ''
      : `<div class="contentVote"><a class="contentVote-vote${mine ? ' is-disabled' : ''}" data-vote="up"></a><span class="js-voteCount" data-score="${x.votes}">${x.votes}</span><a class="contentVote-vote${mine ? ' is-disabled' : ''}" data-vote="down"></a></div>`;
  const reactions = x.reactions
    ? `<div class="reactionsBar"><ul class="reactionSummary">${x.reactions.ids
        .map(
          (r) =>
            `<li><span class="reaction reaction--small" data-reaction-id="${r}"><img title="${['', 'Like', 'Brilliant', 'Bullseye', 'Thanks'][r]}" /></span></li>`,
        )
        .join('')}</ul><a class="reactionsBar-link" href="${BASE}/posts/${id}/reactions">${x.reactions.text}</a></div>`
    : '';
  return `<article class="message message--post js-post${x.unread ? ' is-unread' : ''}${x.solution ? ' message--solution' : ''}" data-content="post-${id}" id="js-post-${id}">
<div class="message-inner"><div class="message-cell message-cell--user"><section class="message-user">
<div class="message-avatar">${avatar(x.by)}</div>
<div class="message-userDetails"><h4 class="message-name">${user(x.by)}</h4><h5 class="userTitle message-userTitle">${esc(m.title)}</h5>${banners(m, art)}</div></section></div>
<div class="message-cell message-cell--main"><header class="message-attribution"><ul class="message-attribution-main"><li><a href="${threadUrl(t)}post-${id}">${time(x.ago)}</a></li></ul>
<ul class="message-attribution-opposite"><li><a href="${threadUrl(t)}post-${id}">#${i + 1}</a></li></ul></header>${votes}
<div class="message-content"><div class="message-body"><div class="bbWrapper">${x.html.replace(SKETCH, art.sketch)}</div></div></div>
<footer class="message-footer"><div class="message-actionBar actionBar">${mine ? `<a href="${BASE}/posts/${id}/edit" class="actionBar-action actionBar-action--edit">Edit</a>` : ''}</div>${reactions}</footer>
</div></div></article>`;
}

function poll(t: DemoThread) {
  if (!t.poll) return '';
  const total = t.poll.results.reduce((n, [, v]) => n + v, 0);
  return `<div class="block js-pollContainer-${t.id}"><div class="block-container"><h2 class="block-header">${esc(t.poll.question)}</h2><div class="block-body"><ul class="listPlain">${t.poll.results
    .map(
      ([text, votes, mine]) =>
        `<li class="pollResult${mine ? ' pollResult--voted' : ''}"><h3 class="pollResult-response">${esc(text)}</h3><span class="pollResult-votes">Votes: ${votes}</span><span class="pollResult-percentage">${((votes / total) * 100).toFixed(1)}%</span></li>`,
    )
    .join('')}</ul></div></div></div>`;
}

/**
 * Images the app loads itself (served by Metro in demo mode): the drawing, and reaction icons by site id 1–8, and
 * optionally ads: a banner, then tall ones. */
export type Art = { sketch: string; reactions: string[]; ads?: string[]; supporter?: boolean };

const banners = (w: DemoMember, art: Art) =>
  `${w.staff ? '<em class="userBanner userBanner--staff"><strong>Staff member</strong></em>' : ''}${supports(w, art)}`;

const supports = (w: DemoMember, art: Art) =>
  w.supporter || (w.id === ME.id && art.supporter)
    ? '<em class="userBanner"><strong>ScubaBoard Supporter</strong></em>'
    : '';

const adUnits = (art: Art) =>
  (art.ads ?? [])
    .map(
      (src, i) =>
        `<div class="samBannerUnit" data-position="${i ? 'container_sidebar_above' : 'container_header'}"><div class="samItem"><a href="https://example.com/ad-${i}"><img src="${src}" /></a></div></div>`,
    )
    .join('');

/** The home page's event banner, in place of ScubaBoard's own. */
const eventBanner = (art: Art) =>
  art.ads?.[0]
    ? `<div class="samBannerUnit" data-position="container_breadcrumb_top_below"><div class="samItem"><a href="${BASE}/threads/103/"><img src="${art.ads[0]}" /></a></div></div>`
    : '';

/** The site's reaction picker, which the SDK reads reaction names and icons from (in place of the site's art). */
const REACTIONS = ['Like', 'Brilliant!', 'Bullseye!', 'Thanks', 'Funny', 'Confusing', 'Disagree', 'Sadness'];
const reactionTemplate = (art: Art) =>
  `<script type="text/template" id="xfReactTooltipTemplate"><div>${REACTIONS.map(
    (title, i) =>
      `<a class="reaction" data-reaction-id="${i + 1}"><img src="${art.reactions[i]}" title="${title}" alt="${title}" /></a>`,
  ).join('')}</div></script>`;

/** Posts per page, as on ScubaBoard. */
const PER_PAGE = 10;

function threadPage(t: DemoThread, pg: number, art: Art) {
  const pages = Math.ceil(t.posts.length / PER_PAGE);
  const nav =
    pages > 1
      ? `<div class="pageNav"><ul class="pageNav-main">${Array.from(
          { length: pages },
          (_, i) =>
            `<li class="pageNav-page${i + 1 === pg ? ' pageNav-page--current' : ''}"><a href="${threadUrl(t)}page-${i + 1}">${i + 1}</a></li>`,
        ).join('')}</ul></div>`
      : '';
  return page({
    canonical: pg > 1 ? `${threadUrl(t)}page-${pg}` : threadUrl(t),
    head: `<div class="p-breadcrumbs"><a href="${BASE}/forums/">Forums</a><a href="${forumUrl(t.forum)}">${esc(forumOf(t.forum).title)}</a></div>
<h1 class="p-title-value">${t.prefix ? `<span class="label label--primary">${t.prefix}</span>` : ''}${esc(t.title)}</h1>
<div class="p-description"><ul><li>${user(t.by)}</li><li>${time(t.ago)}</li></ul></div>
<a href="${threadUrl(t)}watch">${t.id === 101 || t.id === 102 ? 'Unwatch' : 'Watch'}</a>`,
    body: `${poll(t)}${nav}${t.posts
      .map((_, i) => i)
      .slice((pg - 1) * PER_PAGE, pg * PER_PAGE)
      .map((i) => post(t, i, art))
      .join('\n')}${nav}
<form action="${threadUrl(t)}add-reply" method="post" class="js-quickReply"><input type="hidden" name="attachment_hash" value="demo" /></form>${reactionTemplate(art)}${adUnits(art)}`,
  });
}

/** Thread routes: /threads/{id}/, /page-n, /unread (the first unread post's page), /latest, and …/post-n. */
function thread(path: string, art: Art) {
  const t = threadById(Number(path.match(/\/threads\/(?:[^/]*\.)?(\d+)\//)?.[1]));
  if (!t) return reply.notFound();
  const pageOf = (i: number) => Math.floor(Math.max(0, i) / PER_PAGE) + 1;
  const post = Number(path.match(/post-(\d+)/)?.[1]);
  const pg = /\/unread/.test(path)
    ? pageOf(t.posts.findIndex((x) => x.unread) < 0 ? t.posts.length - 1 : t.posts.findIndex((x) => x.unread))
    : /\/latest/.test(path)
      ? pageOf(t.posts.length - 1)
      : post
        ? pageOf(post - t.id * 100 - 1)
        : Number(path.match(/page-(\d+)/)?.[1] ?? 1);
  return html(threadPage(t, pg, art));
}

const replyForm = (id: number) =>
  html(
    page({
      title: 'Reply to thread',
      body: `<form action="${BASE}/threads/${id}/add-reply" method="post"><textarea name="message_html"></textarea><input type="hidden" name="attachment_hash" value="demo" /><input type="hidden" name="attachment_hash_combined" value="{}" /></form>`,
    }),
  );

// ---------------------------------------------------------------- alerts, chat, messages

/** Alerts read since the app started. */
const readAlerts = new Set<number>();
const alertsPage = () =>
  page({
    title: 'Alerts',
    canonical: `${BASE}/account/alerts`,
    body: `<ol class="listPlain">${ALERTS.map((a) => {
      const t = a.thread ? threadById(a.thread) : undefined;
      const link = (path: string, title: string) =>
        ` <a href="${BASE}/${path}/" class="fauxBlockLink-blockLink">${esc(title)}</a>`;
      const target = t
        ? link(`posts/${a.post}`, t.title)
        : a.dm
          ? link(`direct-messages/replies/${a.dm[0]}`, a.dm[1])
          : '';
      const tail = ALERT_REACTIONS[a.id]
        ? ` with ${ALERT_REACTIONS[a.id]}.`
        : a.text.startsWith('replied')
          ? '. There may be more posts after this.'
          : t
            ? '.'
            : '';
      return `<li data-alert-id="${a.id}" class="alert js-alert block-row${a.unread && !readAlerts.has(a.id) ? ' is-unread' : ''}"><div class="contentRow"><div class="contentRow-figure">${avatar(a.by)}</div>
<div class="contentRow-main contentRow-main--close">${user(a.by)} ${a.text}${target}${tail}<div class="contentRow-minor">${time(a.ago)}</div></div></div></li>`;
    }).join('\n')}</ol>`,
  });

function chatPage() {
  const lastId = 9000 + CHAT.length;
  const rows = CHAT.map(
    (c, i) =>
      `<li class="siropuChatMessageRow" data-id="${9001 + i}"><div class="siropuChatMessageContentLeft">${user(c.by)}</div><div class="siropuChatMessageText"><div class="bbWrapper">${c.html}</div></div>${time(c.ago)}<div class="siropuChatMessageActions">${
        c.by === 'me'
          ? ''
          : `<a href="${BASE}/chat/message/${9001 + i}/like" title="Like">Like</a><a href="${BASE}/chat/message/${9001 + i}/report">Report</a>`
      }</div></li>`,
  ).join('\n');
  const users = [...CHAT_ONLINE, 'me' as const]
    .map(
      (w, i) =>
        `<li data-user-id="${MEMBERS[w].id}" data-username="${MEMBERS[w].name}" data-last-active="${now() - i * 120}"><a href="${memberUrl(MEMBERS[w])}" class="avatar"></a><span class="siropuChatActivityStatus" data-status="${i < 5 ? 'active' : 'idle'}"></span></li>`,
    )
    .join('');
  return page({
    title: 'Chat',
    body: `<script>XF.SiropuChat.prototype.demo = {
roomId: 1,
lastId: {"1":${lastId}},
canUseChat: true,
serverTime: ${now()}
};</script>
<div id="siropuChatTabs"><a data-room-id="1" data-title="General chit-chat">General chit-chat</a></div>
<ul class="siropuChatMessages" data-room-id="1">${rows}</ul><ul class="siropuChatUsers" data-room-id="1">${users}</ul>
<form data-xf-init="siropu-chat-form"></form>`,
  });
}

const convUrl = (c: (typeof CONVERSATIONS)[number]) => `${BASE}/direct-messages/${slug(c.title)}.${c.id}/`;
const conversationList = () =>
  page({
    title: 'Direct messages',
    body: CONVERSATIONS.map((c) => {
      const last = c.messages.at(-1)!;
      return `<div class="structItem structItem--conversation${c.unread ? ' is-unread' : ''}"><div class="structItem-cell structItem-cell--main"><a href="${convUrl(c)}unread" class="structItem-title">${esc(c.title)}</a>
<div class="structItem-minor"><ul class="structItem-parts"><li>${user(c.messages[0].by)}</li><li>${user(c.messages[0].by === 'me' ? c.with : 'me')}</li><li class="structItem-startDate">${time(c.messages[0].ago)}</li></ul></div></div>
<div class="structItem-cell structItem-cell--meta">${pairs('Replies', String(c.messages.length - 1))}${pairs('Participants', '2')}</div>
<div class="structItem-cell structItem-cell--latest">${time(last.ago)}<div class="structItem-minor">${user(last.by)}</div></div></div>`;
    }).join('\n'),
  });

const messageFooter = (id: number, m: (typeof CONVERSATIONS)[number]['messages'][number]) =>
  `<footer>${m.by === 'me' ? '' : `<a href="${BASE}/direct-messages/replies/${id}/react?reaction_id=1" class="reaction actionBar-action--reaction" data-reaction-id="1"></a>`}${m.liked ? `<div class="reactionsBar"><ul class="reactionSummary"><li><span class="reaction" data-reaction-id="1"><img title="Like" /></span></li></ul><a class="reactionsBar-link" href="#">${m.liked}</a></div>` : ''}</footer>`;

function conversation(id: number) {
  const c = CONVERSATIONS.find((x) => x.id === id);
  if (!c) return reply.notFound('conversation');
  return html(
    page({
      title: esc(c.title),
      canonical: convUrl(c),
      body: `${c.messages
        .map(
          (m, i) =>
            `<article class="message message--conversationMessage"><span id="convMessage-${c.id * 100 + i + 1}"></span><div class="message-user"><h4 class="message-name">${user(m.by)}</h4></div><div class="message-attribution-main">${time(m.ago)}</div><div class="bbWrapper">${m.html}</div>${messageFooter(c.id * 100 + i + 1, m)}</article>`,
        )
        .join('\n')}<form action="${convUrl(c)}add-reply" method="post"></form>`,
    }),
  );
}

// ---------------------------------------------------------------- search and members

const searchForm = () =>
  page({
    title: 'Search',
    body: `<div class="tabs"><a class="tabs-tab" href="${BASE}/search/?type=post">Threads</a><a class="tabs-tab" href="${BASE}/search/?type=xfmg_media">Media</a><a class="tabs-tab" href="${BASE}/search/?type=resource">Resources</a></div>
<form action="${BASE}/search/search" method="post">
<select name="c[prefixes][]" multiple><option value="0">(any)</option><optgroup label="Topics"><option value="1">Question</option><option value="2">Trip report</option><option value="3">Poll</option><option value="4">Gear review</option></optgroup></select>
<select name="c[nodes][]" multiple><option value="0">All forums</option>${CATEGORIES.map((c) => c.forums.map((f) => `<option value="${f.id}">${esc(f.title)}</option>`).join('')).join('')}</select>
<label><input type="radio" name="order" value="relevance" checked />Relevance</label><label><input type="radio" name="order" value="date" />Date</label><label><input type="radio" name="order" value="replies" />Most replies</label>
</form>`,
  });

/** Posts matching the keywords (titles and text), newest first. */
function searchResults(q: string, member?: number) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = THREADS.flatMap((t) => t.posts.map((x, i) => ({ t, x, i })))
    // As on the site: the title is searched with the first post only (that result is the "Thread").
    .filter(
      ({ t, x, i }) =>
        (!member || MEMBERS[x.by].id === member) &&
        words.every((w) => `${i ? '' : t.title} ${x.html}`.toLowerCase().includes(w)),
    )
    .sort((a, b) => a.x.ago - b.x.ago)
    .slice(0, 12);
  return page({
    title: 'Search results',
    canonical: `${BASE}/search/77/?q=${encodeURIComponent(q)}`,
    body: `<div class="block-body">${hits
      .map(({ t, x, i }) => {
        const id = postId(t, i);
        const snippet = x.html.replace(/<blockquote[\s\S]*?<\/blockquote>|<[^>]+>/g, ' ').slice(0, 220);
        return `<li class="block-row"><div class="contentRow-main"><h3 class="contentRow-title"><a href="${threadUrl(t)}post-${id}">${t.prefix ? `<span class="label">${t.prefix}</span>` : ''}${esc(t.title)}</a></h3>
<div class="contentRow-snippet">${snippet}</div><div class="contentRow-minor"><ul class="listInline"><li>${user(x.by)}</li><li>${i ? `Post #${i + 1}` : 'Thread'}</li><li>${time(x.ago)}</li>${i ? '' : `<li>Replies: ${t.replies}</li>`}<li>Forum: <a href="${forumUrl(t.forum)}">${esc(forumOf(t.forum).title)}</a></li></ul></div></div></li>`;
      })
      .join('\n')}</div>`,
  });
}

function memberPage(id: number, art: Art) {
  const m = memberById(id);
  if (!m) return reply.notFound('member');
  const joined = (m.joined * 365 + 40) * 24 * 60;
  return html(
    page({
      canonical: memberUrl(m),
      body: `<div class="memberHeader"><div class="memberHeader-avatar"></div><div class="memberHeader-content">
<h1 class="memberHeader-name"><span class="username" data-user-id="${m.id}">${esc(m.name)}</span></h1><div class="memberHeader-banners">${banners(m, art)}</div>
<div class="memberHeader-blurb"><span class="userTitle">${esc(m.title)}</span> · From <a href="${BASE}/misc/location-info?location=${encodeURIComponent(m.location)}">${esc(m.location)}</a></div>
<div class="memberHeader-blurb">${pairs('Joined', time(joined))}${pairs('Last seen', time(m.id === ME.id ? 0 : 35))}</div>
<div class="memberHeader-stats">${pairs('Messages', m.messages.toLocaleString('en-US'))}${pairs('Reaction score', m.score.toLocaleString('en-US'))}</div>
${m.id === ME.id ? '' : `<a href="${BASE}/direct-messages/add?to=${encodeURIComponent(m.name)}">Start conversation</a>`}</div></div>${adUnits(art)}`,
    }),
  );
}

const about = (id: number) =>
  json({
    html: {
      content:
        id === ME.id
          ? Object.entries(ABOUT)
              .map(([k, v]) => pairs(k, esc(v)))
              .join('')
          : pairs('Location', esc(memberById(id)?.location ?? '')),
    },
  });

const row = (label: string, field: string) =>
  `<dl class="formRow"><dt><label>${label}</label></dt><dd>${field}</dd></dl>`;
const select = (name: string, options: string[], selected: string) =>
  `<select name="${name}">${options.map((o) => `<option value="${esc(o)}"${o === selected ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
const preferences = () =>
  page({
    title: 'Preferences',
    body: `<form action="${BASE}/account/preferences" method="post">
${row('Time zone', '<select name="user[timezone]"><option value="America/Los_Angeles" selected>(UTC-08:00) Pacific Time</option></select>')}
${row('Block Ads', '<label><input type="checkbox" name="custom_fields[Block_Ads][]" value="true" checked /> Block Ads</label>')}
${row('Email', '<label><input type="checkbox" name="option[email_on_conversation]" value="1" checked /> Email</label>')}
</form>`,
  });

/** ScubaBoard's memberships, as on /account/upgrades. */
const upgrades = () =>
  page({
    title: 'Account upgrades',
    body: [
      [2, 'ScubaBoard Sponsor', '$99.95 for 1 year'],
      [3, 'ScubaBoard Business Sponsor', '$300.00 for 1 year'],
      [1, 'ScubaBoard Supporter', '$39.95 for 1 year'],
    ]
      .map(
        ([id, name, price]) =>
          `<dl class="formRow"><dt><label class="formRow-label">${name}</label><dfn class="formRow-hint">${price}</dfn></dt><dd><form action="${BASE}/purchase/user_upgrade/?user_upgrade_id=${id}" method="post"><input type="hidden" name="payment_profile_id" value="2" /></form></dd></dl>`,
      )
      .join(''),
  });

const accountDetails = (art: Art) =>
  page({
    title: 'Account details',
    body: `<form action="${BASE}/account/account-details" method="post">
${art.supporter ? row('Custom title', `<input type="text" name="user[custom_title]" value="${esc(ME.title)}" />`) : ''}
${row('Location', `<input type="text" name="profile[location]" value="${esc(ME.location)}" />`)}
${row('Website', '<input type="url" name="profile[website]" value="" />')}
${row('About you', `<textarea name="about_html">${esc(ABOUT_HTML)}</textarea>`)}
${row('Dive classification', select('custom_fields[dive_class]', ['Student diver', 'Open water diver', 'Advanced diver', 'Technical diver', 'Instructor'], 'Advanced diver'))}
${row('Number of logged dives', select('custom_fields[dive_count]', ['0 – 24', '25 – 99', '100 – 249', '250 – 499', '500 – 999', '1,000+'], '250 – 499'))}
${row('Years certified', '<input type="text" name="custom_fields[years]" value="6" />')}
</form>`,
  });

// ---------------------------------------------------------------- the site

/** A field of a POST body (FormData: the standard `get`, or React Native's `_parts`). */
const field = (body: unknown, name: string): string => {
  const f = body as { get?: (k: string) => unknown; _parts?: [string, unknown][] } | undefined;
  return String((typeof f?.get === 'function' ? f.get(name) : f?._parts?.find(([k]) => k === name)?.[1]) ?? '');
};

// ---------------------------------------------------------------- resources

/** Two made-up resources: one of yours still awaiting a moderator, and an approved one. */
const RESOURCES = [
  {
    id: 601,
    title: 'Monterey shore dive log template',
    version: '2.0',
    who: 'me' as Who,
    tag: 'A printable log page with tides, swell and kelp notes.',
    moderated: true,
    ago: 25,
  },
  {
    id: 602,
    title: 'Nitrox MOD and END cheat sheet',
    version: '1.3',
    who: 'nell' as Who,
    tag: 'One page of MOD and END numbers for common mixes.',
    moderated: false,
    ago: 60 * 24 * 9,
  },
];
const resourceUrl = (r: (typeof RESOURCES)[number]) => `${BASE}/resources/${slug(r.title)}.${r.id}/`;
const resourceList = () =>
  page({
    title: 'Resources',
    body: RESOURCES.map(
      (
        r,
      ) => `<div class="structItem structItem--resource ${r.moderated ? ' is-moderated' : ''} js-resourceListItem-${r.id}">
<div class="structItem-cell structItem-cell--main"><div class="structItem-title"><a href="${resourceUrl(r)}" data-tp-primary="on">${esc(r.title)}</a> <span class="u-muted">${r.version}</span></div>
<div class="structItem-minor"><ul class="structItem-parts"><li>${user(r.who)}</li><li class="structItem-startDate">${time(r.ago)}</li></ul></div>
<div class="structItem-resourceTagLine">${esc(r.tag)}</div></div>
<div class="structItem-cell structItem-cell--resourceMeta">${
        r.moderated
          ? '<ul class="structItem-statuses"><li><i class="structItem-status structItem-status--moderated" aria-hidden="true" title="Awaiting approval"></i></li></ul>'
          : ''
      }${pairs('Downloads', r.moderated ? '0' : '214')}${pairs('Updated', time(r.ago))}</div></div>`,
    ).join(''),
  });
function resourcePage(id: number) {
  const r = RESOURCES.find((x) => x.id === id);
  if (!r) return reply.notFound('resource');
  return html(
    page({
      canonical: resourceUrl(r),
      head: `<h1 class="p-title-value">${esc(r.title)} <span class="u-muted">${r.version}</span></h1><div class="p-description"><span class="resourceTagLine">${esc(r.tag)}</span></div>`,
      body: `${
        r.moderated
          ? '<dl class="blockStatus"><dt>Status</dt><dd class="blockStatus-message blockStatus-message--moderated">Awaiting approval before being displayed publicly.</dd></dl>'
          : ''
      }<div class="p-body-sidebar">${pairs('Author', user(r.who))}${pairs('Downloads', r.moderated ? '0' : '214')}${pairs('First release', time(r.ago))}${pairs('Last update', time(r.ago))}</div>
<article class="resourceBody-main"><div class="bbWrapper">${esc(r.tag)}</div></article>`,
    }),
  );
}

/**
 * The demo site. `art`: where the app can load the trip report's drawing and the reaction icons from. `onMiss` hears requests
 * with no route (they get an empty page or `{status: ok}`, so a screen shows empty, not an error).
 */
export function createDemoSite(art: Art, onMiss?: (method: string, path: string) => void) {
  let lastBody: unknown;
  const n = (s: string) => Number(s);
  const routes: MockRoute[] = [
    ['GET', /^\/(misc\/style)?(\?.*)?$/, () => html(page({ title: 'ScubaBoard', body: eventBanner(art) }))],
    ['GET', '/forums/', () => html(forumList(art))],
    ['GET', /^\/forums\/(\d+)\//, (r) => forumPage(n(r.url.match(/\/forums\/(\d+)\//)![1]), art)],
    ['GET', '/watched/forums', () => html(watchedForums())],
    // "Mark all read" (the Unread feed). Nothing to change: the demo's unread list stays as it was.
    ['POST', '/forums/-/mark-read', () => json()],
    [
      'GET',
      /^\/watched\/threads/,
      () =>
        html(
          page({
            title: 'Watched threads',
            body: threadList(
              THREADS.filter((t) => [101, 102, 105].includes(t.id)),
              true,
            ),
          }),
        ),
    ],
    ['GET', /^\/whats-new\/posts\/9002\//, () => html(page({ body: threadList(THREADS.filter((t) => t.unread)) }))],
    ['GET', /^\/whats-new\/posts\//, () => html(page({ body: threadList(THREADS) + adUnits(art) }))],
    ['POST', '/whats-new/posts/', () => json({ redirect: `${ORIGIN}${BASE}/whats-new/posts/9002/` })],
    ['GET', /^\/whats-new\//, () => html(page({ body: '' }))],
    ['GET', /^\/threads\/(\d+)\/reply/, (r) => replyForm(n(r.url.match(/\/threads\/(\d+)\//)![1]))],
    ['GET', /^\/threads\/(?:[^/]*\.)?(\d+)\//, (r) => thread(new URL(r.url).pathname, art)],
    // A post link redirects to its thread page; the SDK reads which post from the final URL.
    [
      'GET',
      /^\/posts\/(\d+)\/$/,
      (r) => {
        const id = n(r.url.match(/\/posts\/(\d+)\//)![1]);
        const t = threadById(Math.floor(id / 100));
        return t ? reply.redirect(`${threadUrl(t)}post-${id}`) : reply.notFound('post');
      },
    ],
    ['GET', /^\/account\/alerts(\?.*)?$/, () => html(alertsPage())],
    ['GET', '/account/alerts-popup', () => json({ html: { content: alertsPage() } })],
    ['GET', '/account/visitor-menu', () => json({ html: { content: '' } })],
    ['GET', '/account/account-details', () => html(accountDetails(art))],
    ['GET', '/account/preferences', () => html(preferences())],
    ['GET', '/account/upgrades', () => html(upgrades())],
    [
      'POST',
      /^\/account\/alert-toggle/,
      async (r) => {
        const id = n(new URL(r.url).searchParams.get('alert_id') ?? '0');
        if (/name="unread"\s+1/.test(await r.text())) readAlerts.delete(id);
        else readAlerts.add(id);
        return json({ status: 'ok' });
      },
    ],
    ['GET', '/chat/', () => html(chatPage())],
    ['POST', '/chat/update', () => json({ rooms: [], serverTime: now() })],
    ['GET', /^\/direct-messages\/(unread|starred)?(\?.*)?$/, () => html(conversationList())],
    [
      'GET',
      /^\/direct-messages\/replies\/(\d+)\//,
      (r) => conversation(Math.floor(n(r.url.match(/replies\/(\d+)/)![1]) / 100)),
    ],
    [
      'POST',
      /^\/direct-messages\/replies\/(\d+)\/react/,
      (r) => json({ reactionId: n(new URL(r.url).searchParams.get('reaction_id') ?? '1') }),
    ],
    ['GET', /^\/direct-messages\/(\d+)\//, (r) => conversation(n(r.url.match(/\/direct-messages\/(\d+)\//)![1]))],
    ['GET', /^\/search\/\?type=/, () => html(searchForm())],
    [
      'POST',
      '/search/search',
      () => {
        // "Posted by": one username, as the site answers an unknown one.
        const name = field(lastBody, 'c[users]').trim();
        const by = name && Object.values(MEMBERS).find((m) => m.name.toLowerCase() === name.toLowerCase());
        if (name && !by) return reply.xfError(`The following members could not be found: ${name}.`);
        const q = encodeURIComponent(field(lastBody, 'keywords'));
        return json({ redirect: `${ORIGIN}${BASE}/search/77/?q=${q}${by ? `&u=${by.id}` : ''}` });
      },
    ],
    [
      'GET',
      /^\/search\/77\//,
      (r) => {
        const p = new URL(r.url).searchParams;
        return html(searchResults(p.get('q') ?? '', n(p.get('u') ?? '0') || undefined));
      },
    ],
    [
      'GET',
      /^\/members\/find/,
      (r) => {
        const q = (new URL(r.url).searchParams.get('q') ?? '').toLowerCase();
        const hits = Object.values(MEMBERS).filter((m) => m.name.toLowerCase().startsWith(q));
        return json({
          results: hits.map((m) => ({ id: m.name, text: m.name, iconHtml: `<span data-user-id="${m.id}"></span>` })),
        });
      },
    ],
    [
      'GET',
      /^\/search\/member\?user_id=(\d+)/,
      (r) => html(searchResults('', n(new URL(r.url).searchParams.get('user_id') ?? '0'))),
    ],
    ['GET', /^\/resources\/(\?.*)?$/, () => html(resourceList())],
    [
      'GET',
      /^\/resources\/(?:[^/]*\.)?(\d+)\/$/,
      (r) => resourcePage(n(r.url.match(/\/resources\/(?:[^/]*\.)?(\d+)\//)![1])),
    ],
    ['GET', /^\/members\/(\d+)\/about/, (r) => about(n(r.url.match(/\/members\/(\d+)\//)![1]))],
    ['GET', /^\/members\/(\d+)\/$/, (r) => memberPage(n(r.url.match(/\/members\/(\d+)\//)![1]), art)],
    // Anything else: an empty page, or a quiet success for writes (replies, reactions and drafts go nowhere).
    [
      'GET',
      /./,
      (r) => {
        onMiss?.('GET', new URL(r.url).pathname);
        return html(page({ title: 'ScubaBoard', body: '' }));
      },
    ],
    [
      'POST',
      /./,
      (r) => {
        onMiss?.('POST', new URL(r.url).pathname);
        return json();
      },
    ],
  ];
  const site = createMockSite(routes);
  const fetch: typeof site.fetch = (input, init) => {
    lastBody = init?.body;
    return site.fetch(input, init);
  };
  return { ...site, fetch };
}
