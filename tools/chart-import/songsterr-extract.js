/* chart-import, Songsterr capture v2: tools/chart-import/README.md. Never reads a track's newLyrics. */
await (async () => {
const W = window, cl = s => String(s ?? '').replace(/[|\r\n]+/g, ' ').trim().slice(0, 40);
try {
  const id = W.__chartImportSongId || (location.pathname.match(/-s(\d+)(?:t\d+)?\/?$/) || [])[1];
  if (!id) return 'ERR no song id: set window.__chartImportSongId = <id> first';
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' on ' + u.slice(0, 70)); return r.json(); };
  const m = await get('/api/meta/' + id), tr = m.tracks || [];
  const fam = (i, a, b) => tr[i] && !tr[i].isVocalTrack && !tr[i].isEmpty && tr[i].instrumentId >= a && tr[i].instrumentId <= b;
  const rank = (p) => (a, b) => (b === p) - (a === p) || (tr[b].views || 0) - (tr[a].views || 0);
  const gt = tr.map((t, i) => i).filter(i => fam(i, 24, 31)).sort(rank(m.popularTrackGuitar)).slice(0, 3);
  const bs = tr.map((t, i) => i).filter(i => fam(i, 32, 39)).sort(rank(m.popularTrackBass))[0];
  if (!gt.length) return 'ERR no guitar track on this song';
  const hx = x => (((x % 12) + 12) % 12).toString(16), out = [], blocks = [], E = 1e-6;
  for (const i of bs == null ? gt : [...gt, bs]) {
    const t = await get(`https://dqsljvtekg760.cloudfront.net/${id}/${m.revisionId}/${m.image}/${i}.json`);
    const ms = t.measures || [], tun = t.tuning || tr[i].tuning || [], bass = i === bs, capo = tr[i].capo ?? t.capo;
    let sig = [4, 4];
    if (!out.length) {
      const tempo = (t.automations && t.automations.tempo) || [];
      out.push(`H ${cl(m.title)} | ${cl(m.artist)} | rev ${m.revisionId} | bpm ${tempo[0] ? tempo[0].bpm : '?'} | sig ${((ms[0] && ms[0].signature) || sig).join('/')} | bars ${ms.length} | id ${id} | v 2`);
      tempo.slice(1).forEach(a => out.push(`T ${a.measure + 1} ${a.bpm}`));
      ms.forEach((me, b) => { if (me.signature && b) out.push(`S ${b + 1} ${me.signature.join('/')}`); if (me.marker && me.marker.text) out.push(`M ${b + 1} ${cl(me.marker.text)}`); });
    }
    /* Each half bar: guitar "[m]<low at the first onset><pc><weight 1-9>…" (pcs by sounded time, heaviest first);
       bass "<pc at the first onset>[<longest-held pc>]"; "-" nothing sounds. */
    const rows = ms.map(me => {
      if (me.signature) sig = me.signature;
      const half = sig[0] / sig[1] / 2, ev = [];
      for (const v of me.voices || []) {
        let pos = 0;
        for (const bt of v.beats || []) {
          const d = bt.duration || [1, 4], tu = typeof bt.tuplet === 'number' && bt.tuplet > 2 ? 2 ** Math.floor(Math.log2(bt.tuplet)) / bt.tuplet : 1;
          const len = (d[0] / d[1]) * (bt.dots === 2 ? 1.75 : bt.dots ? 1.5 : 1) * tu;
          const ps = bt.rest ? [] : (bt.notes || []).filter(n => !n.rest && !n.dead && tun[n.string] != null).map(n => tun[n.string] + n.fret);
          if (ps.length) ev.push([pos, pos + len, ps]);
          pos += len;
        }
      }
      const tok = [0, 1].map(k => {
        const a = k * half, b = a + half, w = {}, live = ev.filter(e => e[0] < b - E && e[1] > a + E);
        if (!live.length) return '-';
        const t0 = Math.min(...live.map(e => Math.max(e[0], a)));
        const low = hx(Math.min(...live.filter(e => Math.max(e[0], a) <= t0 + E).flatMap(e => e[2])));
        let tot = 0;
        for (const e of live) { const o = Math.min(e[1], b) - Math.max(e[0], a); for (const p of e[2]) { w[hx(p)] = (w[hx(p)] || 0) + o; tot += o; } }
        const pcs = Object.keys(w).sort((x, y) => w[y] - w[x] || (x < y ? -1 : 1));
        if (bass) return low + (pcs[0] !== low ? pcs[0] : '');
        return (live.every(e => e[2].length < 2) ? 'm' : '') + low + pcs.map(p => [p, Math.min(9, Math.round(10 * w[p] / tot))]).filter(x => x[1]).join('').replace(/,/g, '');
      });
      return tok[0] === tok[1] ? tok[0] : tok.join(' ');
    });
    blocks.push(`K ${i} ${cl(tr[i].instrument)} | tuning ${tun.join(',')} | capo ${capo ?? '?'}${bass ? ' | bass' : ''}`);
    /* Run-length: "B a-b <row>" same row; "B a-b =p" each bar repeats the bar p before it (p 2 or 4). */
    for (let b = 0; b < rows.length;) {
      let e = b, best = [0, 1];
      while (e + 1 < rows.length && rows[e + 1] === rows[b]) e++;
      for (const p of [2, 4]) { let x = b; while (x >= p && x < rows.length && rows[x] === rows[x - p]) x++; if (x - b >= 2 * p && x - b > e - b + 1 && x - b > best[0]) best = [x - b, p]; }
      if (best[0]) { blocks.push(`B ${b + 1}-${b + best[0]} =${best[1]}`); b += best[0]; continue; }
      blocks.push(`B ${b + 1}${e > b ? '-' + (e + 1) : ''} ${rows[b]}`);
      b = e + 1;
    }
  }
  const lines = [...out, ...blocks], txt = lines.join('\n'), P = [];
  let h = 2166136261, cur = [], n = 30;
  for (let i = 0; i < txt.length; i++) h = Math.imul(h ^ txt.charCodeAt(i), 16777619) >>> 0;
  for (const l of lines) { if (cur.length && n + l.length > 898) { P.push(cur.join('\n')); cur = []; n = 0; } cur.push(l); n += l.length + 2; }
  P.push(cur.join('\n'));
  W.__chartImport = { text: txt, pieces: P.length, piece: k => (k ? '' : `P ${P.length} ${txt.length} ${h.toString(16)}\n`) + (k < P.length ? P[k] : 'ERR no piece ' + k) };
  return W.__chartImport.piece(0);
} catch (e) { return 'ERR ' + String(e && e.message).slice(0, 200); }
})()
