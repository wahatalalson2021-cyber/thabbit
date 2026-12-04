/* Sabiq self-test (developer tool, not part of the app for readers).
   Opened as https://thabbit.learnoschools.com/?selftest=husary it feeds Sheikh Al-Husary's recitation (everyayah.com)
   through the real recording pipeline, one mushaf page at a time from Al-Baqara to An-Nas, and stores every word that
   does not come out green in localStorage 'ST_res'. It resumes by itself after a reload, skipping pages already done. */
(() => {
  const ST = window.ST = window.ST || {}, KEY = 'ST_res', RECITER = 'Husary_128kbps';
  const pad = n => String(n).padStart(3, '0');
  const url = g => { const [s, a] = gidToSA(g); return `https://everyayah.com/data/${RECITER}/${pad(s)}${pad(a)}.mp3`; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const strip = x => (x || '').replace(/[ً-ٰٟ]/g, '');
  ST.build = [...document.scripts].map(s => (s.textContent.match(/const BUILD = '(r\d+)'/) || [])[1]).find(Boolean);
  ST.load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  async function pcm(g){
    let last; for (let k = 0; k < 4; k++){ try { const b = await (await fetch(url(g))).arrayBuffer();
      const oc = new OfflineAudioContext(1, 16000, 16000), au = await oc.decodeAudioData(b); return au.getChannelData(0); } catch (e) { last = e; await sleep(3000); } }
    throw last;
  }
  async function runItem(it){
    startSession([it]); testFrom(0); view = 'session';
    const R0 = {s0: sess, q: [], busy: false, stopping: false, seg: [], segN: 0, speech: 0, sil: 0, noise: 0.003, pre: [], blocks: [], cands: [], pieces: [], base: ''};
    REC = R0; sess.listening = true; sess.usedMic = true; sess.engine = 'model'; sess.micErr = ''; sess.interim = ''; ENGLOG.length = 0;
    const [g1, g2] = it.chunk.r[0], gap = new Float32Array(16000 * 0.8);
    for (let g = g1; g <= g2; g++){
      const y = await pcm(g), all = new Float32Array(gap.length + y.length + gap.length); all.set(y, gap.length);
      for (let o = 0; o < all.length; o += 1600) engAudio(all.slice(o, o + 1600), 16000, R0);
      let w = 0; while (R0.q.length > 3 && w < 1200) { await sleep(300); w++; }   /* bounded: never wait for ever on a stalled piece */
    }
    engStop();
    const t0 = Date.now(); while ((REC === R0 || sess.draining) && Date.now() - t0 < 300000) await sleep(500);
    const W = chunkAyat(itemChunk(it)).flatMap(x => x.txt.split(' '));
    const bad = W.map((w, i) => [i, sess.ws[i] || '-', sess.heard[i] || '']).filter(x => x[1] !== 'ok');
    const first = ENGLOG.filter(l => l.includes('قطعة')).map(l => l.replace(/^.*?كتابة [\d.]+ث · /, '')).join(' ');
    return {page: it.page, r: it.chunk.r[0], bad, first: strip(first), heard: strip(sess.finalText), b: ST.build, t: Date.now()};
  }
  const title = () => { const a = ST.load(); document.title = 'اختبار الحصري ' + a.length + '/' + (ST.total || '?') + ' · ص' + (ST.cur || '-') + ' · لا تغلق هذه النافذة'; };
  ST.run = async (G1, G2) => {
    ST.err = null; ST.done = false; ST.t0 = Date.now(); ST.n = 0; S.beep = false; title();
    try { await loadASR(); const items = reciteItems(G1, G2); ST.total = items.length;
      for (const it of items){ if (ST.stop) break;
        if (ST.load().some(x => x && x.r && x.r[0] === it.chunk.r[0][0] && x.r[1] === it.chunk.r[0][1])) continue;
        ST.cur = it.page; let res;
        try { res = await runItem(it); } catch (e) { ST.lastErr = String(e); await sleep(10000); continue; }
        const all = ST.load(); all.push(res); localStorage.setItem(KEY, JSON.stringify(all)); ST.n++; title();
        if (ST.n % 40 === 0){ location.reload(); return; } }   /* a fresh page now and then keeps memory low */
      const got = ST.load().length;
      if (got < ST.total){ document.title = 'اختبار الحصري: توقف عند ' + got + '/' + ST.total + ' · يعيد المحاولة'; setTimeout(() => location.reload(), 30000); return; }
      ST.done = true; document.title = 'اختبار الحصري: انتهى ' + got + '/' + ST.total;
    } catch (e) { ST.err = String(e && e.stack || e); setTimeout(() => location.reload(), 60000); }
  };
  ST.summary = () => { const a = ST.load(); return {done: ST.done, err: ST.err, lastErr: ST.lastErr, cur: ST.cur, thisRun: ST.n, stored: a.length, build: ST.build,
    red: a.reduce((s, r) => s + r.bad.filter(b => b[1] === 'miss').length, 0), orange: a.reduce((s, r) => s + r.bad.filter(b => b[1] !== 'miss').length, 0)}; };
  /* ?selftest=husary&dump=1 saves the stored results as a file instead of running, so they can be read outside the browser */
  if (/[?&]dump=1/.test(location.search)){
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([localStorage.getItem(KEY) || '[]'], {type: 'application/json'}));
    a.download = 'sabiq-husary-results.json';
    document.title = 'نتائج اختبار الحصري: ' + ST.load().length + ' صفحة';
    setTimeout(() => a.click(), 800);
  } else setTimeout(() => ST.run(8, 6236), 2000);
})();
