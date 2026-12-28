// Image Studio demo shim: answers the original /api/* calls from static files.
// Nothing is generated; "generate" picks the closest sample from data/gallery.json.
(function () {
  const realFetch = window.fetch.bind(window);
  const BASE = new URL('.', document.currentScript.src).href;
  let galleryP, promptsP;
  const gallery = () => (galleryP ||= realFetch(BASE + 'data/gallery.json').then(r => r.json()));
  const prompts = () => (promptsP ||= realFetch(BASE + 'data/prompts.json').then(r => r.json()));
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let remaining = 20;
  try { localStorage.setItem('invite_code', 'DEMO'); } catch (e) {}

  function grams(s) {
    s = (s || '').toLowerCase();
    const set = new Set();
    (s.match(/[a-z0-9]{3,}/g) || []).forEach(w => set.add(w));
    const cjk = s.replace(/[^\u4e00-\u9fff]/g, '');
    for (let i = 0; i < cjk.length - 1; i++) set.add(cjk.slice(i, i + 2));
    return set;
  }
  function pick(items, prompt) {
    const q = grams(prompt);
    let best = null, bestScore = 0;
    for (const it of items) {
      const g = grams(it.prompt);
      let hit = 0; q.forEach(x => g.has(x) && hit++);
      const score = hit / Math.sqrt(q.size + 1);
      if (score > bestScore) { bestScore = score; best = it; }
    }
    return bestScore >= 0.9 ? best : items[Math.floor(Math.random() * items.length)];
  }
  function page(items, url) {
    const p = Math.max(1, parseInt(url.searchParams.get('page')) || 1);
    const per = Math.max(1, Math.min(50, parseInt(url.searchParams.get('per_page')) || 12));
    const total = items.length;
    return { items: items.slice((p - 1) * per, p * per), page: p, perPage: per, total, totalPages: Math.ceil(total / per) || 1 };
  }

  window.fetch = async function (input, init = {}) {
    const raw = typeof input === 'string' ? input : input.url;
    const url = new URL(raw, location.href);
    const path = url.pathname.replace(/^.*?\/api\//, '/api/');
    if (!path.startsWith('/api/')) return realFetch(input, init);
    const method = (init.method || 'GET').toUpperCase();

    if (path === '/api/verify-code' || path === '/api/verify') return json({ remaining, total: 20, allowed_models: 'all' });
    if (path === '/api/prompts') return json(await prompts());
    if (path.startsWith('/api/gallery') && method === 'GET') {
      const items = (await gallery()).map(i => ({ ...i, url: BASE + i.url }));
      return json(page(items, url));
    }
    if (path === '/api/generate' || path === '/api/edit') {
      let prompt = '';
      if (init.body instanceof FormData) prompt = init.body.get('prompt') || '';
      else { try { prompt = JSON.parse(init.body || '{}').prompt || ''; } catch (e) {} }
      await sleep(2200 + Math.random() * 1600);
      const it = pick(await gallery(), prompt);
      remaining = Math.max(0, remaining - 1);
      const u = BASE + it.url;
      return json({ image: u, id: it.id, galleryUrl: u, remaining, model: 'demo · ' + (it.model || 'gpt-image-2'), requestedSize: it.size, appliedSize: it.size });
    }
    return json({ error: '演示版不支持这个操作' }, 403);
  };
})();
