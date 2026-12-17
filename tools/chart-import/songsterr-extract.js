/* chart-import, Songsterr: tools/chart-import/README.md. Never reads a track's newLyrics. */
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
  const hx = x => (((x % 12) + 12) % 12).toString(16), out = [], blocks = [];
  for (const i of bs == null ? gt : [...gt, bs]) {
    const t = await get(`https://dqsljvtekg760.cloudfront.net/${id}/${m.revisionId}/${m.image}/${i}.json`);
    const ms = t.measures || [], tun = t.tuning || tr[i].tuning || [], bass = i === bs, capo = tr[i].capo ?? t.capo;
    let sig = [4, 4];
    if (!out.length) {
      const tempo = (t.automations && t.automations.tempo) || [];
      out.push(`H ${cl(m.title)} | ${cl(m.artist)} | rev ${m.revisionId} | bpm ${tempo[0] ? tempo[0].bpm : '?'} | sig ${((ms[0] && ms[0].signature) || sig).join('/')} | bars ${ms.length} | id ${id}`);
      tempo.slice(1).forEach(a => out.push(`T ${a.measure + 1} ${a.bpm}`));
      ms.forEach((me, b) => { if (me.signature && b) out.push(`S ${b + 1} ${me.signature.join('/')}`); if (me.marker && me.marker.text) out.push(`M ${b + 1} ${cl(me.marker.text)}`); });
    }
    const rows = ms.map(me => {
      if (me.signature) sig = me.signature;
      const half = sig[0] / sig[1] / 2, H = [[], []], mono = [1, 1];
      for (const v of me.voices || []) {
        let pos = 0;
        for (const bt of v.beats || []) {
          const d = bt.duration || [1, 4], k = pos < half - 1e-6 ? 0 : 1;
          const ps = bt.rest ? [] : (bt.notes || []).filter(n => !n.rest && !n.dead && tun[n.string] != null).map(n => tun[n.string] + n.fret);
          if (ps.length > 1) mono[k] = 0;
          H[k].push(...ps);
          pos += (d[0] / d[1]) * (bt.dots === 2 ? 1.75 : bt.dots ? 1.5 : 1);
        }
      }
      if (bass && !H[1].length) H[1] = H[0];
      const tok = H.map((p, k) => {
        if (!p.length) return '-';
        const lo = Math.min(...p);
        if (bass) return hx(lo);
        return (mono[k] ? 'm' : '') + hx(lo) + [...new Set(p.map(x => hx(x)))].filter(x => x !== hx(lo)).sort().join('');
      });
      return tok[0] === tok[1] ? tok[0] : tok.join(' ');
    });
    blocks.push(`K ${i} ${cl(tr[i].instrument)} | tuning ${tun.join(',')} | capo ${capo ?? '?'}${bass ? ' | bass' : ''}`);
    for (let b = 0; b < rows.length;) {
      let e = b;
      while (e + 1 < rows.length && rows[e + 1] === rows[b]) e++;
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
