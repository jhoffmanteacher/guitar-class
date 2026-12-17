/* chart-import, UG: tools/chart-import/README.md */
(() => {
const W = window, E = 'ERR no chart data on this page', g = o => o && o.store && o.store.page && o.store.page.data, cl = s => String(s ?? '').replace(/[|\r\n]+/g, ' ').trim();
let D = g(W.UGAPP);
try { D = D || g(JSON.parse(document.querySelector('.js-store').getAttribute('data-content'))); } catch (x) { D = null; }
if (!D) return E;
if (Array.isArray(D.results)) {
  const rk = t => (t === 'Chords' ? 0 : t === 'Official' ? 1 : 2);
  return D.results.filter(r => r && r.tab_url && r.type).sort((a, b) => rk(a.type) - rk(b.type) || ~~b.votes - ~~a.votes)
    .slice(0, 8).map(r => `${cl(r.type)} v${r.version} votes ${r.votes || 0} ${r.tab_url.replace(/^.*?\.com/, '')}`).join('\n') || 'ERR no results';
}
const T = D.tab, V = D.tab_view || {}, M = V.meta || {}, C = V.wiki_tab && V.wiki_tab.content;
if (!T || typeof C !== 'string') return E;
const out = [`H ${cl(T.song_name)} | ${cl(T.artist_name)} | ${cl(T.type)} v${T.version} | votes ${T.votes || 0} | key ${cl(M.tonality)} | tuning ${cl(M.tuning && M.tuning.value)} | capo ${+M.capo || 0}`];
const RE = /\[ch\]([^[]*)\[\/ch\]|(?<![\w.])N\.?C\.?(?!\w)|\||(?<!\w)([x×] ?\d{1,2}|\d{1,2} ?[x×])(?!\w)/gi;
const mk = s => {
  const tk = []; let rep = '';
  s.replace(RE, (m, c, r) => { r ? rep = ` {x${r.replace(/\D/g, '')}}` : tk.push(c == null ? (m === '|' ? m : 'N.C.') : c.replace(/[^\w#+/()*°ø.-]/g, '').slice(0, 12) || '?'); });
  return tk.length ? '!' + tk.join(' ') + rep : rep;
};
for (const ln of C.replace(/\[\/?tab\]/g, '').split(/\r?\n/)) {
  const h = ln.trim().match(/^\[([^\][]{1,30})\](.*)$/), k = mk(h && !/^\/?ch$/i.test(h[1]) ? h[2] : ln);
  if (h && !/^\/?ch$/i.test(h[1])) { out.push(`[${cl(h[1]).replace(/[{}]/g, '')}]` + (k[0] === '!' ? '' : k)); if (k[0] === '!') out.push(k); }
  else if (k) out.push(k[0] === '!' ? k : '!' + k.trim());
  else if (ln.trim() && out[out.length - 1] !== '~') out.push('~');
}
const txt = out.join('\n'), P = [];
let h = 2166136261, cur = [], n = 30;
for (let i = 0; i < txt.length; i++) h = Math.imul(h ^ txt.charCodeAt(i), 16777619) >>> 0;
for (const l of out) { if (cur.length && n + l.length > 898) { P.push(cur.join('\n')); cur = []; n = 0; } cur.push(l); n += l.length + 2; }
P.push(cur.join('\n'));
W.__chartImport = { text: txt, pieces: P.length, piece: k => (k ? '' : `P ${P.length} ${txt.length} ${h.toString(16)}\n`) + (k < P.length ? P[k] : 'ERR no piece ' + k) };
return W.__chartImport.piece(0);
})()
