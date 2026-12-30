(() => {
  'use strict';
  const { CATS, canon, parseLine, parseList, amount, hint, rank, shopping, progress, parseQty, adjustTo, textOf, keyOf, addUp, mergeItems, partsOf, eachPart, dayOf, exact, waterText } = Logic;
  const { COLS, ls, newId, room, openStore, shared } = Store;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const big = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' och ' + a[a.length - 1];

  // ---- Tillstånd ----
  const S = Object.fromEntries(COLS.map(c => [c, {}]));
  const loaded = new Set(), open = new Set(), pending = {}, timers = {};
  const LIMITS = { persons: [1, 40, 8], dinners: [1, 21, 6] };
  let store = null, me = ls.get('fjallmat:jag'), view = ['lista', 'med'].includes(ls.get('fjallmat:vy')) ? ls.get('fjallmat:vy') : 'ratter';
  let undo = null, afterWho = null, dessertOf = null, inl = null, formFor = '', mode = 'lib', askYes = null, toastTimer = 0, queued = false;

  const setting = k => {
    const [lo, hi, def] = LIMITS[k], v = Math.round(pending[k] ?? S.settings[k]?.v);
    return v >= lo && v <= hi ? v : def;
  };
  const source = () => S.settings.source?.v === 'alla' ? 'alla' : 'meny';
  const myName = () => (me && S.people[me]?.name) || '';
  const ready = () => loaded.size === COLS.length;

  // ---- Skriva ----
  const failed = () => toast('Det gick inte att spara. Du kanske bara har läsbehörighet, eller så är nätet borta.');
  const put = (c, id, d) => store.set(c, id, d).catch(failed);
  const del = (c, id) => store.del(c, id).catch(failed);

  function setSetting(k, v) {
    const [lo, hi] = LIMITS[k];
    pending[k] = Math.min(hi, Math.max(lo, v));
    clearTimeout(timers[k]);
    timers[k] = setTimeout(() => {
      const sent = pending[k];
      put('settings', k, { v: sent }).then(() => { if (pending[k] === sent) { delete pending[k]; render(); } });
    }, 300);
    render();
  }

  // ---- Visa ----
  function render() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  }
  // Byter bara innehåll som ändrats, och lämnar tillbaka fokus till samma knapp.
  function fill(el, html) {
    if (el._html === html) return;
    const f = el.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    el._html = html;
    el.innerHTML = html;
    if (f) el.querySelector('[data-f="' + CSS.escape(f) + '"]')?.focus({ preventScroll: true });
  }

  // Har en rätt fått en dag är den bestämd och alltid med. Rösterna fyller resten av menyn.
  const menuSize = all => Math.max(setting('dinners'), all.filter(dayOf).length);
  function current() {
    const all = rank(S.dishes, S.votes), n = menuSize(all);
    const menu = source() === 'alla' ? all : all.slice(0, n);
    return { all, n, menu };
  }

  function draw() {
    const persons = setting('persons'), { all, n, menu } = current(), needed = shopping(menu, persons, S.items, S.brings), prog = progress(menu, needed);
    for (const k of ['persons', 'dinners']) if (document.activeElement !== $(k)) $(k).value = setting(k);
    $('who').textContent = myName() ? 'Du är ' + myName() : 'Vem är du?';
    $('wipe').hidden = !S.settings.demo;
    if (!inl || !$('inl')) drawDishes(all, n, persons, prog, needed);  // rita inte om under den som skriver
    drawShop(menu, persons, prog, needed);
    drawMed(needed);
    document.body.dataset.view = view;
    for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-pressed', b.dataset.v === view);
    for (const b of document.querySelectorAll('.shop .seg button')) b.setAttribute('aria-pressed', (b.dataset.v === 'med') === (view === 'med'));
    $('nR').textContent = all.length || '';
    if ($('dlgDish').open && dessertOf && !S.dishes[dessertOf]) $('dlgDish').close();
    if ($('dlgDish').open && mode === 'lib') drawLib();
    if ($('dlgWho').open) drawPeople();
    if ($('dlgCook').open) drawCooks();
  }

  const CHECK = '<svg class="check" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.5l4 4 7-9"/></svg>';
  // En ruta per vara, så att man ser både hur mycket som är klart och hur mycket som är kvar.
  function progressRow(g) {
    if (!g?.total) return '';
    const left = g.total - g.have;
    const text = left ? `${g.have} av ${plural(g.total, 'vara', 'varor')} finns` : 'Allt finns, klart att laga';
    return `<div class="prog"><span class="cells" aria-hidden="true">${'<i class="on"></i>'.repeat(g.have)}${'<i></i>'.repeat(left)}</span><span class="ptext">${left ? '' : CHECK}${text}</span>${g.have && left && left < 4 ? `<span class="pleft">Kvar: ${esc(andList(g.missing))}</span>` : ''}</div>`;
  }

  const HAT = '<svg class="hat" viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 16.5h9M5.5 13.5v-3.2a3.4 3.4 0 1 1 .9-6.6 4 4 0 0 1 7.2 0 3.4 3.4 0 1 1 .9 6.6v3.2z"/></svg>';
  const cookIds = d => Object.values(d.cooks || {});
  const namesOf = ids => ids.filter(v => S.people[v]).map(v => S.people[v].name).sort((a, b) => a.localeCompare(b, 'sv'));
  const PEN = '<svg class="pen" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 13.5l.8-3.3 7.6-7.6a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2l-7.6 7.6z"/></svg>';
  const CAL = '<svg class="hat" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.5h14v11.5H3zM3 9h14M7 3v4M13 3v4"/></svg>';
  const BOWL = '<svg class="hat" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14a7 7 0 0 1-5 6.2v.8H8v-.8A7 7 0 0 1 3 10zM5.5 10a4.5 4.5 0 0 1 9 0M10 5.5V3.5"/></svg>';
  const dayText = v => { const [y, m, d] = v.split('-'); return new Date(y, m - 1, d).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' }); };
  // Rätter på menyn säger till när dag eller kock saknas. De andra får en lugnare knapp.
  function planRow(d, out) {
    const names = namesOf(cookIds(d)), day = dayOf(d), id = esc(d.id), missing = day ? 'Ingen kock än' : 'Ingen dag eller kock än';
    const text = names.length ? `Lagas av <b>${esc(andList(names))}</b>${day || out ? '' : ', ingen dag än'}` : out ? '<u>Välj dag och kock</u>' : `<b>${missing}</b> <u>Välj</u>`;
    return `<button class="cook${names.length || out ? '' : ' nocook'}" data-act="cook" data-id="${id}" data-f="c${id}" aria-label="${names.length ? `Lagas av ${esc(andList(names))}. Ändra dag och kock för ${esc(d.name)}` : `${out ? '' : missing + '. '}Välj dag och kock för ${esc(d.name)}`}">${names.length || day ? HAT : CAL}<span>${text}</span></button>`;
  }
  const dayRow = d => dayOf(d) ? `<button class="day" data-act="cook" data-id="${esc(d.id)}" data-f="y${esc(d.id)}" aria-label="${esc(d.name)} lagas ${dayText(dayOf(d))}. Ändra dag och kock">${CAL}<b>${big(dayText(dayOf(d)))}</b></button>` : '';

  function dishRow(d, out, persons, g, needed) {
    const state = !g?.total ? '' : g.have === g.total ? ' ready' : g.have ? ' some' : ' none';
    const has = new Set(needed.filter(r => r.covered.has(d.id)).map(r => r.name));
    const mine = me && d.voters.includes(me), isOpen = open.has(d.id);
    const names = d.voters.filter(v => S.people[v]).map(v => [v, S.people[v].name]).sort((a, b) => a[1].localeCompare(b[1], 'sv'));
    const meta = [d.tag, d.time ? 'cirka ' + d.time + ' min' : '', S.people[d.by] ? 'förslag av ' + S.people[d.by].name : ''].filter(Boolean).join(', ');
    // Allt i det öppna receptet går att trycka på och ändra där det står. p är 0 för rätten och 1 för efterrätten.
    const ed = (p, k, label, html, cls = '', i = '') => `<button class="ed ${cls}" data-act="inl" data-id="${esc(d.id)}" data-p="${p}" data-k="${k}" data-i="${i}" data-f="i${esc([d.id, p, k, i].join('~'))}" aria-label="${esc(label)}">${html}</button>`;
    const on = (p, k, i = '') => inl && inl.id === d.id && inl.p === p && inl.k === k && inl.i === String(i);
    const box = (p, k, label, max, i = '', extra = '') => `<input id="inl" data-f="i${esc([d.id, p, k, i].join('~'))}" value="${esc(inl.start)}" maxlength="${max}" aria-label="${esc(label)}" autocomplete="off" enterkeyhint="done" ${extra}>`;
    const area = (p, k, label, max, rows) => `<textarea id="inl" data-f="i${esc([d.id, p, k, ''].join('~'))}" rows="${rows}" maxlength="${max}" aria-label="${label}">${esc(inl.start)}</textarea><button class="primary ok" data-act="inlok">Klar</button>`;
    const title = p => { const x = p ? d.dessert : d; return !isOpen ? esc(x.name) : on(p, 'name') ? box(p, 'name', 'Namn', 70) : ed(p, 'name', `${x.name}, ändra namnet`, esc(x.name)); };
    const about = !isOpen ? (d.about ? `<p class="about">${esc(d.about)}</p>` : '') : on(0, 'about') ? `<div class="about">${area(0, 'about', 'Kort beskrivning', 200, 2)}</div>` : d.about ? `<p class="about">${ed(0, 'about', d.about + ', ändra beskrivningen', esc(d.about))}</p>` : '';
    const recipe = p => {
      const x = p ? d.dessert : d, f = persons / (x.servings || 4), link = /^https?:\/\//i.test(x.link || '') ? x.link : '', how = waterText(x.how, f);
      const rows = (x.ingredients || []).map((g, i) => {
        const qty = exact(g.u, g.a && g.a * f), ok = has.has(canon(g.n));
        if (on(p, 'ing', i)) return `<li class="editing">${box(p, 'ing', 'Mängd och ingrediens', 90, i)}<button class="x" data-act="ingdel" aria-label="Ta bort ${esc(g.n)}">×</button></li>`;
        return `<li${ok ? ' class="got"' : ''}>${ed(p, 'ing', `${big(g.n)}${qty ? ', ' + qty : ''}${ok ? ', finns' : ''}. Ändra`, `<span>${ok ? CHECK : ''}${esc(big(g.n))}</span><span class="qv">${esc(qty)}</span>`, 'line', i)}</li>`;
      }).join('') + (on(p, 'add') ? `<li class="editing">${box(p, 'add', 'Ny ingrediens', 90, '', 'placeholder="200 g ruccola"')}</li>` : '');
      const add = [!on(p, 'add') && ['add', 'Lägg till ingrediens'], !p && !d.about && !on(0, 'about') && ['about', 'Lägg till beskrivning'], !x.how && !on(p, 'how') && ['how', 'Skriv hur man gör'], !link && !on(p, 'link') && ['link', 'Lägg till länk']].filter(Boolean);
      return `<p class="meta serv">Mängder för ${plural(persons, 'person', 'personer')}. Receptet är skrivet för ${on(p, 'serv') ? box(p, 'serv', 'Antal personer i receptet', 2, '', 'class="num" inputmode="numeric"') + ' personer' : ed(p, 'serv', `Receptet är skrivet för ${plural(x.servings || 4, 'person', 'personer')}, ändra`, plural(x.servings || 4, 'person', 'personer'), 'dot')}.</p><ul>${rows}</ul>
        ${on(p, 'how') ? area(p, 'how', 'Så gör du', 1500, Math.min(12, 3 + Math.round(how.length / 60))) : how ? `<p>${ed(p, 'how', how + ' Ändra texten', esc(how), 'text')}</p>` : ''}
        ${on(p, 'link') ? box(p, 'link', 'Länk till receptet', 400, '', 'inputmode="url" placeholder="https://"') : link ? `<p><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Öppna originalreceptet</a> ${ed(p, 'link', 'Ändra länken', 'Ändra länken', 'dot')}</p>` : ''}
        <p class="more">${add.map(([k, t]) => ed(p, k, t, t, 'link')).join('')}${p ? `<button class="link" data-act="undessert" data-id="${esc(d.id)}">Ta bort efterrätten</button>` : ''}</p>`;
    };
    return `<li class="dish${out ? ' out' : ''}${state}" data-id="${esc(d.id)}">
      <button class="vote" data-act="vote" data-id="${esc(d.id)}" data-f="v${esc(d.id)}" aria-pressed="${!!mine}" aria-label="Rösta på ${esc(d.name)}, ${plural(d.voters.length, 'röst', 'röster')} nu"><b>${d.voters.length}</b>${mine ? 'din röst' : d.voters.length === 1 ? 'röst' : 'röster'}</button>
      <div>${dayRow(d)}<h3>${title(0)}</h3>${meta ? `<p class="meta">${esc(big(meta))}</p>` : ''}
      ${about}
      ${planRow(d, out)}
      ${d.dessert ? `<button class="cook" data-act="dessert" data-id="${esc(d.id)}" data-f="s${esc(d.id)}" aria-label="Efterrätt: ${esc(d.dessert.name)}. Visa och ändra">${BOWL}<span>Efterrätt: <b>${esc(d.dessert.name)}</b></span></button>` : ''}
      ${names.length ? `<ul class="chips" aria-label="Har röstat">${names.map(([v, nm]) => `<li${v === me ? ' class="me"' : ''}>${esc(nm)}</li>`).join('')}</ul>` : ''}
      ${progressRow(g)}
      <p class="more"><button class="link" data-act="open" data-id="${esc(d.id)}" data-f="o${esc(d.id)}" aria-expanded="${isOpen}">${isOpen ? 'Dölj receptet' : 'Visa och ändra'}</button><button class="link" data-act="remove" data-id="${esc(d.id)}" data-f="r${esc(d.id)}">Ta bort</button>${d.dessert ? '' : `<button class="link" data-act="dessert" data-id="${esc(d.id)}" data-f="s${esc(d.id)}">Lägg till efterrätt</button>`}</p>
      ${isOpen ? `<div class="info"><p class="tip">${PEN}Tryck på det du vill ändra.</p>${recipe(0)}${d.dessert ? `<h4>${title(1)}</h4>${recipe(1)}` : ''}</div>` : ''}
      </div></li>`;
  }

  function drawDishes(all, n, persons, prog, needed) {
    const el = $('dishes');
    if (!all.length) {
      fill(el, ready() ? `<li class="empty"><h3>Vad ska ni äta i fjällen?</h3><p>Lägg upp den första maträtten. Ingredienserna hamnar på inköpslistan direkt, uträknade för ${plural(persons, 'person', 'personer')}.</p><button class="primary" data-act="add" data-f="add0">Välj bland förslagen</button></li>` : '');
      return;
    }
    const rows = all.map((d, i) => dishRow(d, i >= n, persons, prog[d.id], needed));
    const only = source() === 'meny';
    if (all.length > n) {
      const a = all[n - 1], b = all[n], tie = !dayOf(a) && a.voters.length === b.voters.length, booked = n > setting('dinners');
      rows.splice(n, 0, `<li class="limit"><i></i><p>Här går gränsen för ${plural(n, 'middag', 'middagar')}<small>${only ? 'Rätterna ovanför är på menyn och på inköpslistan.' : 'Rätterna ovanför är på menyn, men listan räknar just nu med alla förslag.'}${booked ? ` Ni har bestämt dag för fler än ${plural(setting('dinners'), 'rätt', 'rätter')}, och alla de är med.` : ''}${tie ? ` ${esc(a.name)} och ${esc(b.name)} har lika många röster, och då går den som föreslogs först före.` : ''}</small></p></li>`);
    } else if (all.length < n) {
      rows.push(`<li class="empty"><p>Ni har ${plural(all.length, 'maträtt', 'maträtter')} till ${plural(n, 'middag', 'middagar')}. Föreslå ${n - all.length} till.</p></li>`);
    }
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const before = new Map([...el.children].filter(li => li.dataset.id).map(li => [li.dataset.id, li.getBoundingClientRect().top]));
    fill(el, rows.join(''));
    const moved = [...before.keys()].filter(id => all.some(d => d.id === id)).join() !== all.filter(d => before.has(d.id)).map(d => d.id).join();
    if (!calm && moved) for (const li of el.children) {  // låt rätten glida till sin nya plats när ordningen ändras
      const dy = before.get(li.dataset.id) - li.getBoundingClientRect().top;
      if (Math.abs(dy) > 2 && Math.abs(dy) < 1500) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
  }

  const TICK = '<span class="box"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.5l4 4 7-9"/></svg></span>';
  const MORE = 'Mer att köpa';
  function listRows(needed) {
    const rows = needed.filter(r => !r.brought).map(r => ({ ...r, act: 'tick', id: r.key,
      sub: [r.partial ? 'en del är redan köpt, det här saknas' : andList(r.from), r.helped && 'resten tas med', r.adj && (r.calc ? 'ändrad från ' + r.calc : 'ändrad mängd')].filter(Boolean).join(', ') }));
    for (const [id, e] of Object.entries(S.extras)) {
      const by = S.people[e.by]?.name;
      rows.push({ id, act: 'tickx', name: e.n, cat: MORE, text: amount(e.u, e.a), hint: hint(canon(e.n), e.u, e.a), done: !!e.done, extra: true,
        sub: by ? 'tillagd av ' + by : '', at: e.at || 0 });
    }
    // Avbockat stannar i sin grupp men sjunker sist. Senast tillagda överst.
    return rows.sort((a, b) => a.done - b.done || (b.at || 0) - (a.at || 0));
  }
  function drawShop(menu, persons, prog, needed) {
    const rows = listRows(needed), left = rows.filter(r => !r.done), done = rows.filter(r => r.done);
    const item = r => {
      const id = esc(r.id), name = esc(r.name), qty = `${esc(r.text || 'Mängd')}${r.hint && !r.done ? `<small>${esc(r.hint)}</small>` : ''}`;
      return `<div class="item${r.done ? ' done' : ''}"><button class="tick" role="checkbox" aria-checked="${r.done}" data-act="${r.act}" data-id="${id}" data-f="${r.act + id}">${TICK}<span><span class="n">${name}</span>${(r.done && !r.zero) || !r.sub ? '' : `<span class="sub">${esc(big(r.sub))}</span>`}</span></button>
        ${r.done && !r.zero ? `<span class="q">${esc(r.text)}</span>` : `<button class="q${r.text ? '' : ' noq'}" data-act="qty" data-id="${id}" data-f="q${id}" aria-label="Ändra ${name}${r.text ? ', nu ' + esc(r.text) : ''}"><span>${qty}</span>${PEN}</button>`}
        ${r.extra ? `<button class="x" data-act="delx" data-id="${id}" data-f="x${id}" aria-label="Ta bort ${name}">×</button>` : r.done ? '' : `<button class="have" data-act="have" data-id="${id}" data-f="h${id}" aria-label="${esc(big(r.name))} finns redan, köp inte">Har redan</button>`}</div>`;
    };
    let html = [MORE, ...CATS].map(c => {
      const g = rows.filter(r => r.cat === c), k = g.filter(r => !r.done).length;
      return g.length ? `<h3>${c}<span>${k ? k + ' kvar' : 'klart'}</span></h3>` + g.map(item).join('') : '';
    }).join('');
    if (!rows.length) html = `<p class="none">${ready() ? 'Listan fylls på när ni lägger upp maträtter.' : ''}</p>`;
    else if (!left.length) html = '<p class="none">Allt är avbockat. Trevlig fjällvecka!</p>' + html;
    fill($('shop'), html);
    $('shopsub').textContent = menu.length ? `${plural(menu.length, 'middag', 'middagar')} för ${plural(persons, 'person', 'personer')}. ${done.length} av ${rows.length} varor avbockade, ${plural(Object.values(prog).filter(g => g.total && g.have === g.total).length, 'rätt klar', 'rätter klara')} att laga.` : '';
    $('meter').style.width = rows.length ? done.length / rows.length * 100 + '%' : 0;
    $('meter').classList.toggle('full', !!rows.length && !left.length);
    $('nL').textContent = $('nL2').textContent = left.length || '';
    if (document.activeElement !== $('source')) $('source').value = source();
    document.querySelector('[data-act=uncheck]').hidden = !done.length;
    document.querySelector('[data-act=copy]').hidden = !left.length;
  }

  function drawMed(needed) {
    const list = Object.entries(S.brings).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    fill($('med'), list.map(([id, b]) => {
      const n = canon(b.n), r = needed.find(x => x.name === n), by = S.people[b.by]?.name;
      const use = !r ? 'Ingen rätt på menyn behöver den' : r.brought ? 'Räcker till ' + andList(r.from) : r.helped ? `Resten, ${r.text}, ligger på inköpslistan` : 'Går inte att räkna av, så varan ligger kvar på inköpslistan';
      const qty = amount(b.u, b.a) || (r?.brought ? r.text : '');
      return `<div class="item med"><span class="mtext"><span class="n">${esc(b.n)}</span><span class="sub">${esc((by ? by + ' tar med. ' : '') + use)}</span></span><span class="q">${esc(qty)}</span><button class="x" data-act="unbring" data-id="${esc(id)}" data-f="u${esc(id)}" aria-label="Ta inte med ${esc(b.n)}">×</button></div>`;
    }).join('') || `<p class="none">${ready() ? 'Inget än. Skriv vad du tar med här, eller tryck Har redan vid en vara på inköpslistan.' : ''}</p>`);
    $('nM').textContent = $('nM2').textContent = list.length || '';
  }

  function drawLib() {
    const q = $('libSearch').value.trim().toLowerCase(), have = new Set(dessertOf ? [] : Object.values(S.dishes).map(d => d.name.toLowerCase()));
    const hits = (dessertOf ? DESSERTS : RECIPES).filter(r => !q || [r.name, r.tag, ...r.ingredients.map(i => i.n)].join(' ').toLowerCase().includes(q));
    fill($('lib'), hits.map(r => `<li><div><b>${esc(r.name)}</b><small>${esc(big([r.tag, 'cirka ' + r.time + ' min'].filter(Boolean).join(', ')))}. ${esc(big(r.ingredients.slice(0, 5).map(i => i.n).join(', ')))}${r.ingredients.length > 5 ? ' med mera' : ''}.</small></div>${have.has(r.name.toLowerCase()) ? '<span class="added">Tillagd</span>' : `<button class="primary" data-act="lib" data-id="${r.id}" data-f="l${r.id}" aria-label="Lägg till ${esc(r.name)}">Lägg till</button>`}</li>`).join('')
      || '<li><small>Inget förslag matchar. Skriv den själv under Skriv en egen.</small></li>');
  }
  function drawPeople() {
    fill($('people'), Object.entries(S.people).sort((a, b) => a[1].name.localeCompare(b[1].name, 'sv'))
      .map(([id, p]) => `<button type="button" data-act="iam" data-id="${esc(id)}" data-f="p${esc(id)}" aria-pressed="${id === me}">${esc(p.name)}</button>`).join(''));
  }

  function toast(text, undoFn) {
    undo = undoFn || null;
    const t = $('toast');
    t.firstElementChild.textContent = text;
    t.lastElementChild.hidden = !undo;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; undo = null; }, undo ? 8000 : 4500);
  }
  const ask = (title, text, yes, fn) => { $('hA').textContent = title; $('askText').textContent = text; $('askYes').textContent = yes; askYes = fn; $('dlgAsk').showModal(); };

  // ---- Göra ----
  function asMe(fn) {
    if (myName()) return fn();
    afterWho = fn;
    drawPeople(); $('whoName').value = ''; $('dlgWho').showModal();
  }
  const cleanName = s => s.trim().replace(/\s+/g, ' ').slice(0, 40).trim();
  // Samma namn är samma person, oavsett vem som skrev in det först.
  function personId(name) {
    const old = Object.entries(S.people).find(([, p]) => p.name.toLowerCase() === name.toLowerCase());
    if (old) return old[0];
    const id = newId(), p = { name, at: Date.now() };
    S.people = { ...S.people, [id]: p };
    put('people', id, p);
    return id;
  }
  function iAm(id) {
    me = id; ls.set('fjallmat:jag', id);
    $('dlgWho').close(); render();
    const fn = afterWho; afterWho = null; fn?.();
  }
  const castVote = id => put('votes', id + '_' + me, { dish: id, person: me });

  function addDish(d) {
    const id = newId(), dish = { ...d, by: me, at: Date.now() };
    put('dishes', id, dish); castVote(id);
    const all = rank({ ...S.dishes, [id]: dish }, { ...S.votes, ny: { dish: id, person: me } }), menu = all.slice(0, menuSize(all));
    toast(source() === 'alla' || menu.some(x => x.id === id) ? d.name + ' är tillagd, och ingredienserna finns på inköpslistan.'
      : d.name + ' är tillagd. Den kommer med på inköpslistan när den röstas upp på menyn.');
  }
  function removeDish(id) {
    const d = S.dishes[id], votes = Object.entries(S.votes).filter(([, v]) => v.dish === id);
    if (!d) return;
    del('dishes', id); votes.forEach(([k]) => del('votes', k));
    toast(d.name + ' är borttagen.', () => { put('dishes', id, d); votes.forEach(([k, v]) => put('votes', k, v)); });
  }

  // Vilka rätter blir klara av en ändring? På mobilen syns maträtterna inte bredvid listan, så det sägs i klartext.
  function finished(items, brings) {
    const { menu } = current(), p = setting('persons'), of = (i, b) => progress(menu, shopping(menu, p, i, b));
    const was = of(S.items, S.brings), is = of(items, brings);
    const names = menu.filter(d => is[d.id].total && is[d.id].have === is[d.id].total && was[d.id].have < was[d.id].total).map(d => d.name);
    return names.length ? 'Allt till ' + andList(names) + ' finns nu.' : '';
  }

  // Visa var en vara hamnade.
  function pointAt(pane, f) {
    draw();
    const row = $(pane).querySelector('[data-f="' + CSS.escape(f) + '"]')?.closest('.item');
    if (!row) return;
    const r = row.getBoundingClientRect(), low = document.querySelector('.tabs').getBoundingClientRect().height;
    if (r.top < 0 || r.bottom > innerHeight - low) row.scrollIntoView({ block: 'center' });
    row.animate([{ background: '#ffd12e88' }, { background: 'transparent' }], { duration: 1600 });
  }
  function addExtra(x) {
    const n = canon(x.n), same = Object.entries(S.extras).find(([, e]) => canon(e.n) === n);
    const save = (id, e) => { S.extras = { ...S.extras, [id]: e }; put('extras', id, e); pointAt('shop', 'tickx' + id); };
    if (same) {
      const [id, e] = same;
      if (e.done) return save(id, { ...e, ...(x.a ? { a: x.a, u: x.u } : {}), done: false, at: Date.now() });
      if (!x.a) { pointAt('shop', 'tickx' + id); return toast(big(e.n) + ' står redan på listan.'); }
      if (!e.a || e.u === x.u) {
        const a = (e.a || 0) + x.a;
        save(id, { ...e, a, u: x.u });
        return toast(`${big(e.n)} stod redan på listan. Nu är det ${amount(x.u, a)}.`);
      }
    } else if (!x.a) {
      const r = shopping(current().menu, setting('persons'), S.items, S.brings).find(r => r.name === n && !r.done && !r.brought);
      if (r) { pointAt('shop', 'tick' + r.key); return toast(`${big(r.name)} står redan på listan${r.text ? ', ' + r.text : ''}.`); }
    }
    save(newId(), { ...x, done: false, by: me || '', at: Date.now() });
  }
  // Det någon tar med försvinner från inköpslistan, även om det låg under Mer att köpa.
  function addBring(x) {
    const n = canon(x.n), id = newId(), b = { ...x, by: me, at: Date.now() };
    const old = Object.entries(S.extras).filter(([, e]) => canon(e.n) === n && !e.done);
    const done = finished(S.items, { ...S.brings, [id]: b });
    S.brings = { ...S.brings, [id]: b };
    put('brings', id, b);
    for (const [k, e] of old) x.a && e.a && e.u === x.u && e.a > x.a ? put('extras', k, { ...e, a: e.a - x.a }) : del('extras', k);
    render();
    toast(`Du tar med ${x.n.toLowerCase()}. ${done}`.trim(), () => { del('brings', id); old.forEach(([k, e]) => put('extras', k, e)); });
  }

  const findRow = key => shopping(current().menu, setting('persons'), S.items, S.brings).find(r => r.key === key);
  // got: false betyder "inte avbockad". En ändrad mängd ligger kvar även när bocken tas bort.
  const untick = key => S.items[key]?.adj ? put('items', key, { got: false, adj: S.items[key].adj, by: me || '', at: Date.now() }) : del('items', key);

  // ---- Ändra en vara: namn och mängd ----
  let qtyOf = null;
  const qtyRow = () => {
    const e = S.extras[qtyOf];
    return e ? { extra: e, name: e.n, text: amount(e.u, e.a) } : findRow(qtyOf);
  };
  const dishesOf = r => Object.keys(r.per).filter(id => S.dishes[id]);
  function openQty(id) {
    qtyOf = id;
    const r = qtyRow();
    if (!r) return;
    const shown = r.zero ? '' : r.text, many = !r.extra && r.from.length > 1;
    $('qInfo').textContent = r.extra ? '' : `Till ${andList(r.from)}.` + (r.adj ? (r.calc ? ` Uträknat: ${r.calc}.` : '') : r.text ? ` Uträknat: ${r.text}${r.hint ? ' (' + r.hint + ')' : ''}.` : '');
    $('qName').value = $('qName').defaultValue = big(r.name);
    $('qNameHelp').textContent = r.extra ? '' : `Ett nytt namn ändras också i ${many ? 'recepten' : 'receptet'}.`;
    $('qVal').value = $('qVal').defaultValue = shown;
    $('qErr').textContent = ''; $('qReset').hidden = !r.adj;
    $('qDrop').textContent = `Ta bort ur ${many ? 'recepten' : 'receptet'}`;
    $('qDrop').hidden = !!r.extra || dishesOf(r).some(id => partsOf(S.dishes[id]).some(p => (p.ingredients || []).every(i => canon(i.n) === r.name)));  // en rätt behöver minst en ingrediens
    qtyPreview();
    $('dlgQty').showModal(); $('qVal').focus(); $('qVal').select();
  }
  // Nytt namn, eller null om namnet är detsamma som förut.
  function newName(r) {
    const v = $('qName').value.trim(), x = v !== $('qName').defaultValue && parseLine(v);
    return x && canon(x.n) !== canon(r.name) ? x.n : null;
  }
  const readQty = r => parseQty($('qVal').value, newName(r) || r.name, r.zero || !r.text ? r.calc || '' : r.text);
  function qtyPreview() {
    const r = qtyRow(), q = r && $('qVal').value.trim() && readQty(r), one = q && Object.entries(q);
    const h = one && one.length === 1 ? hint(canon(newName(r) || r.name), ...one[0]) : '';
    $('qPrev').textContent = q ? `Det blir ${textOf(q)}${h ? ' (' + h + ')' : ''}.` : 'Skriv till exempel 2 kg, 500 g eller 10 st.';
  }
  // want är mängden som ska köpas, {} är tillbaka till det uträknade och null är oförändrad mängd.
  function saveQty(want, name = null) {
    const r = qtyRow(), id = qtyOf, now = { by: me || '', at: Date.now() };
    $('dlgQty').close();
    if (!r) return;
    if (r.extra) {
      const [u, a] = want ? Object.entries(want)[0] || ['', null] : [r.extra.u || '', r.extra.a ?? null];
      put('extras', id, { ...r.extra, n: name || r.extra.n, u, a });
      return;
    }
    if (name) return renameItem(r, name, want);
    const old = S.items[id], adj = Object.keys(want).length ? adjustTo(r, want) : null;
    if (adj) put('items', id, { ...old, got: old?.got || false, adj, ...now });
    else if (old?.got) { const { adj: _, ...rest } = old; put('items', id, { ...rest, ...now }); }
    else if (old) del('items', id);
    toast(adj ? `${big(r.name)} är ändrad till ${textOf(want)} för alla.` : `${big(r.name)} följer uträkningen igen.`);
  }

  // Skriver nya ingredienser i rätterna och nytt läge för raderna i listan. Ger tillbaka en funktion som ångrar.
  function changeRows(dishes, items) {
    const setDishes = m => { for (const [id, part] of Object.entries(m)) if (S.dishes[id]) put('dishes', id, { ...S.dishes[id], ...part }); };
    const setItems = m => { for (const [k, v] of Object.entries(m)) if (v) put('items', k, v); else if (S.items[k]) del('items', k); };
    const was = Object.fromEntries(Object.keys(dishes).map(id => [id, eachPart(S.dishes[id], ing => ing)])), had = Object.fromEntries(Object.keys(items).map(k => [k, S.items[k]]));
    setDishes(dishes); setItems(items);
    return () => { setDishes(was); setItems(had); };
  }
  function renameItem(r, name, want) {
    const key = keyOf(canon(name)), persons = setting('persons'), { menu } = current(), there = findRow(key);
    const dishes = Object.fromEntries(dishesOf(r).map(id => [id, eachPart(S.dishes[id], ing => ing.map(i => canon(i.n) === r.name ? { ...i, n: name } : i))]));
    let item = mergeItems(want ? { ...S.items[r.key], adj: null } : S.items[r.key], S.items[key]);
    if (want && Object.keys(want).length) {
      // Finns varan redan på listan läggs mängderna ihop, annars blir det precis den mängd som skrevs in.
      const next = shopping(menu.map(d => ({ ...d, ...dishes[d.id] })), persons, { ...S.items, [r.key]: null, [key]: item }, S.brings).find(x => x.key === key);
      const adj = next && !next.brought ? adjustTo(next, addUp(want, there && !there.brought && !there.done ? there.left : {})) : null;
      const { adj: _, ...rest } = item || {};
      item = adj || rest.got ? { got: false, ...rest, ...(adj && { adj }) } : null;
    }
    const undo = changeRows(dishes, { [r.key]: null, [key]: item && { ...item, by: me || '', at: Date.now() } });
    toast(`${big(r.name)} är utbytt mot ${canon(name)} i ${andList(r.from)}.`, undo);
  }
  function dropItem() {
    const r = qtyRow();
    $('dlgQty').close();
    if (!r || r.extra) return;
    const undo = changeRows(Object.fromEntries(dishesOf(r).map(id => [id, eachPart(S.dishes[id], ing => ing.filter(i => canon(i.n) !== r.name))])), { [r.key]: null });
    toast(`${big(r.name)} är borttagen ur ${andList(r.from)}.`, undo);
  }

  // ---- Ändra direkt i receptet ----
  // inl är fältet någon skriver i: rätt, del (0 rätten, 1 efterrätten), sort, rad, texten från början och skalan när det öppnades.
  function startInl(b, e) {
    if (inl) endInl(true);
    const { id, k, i = '' } = b.dataset, p = +b.dataset.p, d = S.dishes[id], x = p ? d?.dessert : d;
    if (!x) return;
    const f = setting('persons') / (x.servings || 4), g = k === 'ing' ? x.ingredients[i] : null, qty = g ? exact(g.u, g.a && g.a * f) : '';
    if (k === 'ing' && !g) return;
    const start = { name: x.name, about: x.about, serv: String(x.servings || 4), how: waterText(x.how, f), link: x.link, ing: g && [qty, g.n].filter(Boolean).join(' ') }[k] || '';
    inl = { id, p, k, i: String(i), f, g, start };
    draw();
    const el = $('inl');
    if (!el) { inl = null; return; }
    el.focus();
    // Tryck på mängden markerar siffran, tryck på namnet markerar namnet.
    if (k === 'ing') { const n = (qty.match(/^[\d\s.,]*\d/) || [''])[0].length; n && e?.target.closest('.qv') ? el.setSelectionRange(0, n) : el.setSelectionRange(qty ? qty.length + 1 : 0, start.length); }
    else if (k === 'serv') el.select();
    else el.setSelectionRange(start.length, start.length);
  }
  function endInl(save) {
    const x = inl, el = $('inl');
    if (!x) return;
    inl = null;
    const v = el ? el.value.trim() : '';
    if (save && el && v !== x.start.trim()) applyInl(x, v);
    draw();
  }
  function setPart(x, patch) {
    const d = S.dishes[x.id];
    if (d && (!x.p || d.dessert)) put('dishes', x.id, x.p ? { ...d, dessert: { ...d.dessert, ...patch } } : { ...d, ...patch });
  }
  const listOf = x => [...((x.p ? S.dishes[x.id]?.dessert : S.dishes[x.id])?.ingredients || [])];
  // Raden kan ha flyttats av någon annan under tiden, så den söks upp på nytt.
  function rowOf(x, list) {
    const same = g => g && g.n === x.g.n && g.a === x.g.a && g.u === x.g.u, i = same(list[x.i]) ? +x.i : list.findIndex(same);
    if (i < 0) toast('Någon annan ändrade raden samtidigt. Försök igen.');
    return i;
  }
  function dropIng(x) {
    const list = listOf(x), i = rowOf(x, list);
    if (i < 0) return;
    if (list.length < 2) return toast('En rätt behöver minst en ingrediens.');
    const [g] = list.splice(i, 1);
    setPart(x, { ingredients: list });
    toast(`${big(g.n)} är borttagen ur receptet.`, () => { const now = listOf(x); if (now.length) { now.splice(i, 0, g); setPart(x, { ingredients: now }); } });
  }
  function applyInl(x, v) {
    const flat = v.replace(/\s+/g, ' '), store = r => ({ n: r.n, u: r.u, a: r.a === null ? null : +(r.a / x.f).toFixed(6) });
    if (x.k === 'name') return flat ? setPart(x, { name: flat }) : toast('Rätten behöver ett namn.');
    if (x.k === 'about') return setPart(x, { about: flat });
    if (x.k === 'how') return setPart(x, { how: waterText(v, 1 / x.f, true) });
    if (x.k === 'serv') { const n = parseInt(v, 10); return n >= 1 && n <= 40 ? setPart(x, { servings: n }) : toast('Ange 1 till 40 personer.'); }
    if (x.k === 'link') {
      const link = !v || /^https?:\/\//i.test(v) ? v : 'https://' + v;
      return !link || /^https?:\/\/[^\s.]+\.\S+$/i.test(link) ? setPart(x, { link }) : toast('Det ser inte ut som en länk. Den ska börja med https://');
    }
    const list = listOf(x), r = parseLine(v);
    if (x.k === 'add') { if (r) setPart(x, { ingredients: [...list, store(r)].slice(0, 60) }); return; }
    if (!v) return dropIng(x);
    const i = r ? rowOf(x, list) : -1, was = parseLine(x.start);
    if (i < 0) return;
    list[i] = was && was.a === r.a && was.u === r.u ? { ...x.g, n: r.n } : store(r);  // bara namnet ändrat: rör inte mängden
    setPart(x, { ingredients: list });
  }

  // ---- Välja dag och kock ----
  let cook = null;  // { id, was, sel }: rätten, de som var valda när rutan öppnades och de som är valda nu
  function openCook(id) {
    const d = S.dishes[id];
    if (!d) return;
    cook = { id, was: new Set(cookIds(d)), sel: new Set(cookIds(d)) };
    $('hC').textContent = 'När lagas ' + d.name + '?';
    $('cName').value = ''; $('cDay').value = $('cDay').defaultValue = dayOf(d);
    drawCooks();
    $('dlgCook').showModal();
  }
  const iso = t => [t.getFullYear(), String(t.getMonth() + 1).padStart(2, '0'), String(t.getDate()).padStart(2, '0')].join('-');
  // Första dagen utan mat, räknat från den första som är bestämd.
  function nextFree(taken) {
    if (!taken.length) return '';
    const [y, m, d] = [...taken].sort()[0].split('-'), t = new Date(y, m - 1, d), today = iso(new Date());
    while (taken.includes(iso(t)) || iso(t) < today) t.setDate(t.getDate() + 1);
    return iso(t);
  }
  function drawCooks() {
    if (!S.dishes[cook.id]) return $('dlgCook').close();
    const day = $('cDay').value, others = Object.entries(S.dishes).filter(([id, d]) => id !== cook.id && dayOf(d)), same = others.filter(([, d]) => d.day === day).map(([, d]) => d.name);
    $('cDayInfo').textContent = day ? `${big(dayText(day))}.${same.length ? ` Då lagas också ${andList(same)}.` : ''}` : 'En rätt med bestämd dag är alltid med på menyn, oavsett röster.';
    const free = nextFree(others.map(([, d]) => d.day));
    $('cFree').hidden = !free || free === day; $('cFree').dataset.v = free; $('cFree').textContent = free ? 'Nästa lediga dag, ' + dayText(free) : '';
    $('cNoDay').hidden = !day;
    const list = Object.entries(S.people).sort((a, b) => a[1].name.localeCompare(b[1].name, 'sv'));
    $('cHelp').textContent = list.length ? 'Välj en eller flera.' : 'Ingen har skrivit sitt namn än. Skriv vem som lagar.';
    $('cLabel').textContent = list.length ? 'Någon som inte finns med' : 'Namn';
    fill($('cooks'), list.map(([id, p]) => `<button type="button" data-act="cookp" data-id="${esc(id)}" data-f="k${esc(id)}" aria-pressed="${cook.sel.has(id)}">${esc(p.name)}</button>`).join(''));
  }
  function saveCooks() {
    const d = S.dishes[cook.id], { id, was, sel } = cook, day = $('cDay').value, newDay = day !== $('cDay').defaultValue;
    $('cName').value.split(/\s*(?:,|&|\soch\s)\s*/i).map(cleanName).filter(Boolean).forEach(n => sel.add(personId(n)));
    $('dlgCook').close();
    if (!d) return;
    // Bara det som ändrats här skrivs, så att någon annans val samtidigt inte försvinner.
    const cooks = [...new Set([...cookIds(d).filter(v => sel.has(v) || !was.has(v)), ...[...sel].filter(v => !was.has(v))])];
    if (!newDay && cooks.length === cookIds(d).length && cooks.every(v => cookIds(d).includes(v))) return;
    const { all, n } = current(), outside = all.findIndex(x => x.id === id) >= n, next = { ...d, cooks, ...(newDay && { day }) };
    put('dishes', id, next);
    const names = andList(namesOf(cooks)), when = dayOf(next) && dayText(dayOf(next));
    toast((when ? `${d.name} lagas ${when}${names ? ' av ' + names : ''}.` : names ? `${names} lagar ${d.name}.` : `${d.name} har ingen dag eller kock än.`) + (when && outside ? ' Den är nu med på menyn.' : ''));
  }

  function setMode(m) {
    mode = m;
    $('paneLib').hidden = m !== 'lib'; $('fDish').hidden = m !== 'own';
    for (const b of $('dishTabs').children) b.setAttribute('aria-pressed', b.dataset.v === m);
    if (m === 'lib') drawLib(); else preview();
  }
  // Utan id: ny maträtt. Med id: ny efterrätt till den rätten. Det som redan finns ändras direkt i receptet.
  function openDish(id = null) {
    const dish = id && S.dishes[id], key = id || 'ny';
    if (id && !dish) return;
    if (formFor !== key) $('fDish').reset();  // ett påbörjat förslag ligger kvar om man råkar stänga
    formFor = key; dessertOf = id;
    $('hD').textContent = id ? 'Efterrätt till ' + dish.name : 'Lägg till maträtt';
    $('dNameLabel').textContent = id ? 'Efterrätt' : 'Maträtt';
    $('dName').placeholder = id ? 'Blåbärspaj' : 'Älgfärsbiffar med gräddsås';
    $('dIng').placeholder = id ? '400 g frysta blåbär\n2 dl vetemjöl\n100 g smör' : '600 g älgfärs\n2 gula lökar\n3 dl vispgrädde\nsalt';
    $('dSave').textContent = id ? 'Lägg till efterrätten' : 'Lägg till maträtten';
    $('aboutBox').hidden = !!id; $('dErr').textContent = ''; $('libSearch').value = '';
    setMode(id ? 'lib' : mode);
    $('dlgDish').showModal();
  }
  function setDessert(id, dessert) {
    const d = S.dishes[id];
    if (!d) return;
    const old = d.dessert, { menu } = current();
    put('dishes', id, { ...d, dessert });
    if (!dessert) toast(`${old.name} är borttagen som efterrätt till ${d.name}.`, () => S.dishes[id] && put('dishes', id, { ...S.dishes[id], dessert: old }));
    else toast(`${dessert.name} är efterrätt till ${d.name}. ${menu.some(x => x.id === id) ? 'Ingredienserna finns på inköpslistan.' : 'Ingredienserna kommer med på inköpslistan när rätten är på menyn.'}`);
  }
  function preview() {
    fill($('dPrev'), parseList($('dIng').value).map(i => `<li><span>${esc([amount(i.u, i.a, false), i.n].filter(Boolean).join(' '))}</span></li>`).join(''));
  }
  function saveDish() {
    const name = $('dName').value.trim(), ingredients = parseList($('dIng').value), link = $('dLink').value.trim();
    const servings = Math.round(+$('dServ').value);
    const err = !name ? `Skriv vad ${dessertOf ? 'efterrätten' : 'maträtten'} heter.` : !ingredients.length ? 'Skriv minst en ingrediens.'
      : !(servings >= 1 && servings <= 40) ? 'Ange hur många mängderna räcker till, 1 till 40.'
      : link && !/^https?:\/\/\S+$/i.test(link) ? 'Länken behöver börja med https://' : '';
    $('dErr').textContent = err;
    if (err) return;
    const d = { name, about: $('dAbout').value.trim().replace(/\s+/g, ' '), servings, ingredients, how: $('dHow').value.trim(), link };
    if (dessertOf) {
      const { about: _, ...dessert } = d;
      setDessert(dessertOf, dessert);
    } else addDish(d);
    $('dlgDish').close(); $('fDish').reset(); formFor = ''; preview();
  }

  const copy = (text, ok) => {
    const p = navigator.clipboard?.writeText(text) || Promise.reject();
    p.then(() => toast(ok), () => toast('Webbläsaren tillät inte kopiering.'));
  };
  function copyList() {
    const persons = setting('persons'), left = listRows(shopping(current().menu, persons, S.items, S.brings)).filter(r => !r.done);
    copy(['Inköpslista för ' + plural(persons, 'person', 'personer'),
      ...[...CATS, MORE].map(c => { const g = left.filter(r => r.cat === c); return g.length ? '\n' + c + '\n' + g.map(r => '- ' + big(r.name) + (r.text ? ', ' + r.text : '') + (r.hint ? ' (' + r.hint + ')' : '')).join('\n') : ''; }).filter(Boolean)
    ].join('\n'), 'Inköpslistan är kopierad.');
  }

  const ACT = {
    who() { afterWho = null; drawPeople(); $('whoName').value = ''; $('dlgWho').showModal(); },
    iam: b => iAm(b.dataset.id),
    close: b => b.closest('dialog').close(),
    step: b => setSetting(b.dataset.k, setting(b.dataset.k) + +b.dataset.d),
    view(b) {
      view = b.dataset.v; ls.set('fjallmat:vy', view); draw();
      document.querySelector('.shopin').scrollTop = 0;
      if (b.closest('.tabs')) scrollTo(0, 0);
    },
    add: () => asMe(() => openDish()),
    mode: b => setMode(b.dataset.v),
    lib(b) {
      const r = (dessertOf ? DESSERTS : RECIPES).find(x => x.id === b.dataset.id), d = { name: r.name, tag: r.tag, time: r.time, how: r.how, servings: r.servings, ingredients: r.ingredients };
      if (!dessertOf) return addDish(d);
      $('dlgDish').close(); setDessert(dessertOf, d);
    },
    dessert(b) {
      const id = b.dataset.id;
      if (!S.dishes[id]?.dessert) return asMe(() => openDish(id));
      open.add(id); draw();
      [...$('dishes').children].find(li => li.dataset.id === id)?.querySelector('h4')?.scrollIntoView({ block: 'center' });
    },
    undessert: b => setDessert(b.dataset.id, null),
    inl: startInl,
    inlok: () => endInl(true),
    ingdel() { const x = inl; inl = null; if (x) dropIng(x); draw(); },
    freeday(b) { $('cDay').value = b.dataset.v; drawCooks(); },
    noday() { $('cDay').value = ''; drawCooks(); },
    vote: b => asMe(() => { const id = b.dataset.id, k = id + '_' + me; S.votes[k] ? del('votes', k) : castVote(id); }),
    open(b) { const id = b.dataset.id; open.has(id) ? open.delete(id) : open.add(id); draw(); },
    remove: b => removeDish(b.dataset.id),
    cook: b => openCook(b.dataset.id),
    cookp(b) { const { sel } = cook, id = b.dataset.id; sel.has(id) ? sel.delete(id) : sel.add(id); drawCooks(); },
    tick(b) {
      const key = b.dataset.id, r = findRow(key);
      if (!r) return;
      if (r.zero) return openQty(key);
      if (r.done) return untick(key);
      const it = { got: r.buy, ...(r.adj && { adj: r.adj, gotAdj: r.adj }), for: Object.keys(r.per), by: me || '', at: Date.now() };
      const done = finished({ ...S.items, [key]: it }, S.brings);
      put('items', key, it);
      if (done) toast(done);
    },
    qty: b => openQty(b.dataset.id),
    qreset() { saveQty({}); },
    qdrop: dropItem,
    tickx(b) { const e = S.extras[b.dataset.id]; if (e) put('extras', b.dataset.id, { ...e, done: !e.done }); },
    have(b) {
      const r = findRow(b.dataset.id);
      if (r) asMe(() => addBring({ n: r.name, a: null, u: '' }));
    },
    unbring(b) {
      const id = b.dataset.id, e = S.brings[id];
      if (!e) return;
      del('brings', id);
      toast(big(e.n) + ' tas inte med längre.', () => put('brings', id, e));
    },
    delx(b) { const id = b.dataset.id, e = S.extras[id]; if (!e) return; del('extras', id); toast(e.n + ' är borttagen.', () => put('extras', id, e)); },
    uncheck() {
      const items = Object.entries(S.items).filter(([, i]) => i.got), ex = Object.entries(S.extras).filter(([, e]) => e.done);
      items.forEach(([k]) => untick(k)); ex.forEach(([k, e]) => put('extras', k, { ...e, done: false }));
      toast('Alla bockar är borta.', () => { items.forEach(([k, v]) => put('items', k, v)); ex.forEach(([k, e]) => put('extras', k, e)); });
    },
    copy: copyList,
    share: () => copy(location.href, 'Länken är kopierad. Skicka den till gänget.'),
    undo() { const fn = undo; $('toast').hidden = true; undo = null; fn?.(); },
    wipe: () => ask('Rensa exemplet?', 'Alla maträtter, namn, röster, varor och bockar tas bort, så att ni kan börja med en tom lista. Det går inte att ångra.', 'Rensa allt', async () => {
      const all = ['dishes', 'votes', 'items', 'extras', 'brings', 'people'].flatMap(c => Object.keys(S[c]).map(id => [c, id]));
      while (all.length) await Promise.all(all.splice(0, 8).map(([c, id]) => del(c, id)));
      await del('settings', 'demo');
    }),
    create() { room.create(); startScreen(false); draw(); connect(); }
  };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (b && (store || ['create', 'view', 'close'].includes(b.dataset.act))) ACT[b.dataset.act](b, e);
    else if (e.target.nodeName === 'DIALOG') e.target.close();
  });
  // Trycker man någon annanstans sparas fältet, men först när det trycket har hunnit göra sitt.
  let down = false, leaving = null;
  const leave = () => { const x = leaving; leaving = null; if (x && x === inl) endInl(true); };
  document.addEventListener('pointerdown', () => { down = true; }, true);
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => setTimeout(() => { down = false; leave(); }), true);
  $('dishes').addEventListener('focusout', e => { if (inl && e.target.id === 'inl') { leaving = inl; if (!down) setTimeout(leave); } });
  $('dishes').addEventListener('keydown', e => {
    if (e.target.id !== 'inl' || e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); endInl(false); }
    if (e.key !== 'Enter' || (inl.k === 'how' && !e.metaKey && !e.ctrlKey)) return;
    e.preventDefault();
    const { id, p, k } = inl, more = k === 'add' && e.target.value.trim();
    endInl(true);
    if (more) startInl({ dataset: { id, p, k } });
  });
  $('dishes').addEventListener('paste', e => {  // flera rader ur ett recept blir flera ingredienser
    const text = e.clipboardData?.getData('text') || '';
    if (inl?.k !== 'add' || e.target.id !== 'inl' || !/\S\s*\n\s*\S/.test(text)) return;
    e.preventDefault();
    const x = inl; inl = null;
    setPart(x, { ingredients: [...listOf(x), ...parseList(text).map(r => ({ ...r, a: r.a === null ? null : +(r.a / x.f).toFixed(6) }))].slice(0, 60) });
    draw();
  });
  $('askYes').addEventListener('click', () => { $('dlgAsk').close(); askYes?.(); });
  $('dlgWho').addEventListener('close', () => setTimeout(() => { if (!$('dlgWho').open) afterWho = null; }));
  $('fWho').addEventListener('submit', e => {
    e.preventDefault();
    const name = cleanName($('whoName').value);
    if (!name) return $('whoName').focus();
    iAm(personId(name));
  });
  for (const k of ['qName', 'qVal']) $(k).addEventListener('input', () => { $('qErr').textContent = ''; qtyPreview(); });
  $('fQty').addEventListener('submit', e => {
    e.preventDefault();
    const r = qtyRow(), v = $('qVal').value.trim(), typed = parseLine($('qName').value);
    if (!r) return $('dlgQty').close();
    const name = newName(r), same = v === $('qVal').defaultValue;
    if (!typed) return void ($('qErr').textContent = 'Skriv vad varan heter.');
    if (name && typed.a) return void ($('qErr').textContent = 'Skriv mängden i rutan under Mängd att köpa.');
    if (same && !name) return $('dlgQty').close();
    const q = same ? null : v ? readQty(r) : {};
    if (q || same) return saveQty(q, name);
    $('qErr').textContent = /^0+([.,]0+)?\s*\S*$/.test(v) && !r.extra ? 'Behöver ni inte köpa den, tryck Har redan i listan i stället.' : 'Jag förstår inte mängden. Skriv till exempel 2 kg eller 10 st.';
  });
  for (const e of ['input', 'change']) $('cDay').addEventListener(e, drawCooks);
  $('fCook').addEventListener('submit', e => { e.preventDefault(); saveCooks(); });
  $('fDish').addEventListener('submit', e => { e.preventDefault(); saveDish(); });
  $('dIng').addEventListener('input', preview);
  $('libSearch').addEventListener('input', drawLib);
  $('extra').addEventListener('submit', e => {
    e.preventDefault();
    const x = parseLine($('extraText').value);
    if (!x || !store) return;
    addExtra(x);
    $('extraText').value = '';
  });
  $('bring').addEventListener('submit', e => {
    e.preventDefault();
    const x = parseLine($('bringText').value);
    if (!x || !store) return;
    asMe(() => { addBring(x); $('bringText').value = ''; });
  });
  $('source').addEventListener('change', () => store && put('settings', 'source', { v: $('source').value }));
  for (const k of ['persons', 'dinners']) {
    $(k).addEventListener('change', () => { const v = parseInt($(k).value, 10); if (v > 0) setSetting(k, v); $(k).value = setting(k); });
    $(k).addEventListener('focus', () => $(k).select());
    $(k).addEventListener('keydown', e => { if (e.key === 'Enter') $(k).blur(); });
  }

  // ---- Start ----
  const STATUS = {
    local: 'Testläge: sparas bara i den här webbläsaren.',
    demo: 'Sparat. Ändringar syns direkt på alla enheter som har sidan öppen.',
    live: 'Alla med länken ser samma lista.',
    connecting: 'Hämtar listan…',
    offline: 'Ingen kontakt just nu. Låt sidan vara öppen, så skickas ändringarna när nätet är tillbaka.',
    slow: 'Listan svarar inte. Kontrollera att du har nät.',
    denied: 'Databasen släpper inte in den här länken. Kontrollera reglerna i Firebase.',
    lost: 'Kontakten med listan bröts. Ladda om sidan.'
  };
  let status = 'connecting';
  const showStatus = () => { $('status').textContent = status === 'demo' && S.settings.demo ? 'Exempel med påhittade namn och röster. Allt går att ändra.' : STATUS[status]; };

  function connect() {
    if (shared()) $('share').hidden = false;
    openStore({
      onData(col, map) { S[col] = map; loaded.add(col); showStatus(); render(); },
      onStatus(s) { status = s; showStatus(); }
    }).then(s => { store = s; render(); }, () => { status = 'slow'; showStatus(); });
  }

  function startScreen(on) {
    $('start').hidden = !on;
    $('app').hidden = document.querySelector('.bar').hidden = $('who').hidden = on;
    document.body.classList.toggle('nostart', on);
  }
  const start = saved => {
    if (shared()) {
      const code = room.current() || room.last();
      addEventListener('hashchange', () => location.reload());
      if (code) room.enter(code);
      else return startScreen(true);
    }
    draw(); connect();
    // En ny version av sidan laddar om den. Halvskriven text följer med.
    if (saved?.f) for (const [k, v] of Object.entries(saved.f)) if ($(k)) $(k).value = v;
    if (saved?.own) { mode = 'own'; setMode('own'); $('dlgDish').showModal(); }
  };
  const fields = ['dName', 'dIng', 'dServ', 'dHow', 'dLink', 'extraText', 'bringText'];
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ own: $('dlgDish').open && mode === 'own' && !dessertOf, f: Object.fromEntries(fields.map(k => [k, $(k).value])) }));
  hot?.ready ? hot.ready(start) : start(hot?.data);
})();
