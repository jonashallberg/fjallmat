// Ren logik utan sida eller databas: tolka ingredienser, räkna om enheter, bygga inköpslistan.
(root => {
  'use strict';

  const CATS = ['Frukt och grönt', 'Kött och fisk', 'Mejeri och ägg', 'Bröd', 'Skafferi', 'Kryddor', 'Frys', 'Övrigt'];
  const [GRONT, KOTT, MEJERI, BROD, SKAFF, KRYDDA, FRYS, OVRIGT] = CATS;

  // Vad en enhet ungefär väger i gram. Gör att "2 gula lökar" och "240 g gul lök" blir samma rad,
  // och att listan kan visa "≈ 5 st" bredvid grammen.
  const KNOWN = {
    'gul lök': [120, 'st'], 'rödlök': [120, 'st'], 'vitlök': [5, 'klyfta'], 'morot': [90, 'st'],
    'paprika': [160, 'st'], 'gurka': [350, 'st'], 'tomat': [100, 'st'], 'citron': [100, 'st'],
    'lime': [70, 'st'], 'äpple': [150, 'st'], 'ägg': [60, 'st'], 'avokado': [200, 'st'], 'banan': [150, 'st'],
    'baguette': [300, 'st'], 'hamburgerbröd': [70, 'st'], 'isbergssallad': [400, 'huvud'],
    'krossade tomater': [400, 'burk'], 'kokosmjölk': [400, 'burk'], 'kidneybönor': [400, 'burk'],
    'svarta bönor': [400, 'burk'], 'majs': [280, 'burk'], 'mozzarella': [125, 'st'], 'jäst': [50, 'paket'],
    'mjölk': [100, 'dl'], 'vispgrädde': [100, 'dl'], 'gräddfil': [100, 'dl'], 'vitt vin': [100, 'dl'],
    'crème fraiche': [100, 'dl'], 'matlagningsgrädde': [100, 'dl'], 'yoghurt': [100, 'dl']
  };
  // Gram per dl för sådant som ofta skrivs i dl eller msk men köps i gram.
  const DL = { 'vetemjöl': 60, 'socker': 85, 'strösocker': 85, 'ris': 85, 'havregryn': 40, 'salt': 120, 'smör': 95,
    'olivolja': 92, 'rapsolja': 92, 'olja': 92, 'soja': 115, 'tomatpuré': 105, 'senap': 105, 'honung': 140, 'ströbröd': 60 };
  const PLURAL = { klyfta: 'klyftor', burk: 'burkar', huvud: 'huvuden' };

  const ALIAS = { 'lök': 'gul lök', 'lökar': 'gul lök', 'gula lökar': 'gul lök', 'gullök': 'gul lök', 'rödlökar': 'rödlök',
    'röd lök': 'rödlök', 'röda lökar': 'rödlök', 'vitlöksklyfta': 'vitlök', 'vitlöksklyftor': 'vitlök', 'morötter': 'morot',
    'paprikor': 'paprika', 'röd paprika': 'paprika', 'gurkor': 'gurka', 'tomater': 'tomat', 'citroner': 'citron',
    'limefrukt': 'lime', 'limefrukter': 'lime', 'äpplen': 'äpple', 'potatisar': 'potatis', 'avokador': 'avokado', 'bananer': 'banan',
    'blandfärs': 'blandfärs', 'köttfärs': 'nötfärs', 'grädde': 'vispgrädde', 'creme fraiche': 'crème fraiche', 'standardmjölk': 'mjölk',
    'krossad tomat': 'krossade tomater', 'burk krossade tomater': 'krossade tomater', 'mjöl': 'vetemjöl', 'champinjon': 'champinjoner',
    'baguetter': 'baguette', 'mozzarellaost': 'mozzarella', 'japansk soja': 'soja', 'sojasås': 'soja' };

  // Första träffen vinner, så "kokosmjölk" hinner bli skafferi innan "mjölk" blir mejeri.
  const GUESS = [
    [/fryst|frysta|glass$/, FRYS],
    [/kokosmj|krossade|puré|passata|bönor|linser|ärtor|kikärt|pasta|spaghetti|makaron|nudl|ris$|mjöl(?!k)|stärkelse|socker|olja|vinäger|soja|sås$|buljong|fond$|ketchup|senap|majonnäs|sylt|honung|nötter|müsli|gryn|flingor|kaffe|^te$|choklad|kakao|marshmallow|chips|couscous|bulgur|quinoa|inlagd|cornichons|saltgurka|vin$|^öl$|jäst|juice|saft|^majs$|kex|knäcke/, SKAFF],
    [/krydd|^salt$|flingsalt|peppar$|pulver|kummin|curry|timjan|oregano|kanel|flakes|lagerblad|muskot|gurkmeja|vanilj/, KRYDDA],
    [/färs|kött|korv|kyckling|fläsk|bacon|skinka|lax|torsk|räk|fisk|biff|skav|lamm|kassler|chorizo|salami|högrev|tofu/, KOTT],
    [/mjölk|grädd|ost$|osten|smör|yoghurt|fil$|kvarg|ägg|crème|creme|mozzarella|parmesan|halloumi|cheddar|gruyère|emmentaler|keso|feta|margarin/, MEJERI],
    [/bröd|baguett|tortilla|bulle|bullar|fralla|frallor|pita|limpa/, BROD],
    [/lök|tomat|potatis|morot|moröt|paprika|gurka|sallad|svamp|champinj|spenat|broccoli|kål|äpple|banan|citron|lime|apelsin|avokado|ingefära|koriander|persilja|basilika|dill|purjo|zucchini|aubergine|chili|rödbet|frukt|bär|vindruv|squash|selleri|palsternack|clementin/, GRONT]
  ];
  const category = name => (GUESS.find(([re]) => re.test(name)) || [0, OVRIGT])[1];

  const canon = name => {
    const n = String(name).toLowerCase().replace(/\s+/g, ' ').trim();
    return Object.hasOwn(ALIAS, n) ? ALIAS[n] : n;
  };
  const known = n => Object.hasOwn(KNOWN, n) ? KNOWN[n] : null;

  // ---- Tolka en rad text till { n: namn, a: mängd, u: enhet } ----
  const UNITS = { g: ['g', 1], gr: ['g', 1], gram: ['g', 1], hg: ['g', 100], kg: ['g', 1000], kilo: ['g', 1000],
    ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], liter: ['ml', 1000], msk: ['ml', 15], tsk: ['ml', 5], krm: ['ml', 1],
    st: ['st', 1], styck: ['st', 1], klyfta: ['st', 1], klyftor: ['st', 1],
    burk: ['förp', 1], burkar: ['förp', 1], paket: ['förp', 1], pkt: ['förp', 1], 'förp': ['förp', 1], 'förpackning': ['förp', 1],
    'förpackningar': ['förp', 1], 'påse': ['förp', 1], 'påsar': ['förp', 1], flaska: ['förp', 1], flaskor: ['förp', 1] };
  const FRAC = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };
  const NUM = '(?:\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+[.,]\\d+|\\d+\\s*[½¼¾⅓⅔]|\\d+|[½¼¾⅓⅔])';
  const U = '(' + Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|') + ')';
  const HEAD = new RegExp('^(?:ca\\s+|cirka\\s+)?(' + NUM + ')(?:\\s*[-–]\\s*(' + NUM + '))?\\s*(?:' + U + '\\.?(?=\\s|$))?\\s*(.*)$', 'i');
  const TAIL = new RegExp('^(.*?[^\\d\\s,.:])[\\s,:]+(' + NUM + ')\\s*' + U + '?\\.?$', 'i');
  const PAREN = new RegExp('\\((à|á|a)?\\s*(?:ca\\s+|cirka\\s+|totalt\\s+)?(' + NUM + ')\\s*' + U + '\\b[^)]*\\)', 'i');

  const number = s => {
    s = s.trim();
    let m;
    if ((m = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/))) return (+m[1] || 0) + (+m[3] ? m[2] / m[3] : 0);
    if ((m = s.match(/^(\d+)?\s*([½¼¾⅓⅔])$/))) return (+m[1] || 0) + FRAC[m[2]];
    return parseFloat(s.replace(',', '.'));
  };
  const cleanName = s => {
    s = s.replace(/\([^)]*\)/g, ' ').split(',')[0].replace(/^\s*av\s+/i, '').replace(/\s+/g, ' ').trim().slice(0, 60);
    return s;
  };

  function parseLine(line) {
    let s = String(line).replace(/^[\s\-–•*·]+/, '').replace(/(\d)[ \u00a0](\d{3})(?=\D|$)/g, '$1$2').trim();
    if (!s) return null;
    const p = s.match(PAREN);
    if (p) s = s.replace(PAREN, ' ').replace(/\s+/g, ' ').trim();
    let a = null, u = '', name = s, m;
    if ((m = s.match(HEAD))) { a = number(m[2] || m[1]); u = (m[3] || 'st').toLowerCase(); name = m[4]; }
    else if ((m = s.match(TAIL))) { a = number(m[2]); u = (m[3] || 'st').toLowerCase(); name = m[1]; }
    if (p) {  // "2 burkar tomater (à 400 g)" är 800 g, "(800 g)" är redan summan
      const each = number(p[2]), [pu, pf] = UNITS[p[3].toLowerCase()];
      if (a === null || !['g', 'ml'].includes(UNITS[u][0])) { a = each * pf * (p[1] && a ? a : 1); u = pu; }
    }
    name = cleanName(name);
    if (!name) return null;
    if (a === null || !isFinite(a) || a <= 0) return { n: name, a: null, u: '' };
    const [bu, f] = UNITS[u] || ['st', 1];
    return { n: name, a: Math.min(+(a * f).toFixed(3), 1e6), u: bu };
  }
  const parseList = text => String(text).split('\n').map(parseLine).filter(Boolean).slice(0, 60);

  // ---- Enheter ----
  // Räknar om till gram när vikten är känd, annars behålls ml, st eller förp.
  function toBase(name, a, u) {
    if (a === null || a === undefined) return ['x', 0];
    const k = known(name);
    if (u === 'ml') {
      if (k && k[1] === 'dl') return ['g', a * k[0] / 100];
      if (Object.hasOwn(DL, name)) return ['g', a * DL[name] / 100];
      if (category(name) === KRYDDA) return ['g', a * .5];
    }
    if (u === 'st' && k && k[1] !== 'dl') return ['g', a * k[0]];
    if (u === 'förp' && k && ['burk', 'paket'].includes(k[1])) return ['g', a * k[0]];
    return [u || 'st', a];
  }

  const sv = (x, d = 0) => x.toLocaleString('sv-SE', { maximumFractionDigits: d });
  const roundUp = (x, step) => Math.ceil(x / step - 1e-6) * step;
  function amount(u, a, big = true) {
    if (u === 'x' || a === null || a === undefined || a <= 0) return '';
    if (u === 'g') {
      const r = a < 10 ? roundUp(a, 1) : a < 100 ? roundUp(a, 5) : roundUp(a, 10);
      return big && r >= 1000 ? sv(roundUp(a, 50) / 1000, 2) + ' kg' : sv(r) + ' g';
    }
    if (u === 'ml') return a < 100 ? sv(roundUp(a, 5)) + ' ml' : a < 1000 ? sv(roundUp(a / 100, .5), 1) + ' dl' : sv(roundUp(a / 1000, .1), 1) + ' l';
    return sv(roundUp(a, .5), 1) + ' ' + u;
  }
  function hint(name, u, a) {
    const k = known(name);
    if (!k || u !== 'g') return '';
    const n = k[1] === 'dl' ? roundUp(a / k[0], .5) : Math.max(1, Math.ceil(a / k[0] - .15));
    return '≈ ' + sv(n, 1) + ' ' + (n > 1 && PLURAL[k[1]] || k[1]);
  }

  // Dokumentnycklar tål bara a–z, siffror och bindestreck.
  const keyOf = name => name.replace(/å/g, 'a1').replace(/ä/g, 'a2').replace(/ö/g, 'o1').replace(/é|è/g, 'e1')
    .replace(/[^a-z0-9]/g, c => c === ' ' ? '-' : '-' + c.codePointAt(0).toString(16) + '-').slice(0, 120);

  // ---- Rangordning och inköpslista ----
  // Rätter med bestämd dag ligger först, i datumordning. Resten ordnas efter röster.
  const dayOf = d => /^\d{4}-\d\d-\d\d$/.test(d?.day || '') ? d.day : '';
  const byDay = (a, b) => { const x = dayOf(a), y = dayOf(b); return x === y ? 0 : !x ? 1 : !y ? -1 : x < y ? -1 : 1; };
  function rank(dishes, votes) {
    const by = {};
    for (const v of Object.values(votes)) if (dishes[v.dish]) (by[v.dish] ||= []).push(v.person);
    return Object.entries(dishes).map(([id, d]) => ({ ...d, id, voters: by[id] || [] }))
      .sort((a, b) => byDay(a, b) || b.voters.length - a.voters.length || (a.at || 0) - (b.at || 0) || (a.id < b.id ? -1 : 1));
  }

  // Vilka rätter räcker det som finns till? Finns = avbockat (item.got) plus medtaget (have).
  // Rätterna som var med när varan bockades av (item.for) går först, så en rätt som redan är klar
  // slutar inte vara det bara för att en ny rätt också vill ha potatis.
  function covered(row, item, have, all) {
    const ids = Object.keys(row.per);
    if (all) return new Set(ids);
    if (!item?.got && !have) return new Set();
    const stock = { ...have }, first = Object.values(item?.for || {}).filter(id => row.per[id]), ok = new Set();
    // En ändrad mängd ska inte rubba vad det köpta räcker till: "2 påsar" i stället för 300 g täcker fortfarande 300 g.
    if (item?.got) for (const [u, a] of [...Object.entries(item.got), ...Object.entries(item.gotAdj || {}).map(([u, a]) => [u, -a])]) stock[u] = (stock[u] || 0) + a;
    for (const id of new Set([...first, ...ids])) {
      const want = Object.entries(row.per[id]).filter(([u]) => u !== 'x');
      if (want.every(([u, a]) => (stock[u] || 0) >= a * .98)) { ok.add(id); want.forEach(([u, a]) => { stock[u] -= a; }); }
    }
    return ok;
  }

  // Slår ihop det folk tar med, per vara. Utan mängd betyder det att det räcker till allt.
  function pantry(brings) {
    const by = {};
    for (const b of Object.values(brings)) {
      const n = canon(b.n), p = by[keyOf(n)] ||= { all: false, have: {} }, [u, a] = toBase(n, b.a ?? null, b.u);
      if (u === 'x') p.all = true; else p.have[u] = (p.have[u] || 0) + a;
    }
    return by;
  }

  // Vad av behovet saknas när (a) redan finns? Upp till två procent är avrundning och räknas inte.
  const lacking = (need, a) => Object.fromEntries(Object.entries(need).filter(([u]) => u !== 'x')
    .map(([u, v]) => [u, v - (a?.[u] || 0), v]).filter(([, d, v]) => d > Math.max(1e-6, v * .02)).map(([u, d]) => [u, d]));

  // Mängden i ett recept. Till skillnad från inköpslistan visas hela gram som de är.
  const exact = (u, a) => u === 'g' && a >= 1 && Math.abs(a - Math.round(a)) < .01 ? sv(Math.round(a)) + ' g' : amount(u, a, false);
  // Vattnet står i texten och inte bland ingredienserna, så det räknas om där: "380 g ljummet vatten".
  const WATER = /(\d{1,3}(?:[ \u00a0]\d{3})+|\d+(?:[.,]\d+)?)\s*(g|ml|dl|l|liter)(?=\s(?:\p{L}+\s)?vatten)/giu;
  const waterText = (text, f, store = false) => String(text || '').replace(WATER, (_, n, u) => {
    const v = parseFloat(n.replace(/[ \u00a0]/g, '').replace(',', '.')) * f, step = { g: 10, ml: 10, dl: .5 }[u.toLowerCase()] || .1;
    return (store ? String(+v.toFixed(3)).replace('.', ',') : sv(Math.max(step, Math.round(v / step) * step), 1)) + ' ' + u;
  });

  // En maträtt kan ha en efterrätt. Den hör ihop med rätten men har egna ingredienser och ett eget antal portioner.
  const partsOf = d => [d, d.dessert].filter(Boolean);
  const eachPart = (d, fn) => ({ ingredients: fn(d.ingredients || []), ...(d.dessert && { dessert: { ...d.dessert, ingredients: fn(d.dessert.ingredients || []) } }) });

  const textOf = m => Object.entries(m).filter(([u]) => u !== 'x').map(([u, a]) => amount(u, a)).join(' + ');

  // Tolkar en mängd någon skriver vid en vara, "2 kg", "10 st" eller bara "2". Utan enhet gäller den som visas.
  function parseQty(text, name, shown = '') {
    const n = canon(name), unit = (shown.match(/(\S+)$/) || [])[1] || 'st', out = {};
    for (const part of String(text).split('+')) {
      let t = part.trim();
      if (/^[-–]/.test(t)) return null;
      if (/^[\d.,\s½¼¾⅓⅔/]+$/.test(t)) {
        const v = number(t.replace(/(\d)\s(\d{3})$/, '$1$2'));
        t += ' ' + (v >= 50 && unit === 'kg' ? 'g' : v >= 50 && ['dl', 'l'].includes(unit) ? 'ml' : unit);
      }
      const r = parseLine(t + ' ' + name);
      if (!r || !r.a || canon(r.n) !== n) return null;
      const [u, a] = toBase(n, r.a, r.u);
      out[u] = (out[u] || 0) + a;
    }
    return out;
  }
  // Ny skillnad när raden ska visa want i stället för left. null betyder ingen ändring kvar.
  function adjustTo(row, want) {
    const adj = { ...row.adj };
    for (const u of new Set([...Object.keys(want), ...Object.keys(row.left)])) adj[u] = (adj[u] || 0) + (want[u] || 0) - (row.left[u] || 0);
    for (const u of Object.keys(adj)) if (Math.abs(adj[u]) < .001) delete adj[u];
    return Object.keys(adj).length ? adj : null;
  }

  // En rad per vara: { need, brought, done, partial, covered, text … }. Rader med brought behöver inte köpas.
  function shopping(menu, persons, items, brings = {}) {
    const rows = new Map(), home = pantry(brings);
    for (const d of menu) {
      for (const part of partsOf(d)) for (const i of part.ingredients || []) {
        const n = canon(i.n), key = keyOf(n), f = persons / (part.servings || 4);
        if (!rows.has(key)) rows.set(key, { key, name: n, cat: category(n), need: {}, per: {}, parts: new Set() });
        rows.get(key).parts.add(part);
        const r = rows.get(key), [u, a] = toBase(n, i.a ?? null, i.u);
        const v = a * (u === 'x' ? 1 : f), mine = r.per[d.id] ||= {};
        r.need[u] = (r.need[u] || 0) + v;
        mine[u] = (mine[u] || 0) + v;
      }
    }
    return [...rows.values()].map(r => {
      const p = home[r.key], item = items[r.key], got = item?.got || null, onlyX = Object.keys(r.need).every(u => u === 'x');
      const raw = lacking(r.need, p?.have), brought = !!p && (p.all || onlyX || !Object.keys(raw).length);
      // adj är skillnaden mellan det någon skrivit in och det uträknade. Den ligger kvar när menyn eller antalet ändras.
      const adj = brought ? null : item?.adj || null, buy = adj ? {} : raw;
      if (adj) for (const u of new Set([...Object.keys(raw), ...Object.keys(adj)])) {
        const v = (raw[u] || 0) + (adj[u] || 0);
        if (v > Math.max(.001, (raw[u] || 0) * .02)) buy[u] = v;
      }
      // Avbockad räcker bara så länge det köpta täcker behovet. Växer menyn dyker mellanskillnaden upp igen.
      const zero = !!adj && !Object.keys(buy).length, left = lacking(buy, got), done = !brought && (zero || !!got && !Object.keys(left).length);
      const parts = Object.entries(brought ? r.need : done ? buy : left).filter(([u]) => u !== 'x');
      const same = Object.fromEntries(Object.entries(got || {}).map(([u, a]) => [u, a - (item.gotAdj?.[u] || 0)]));
      return { ...r, buy: onlyX && !adj ? { x: 0 } : buy, left, adj, zero, calc: adj ? textOf(lacking(raw, same)) : '',
        brought, done, from: [...r.parts].map(p => p.name),
        covered: covered(r, item, p?.have, brought || done), helped: !brought && Object.keys(p?.have || {}).some(u => r.need[u]),
        partial: !!got && !done && !brought && parts.some(([u]) => got[u] > 0),
        text: zero ? '0' : textOf(Object.fromEntries(parts)), hint: parts.length === 1 ? hint(r.name, ...parts[0]) : '' };
    }).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  }

  // Hur mycket som finns till varje rätt: { have, total, missing: [namn] }.
  const progress = (menu, rows) => Object.fromEntries(menu.map(d => {
    const mine = rows.filter(r => r.per[d.id]), missing = mine.filter(r => !r.covered.has(d.id)).map(r => r.name);
    return [d.id, { total: mine.length, have: mine.length - missing.length, missing }];
  }));

  const addUp = (a, b) => { const out = { ...a }; for (const [u, v] of Object.entries(b || {})) out[u] = (out[u] || 0) + v; return out; };
  // Två rader blir en när en vara byter namn till något som redan står på listan.
  function mergeItems(a, b) {
    const all = [a, b].filter(Boolean), out = { got: false };
    for (const k of ['got', 'adj', 'gotAdj']) {
      const m = all.map(i => i[k]).filter(Boolean).reduce(addUp, {});
      if (Object.keys(m).length) out[k] = m;
    }
    const ids = [...new Set(all.flatMap(i => Object.values(i.for || {})))];
    if (ids.length) out.for = ids;
    return out.got || out.adj ? out : null;
  }

  root.Logic = { CATS, category, canon, parseLine, parseList, toBase, amount, hint, keyOf, rank, shopping, progress, parseQty, adjustTo, textOf, addUp, mergeItems, partsOf, eachPart, dayOf, exact, waterText };
})(globalThis);
