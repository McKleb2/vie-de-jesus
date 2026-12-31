{
'use strict';
const $ = i => document.getElementById(i);
const ech = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ic = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const maj = s => s[0].toUpperCase() + s.slice(1);
const cap = async n => { try { return self.claude?.use ? await claude.use(n) : null; } catch { return null; } };

/* ---------- Mémoire de l'appareil (IndexedDB) ---------- */
let base = null;
const ouvre = () => new Promise(ok => {
  try {
    const r = indexedDB.open('vie-jesus-365', 1);
    r.onupgradeneeded = () => { const b = r.result; b.createObjectStore('kv'); b.createObjectStore('jours', { keyPath: 'd' }); b.createObjectStore('audio', { keyPath: 'id' }); };
    r.onsuccess = () => ok(base = r.result); r.onerror = () => ok(null);
  } catch { ok(null); }
});
const tx = (st, mode, f) => new Promise((ok, non) => {
  if (!base) return non(new Error('stockage'));
  const t = base.transaction(st, mode), r = f(t.objectStore(st));
  t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => non(t.error);
});
const lire = (st, k) => tx(st, 'readonly', s => s.get(k)).catch(() => undefined);
const tous = st => tx(st, 'readonly', s => s.getAll()).catch(() => []);
const ecrire = (st, v, k) => tx(st, 'readwrite', s => k === undefined ? s.put(v) : s.put(v, k));
const oter = (st, k) => tx(st, 'readwrite', s => s.delete(k));

/* ---------- État ---------- */
let plan = [], ev = {}, livre = null, jours = {}, sons = [], cur = 0, auj = 0, avant = false;
const R = { taille: 19, mode: 'auto', voix: '', vitesse: 1, heure: '06:30' };
const jr = d => jours[d] || (jours[d] = { d });
let bulleT;
function bulle(t, action, f) {
  const b = $('bulle'); b.textContent = t; b.hidden = false;
  if (action) { const x = document.createElement('button'); x.textContent = action; x.onclick = () => { b.hidden = true; f(); }; b.append(x); }
  clearTimeout(bulleT); bulleT = setTimeout(() => b.hidden = true, action ? 7000 : 3800);
}
const garderR = () => ecrire('kv', { ...R }, 'reglages').catch(() => {});

/* Copie privée des notes écrites et de la progression sur le compte Claude, quand l'application y est ouverte. */
let nuage = null; const attente = new Map();
let envoi = Promise.resolve();
function garder(d) {
  const j = jr(d); j.maj = Date.now();
  if (nuage) { clearTimeout(attente.get(d)); attente.set(d, setTimeout(() => pousser(d), 900)); }
  return ecrire('jours', { ...j });
}
function pousser(d) { envoi = envoi.then(() => nuage.doc(d).set(JSON.parse(JSON.stringify(jours[d])))).catch(() => {}); }
async function relier() {
  const [db, user] = await Promise.all([cap('db'), cap('user')]);
  if (!db || !user) return;
  try {
    const id = await user.id(); if (!id) return;
    const col = db.collection('data/users/' + id), s = await col.get(), la = {};
    let neuf = false;
    s.docs.forEach(x => {
      const v = JSON.parse(JSON.stringify(x.data())); if (!v || !/^\d\d-\d\d$/.test(v.d)) return;
      la[v.d] = v.maj || 0;
      if ((v.maj || 0) > (jours[v.d]?.maj || 0)) { jours[v.d] = v; ecrire('jours', v).catch(() => {}); neuf = true; }
    });
    nuage = col;
    for (const d in jours) if (jours[d].maj && !(la[d] >= jours[d].maj)) pousser(d);
    $('ousauve').textContent = 'Vos notes écrites et votre progression sont aussi gardées en privé sur votre compte Claude. Les notes audio et le livre restent sur cet appareil : faites une sauvegarde de temps en temps.';
    if (neuf && !libre && document.activeElement !== $('note')) { affiche(); if (vue !== 'jour') ({ livres: vueLivres, accueil: vueAccueil, plan: vuePlan, notes: vueNotes, options() {} })[vue](); }
  } catch { /* l'appareil suffit */ }
}

/* ---------- Références ---------- */
const nomRef = r => {
  if (r[0] === 'JC') return `Jésus-Christ, p. ${r[1]}${r[2] > r[1] ? '–' + r[2] : ''}`;
  const [b, c, v, c2, v2] = r;
  return `${b} ${c}.${v}` + (c2 > c ? `–${c2}.${v2}` : v2 > v ? (v2 === v + 1 ? ', ' : '–') + v2 : '');
};
const ditRef = r => {
  if (r[0] === 'JC') return `Jésus-Christ, ${r[2] > r[1] ? `pages ${r[1]} à ${r[2]}` : `page ${r[1]}`}.`;
  const [b, c, v, c2, v2] = r;
  return `${b}, chapitre ${c}, ` + (c2 > c ? `verset ${v}, à chapitre ${c2}, verset ${v2}.` : v2 > v ? `versets ${v} à ${v2}.` : `verset ${v}.`);
};
const refs = j => j.r.map(nomRef).join(' ; ');
const dt = d => new Date(2027, +d.slice(0, 2) - 1, +d.slice(3));
const nomJour = d => { const t = dt(d); return `${JOURS[t.getDay()]} ${t.getDate() === 1 ? '1er' : t.getDate()} ${MOIS[t.getMonth()]}`; };
const court = d => `${+d.slice(3)} ${MOIS[+d.slice(0, 2) - 1].slice(0, 4).replace(/(janv|févr|sept|octo|nove|déce)/, m => ({ octo: 'oct.', nove: 'nov.', 'déce': 'déc.' }[m] || m + '.'))}`;
function versets(r) {
  let [b, c, v, c2, v2] = r; const o = [];
  while (c < c2 || (c === c2 && v <= v2)) { o.push({ c, v, x: ev[b][c - 1][v - 1] }); if (++v > ev[b][c - 1].length) { c++; v = 1; } }
  return o;
}
function calcAuj() {
  const n = new Date(); avant = n < new Date(2027, 0, 1);
  let m = n.getMonth() + 1, d = n.getDate(); if (m === 2 && d === 29) d = 28;
  auj = avant ? 0 : Math.max(0, plan.findIndex(j => j.d === String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0')));
}

/* ---------- Page du jour ---------- */
let segs = [], items = [];
const phrases = t => {
  const o = [];
  for (const p of t.match(/[.!?…]*[^.!?…]+(?:[.!?…]+(?:\u00a0»)*|$)\s*/g) || [t]) {
    let q = p; const d = o[o.length - 1];
    if (d && (d.length < 25 || p.trim().length < 12 || /^[a-zà-ÿ]/.test(p)) && d.length + p.length < 240) { o[o.length - 1] += p; continue; }
    while (q.length > 260) { let k = Math.max(q.lastIndexOf('; ', 240), q.lastIndexOf(', ', 240)); if (k < 60) k = q.lastIndexOf(' ', 240); if (k < 1) break; o.push(q.slice(0, k + 2)); q = q.slice(k + 2); }
    if (q) o.push(q);
  }
  return o;
};
const seg = (t, r) => phrases(t).map(p => `<span data-k="${segs.push({ x: p, r }) - 1}">${ech(p)}</span>`).join('');
function corps(R_) {
  segs = []; items = []; let h = '';
  const item = (id, x, f) => { items.push({ id, x, k: segs.length }); const i = items.length - 1, c = f(); return `<span class="v" data-i="${i}" tabindex="0" role="button">${c}</span>`; };
  for (const r of R_) {
    if (r[0] === 'JC' && !livre) { h += `<section><h2>${ech(nomRef(r))}</h2>${obtenir(r)}</section>`; continue; }
    const nom = nomRef(r); segs.push({ x: ditRef(r), r: nom });
    h += `<section><h2>${ech(nom)}</h2>`;
    if (r[0] === 'JC') Livre.extrait(livre, r[1], r[2]).forEach((q, n) => {
      if (q.t === 'h') h += `<h3>${seg(q.x, nom)}</h3>`;
      else if (q.t === 'b') h += `<p class="base">${seg(q.x, nom)}</p>`;
      else h += `<p>${item(`JC ${q.p} · ${n}`, q.x, () => seg(q.x, nom))}</p>`;
    });
    else {
      h += '<p>'; let c0 = r[1];
      versets(r).forEach((v, n) => {
        if (v.c !== c0) { c0 = v.c; h += `</p><h3>${r[0]} ${v.c}</h3><p>`; }
        else if (n && n % 5 === 0) h += '</p><p>';
        h += item(`${r[0]} ${v.c}.${v.v}`, v.x, () => `<sup>${v.v}</sup>${seg(v.x, nom)}`) + ' ';
      });
      h += '</p>';
    }
    h += '</section>';
  }
  return h;
}
function rendTexte(j) {
  $('texte2').innerHTML = '';
  $('texte').innerHTML = corps(j.r) + (items.length && !Object.values(jours).some(x => x.m?.length) ? '<p class="astuce">Touchez un verset, ou sélectionnez quelques mots, pour les surligner en couleur.</p>' : '') + `<div class="finl"><button class="b" data-fini>${ic('ok')}<span></span></button>${cur < 364 ? `<button class="b2" data-suite>${ech(maj(nomJour(plan[cur + 1].d)))}${ic('av')}</button>` : ''}</div>`;
}

/* ---------- Livres : lecture libre ---------- */
let libre = null, chapitres = [];
const LIVRES = ['Matthieu', 'Marc', 'Luc', 'Jean'];
const suiteLibre = () => [...LIVRES.flatMap(b => ev[b].map((c, i) => ({ b, c: i + 1, r: [b, i + 1, 1, i + 1, c.length], nom: `${b} ${i + 1}` }))), ...chapitres.map((c, i) => ({ b: 'JC', c: c.n, r: ['JC', c.p, (chapitres[i + 1]?.p || 839) - 1], nom: `Chapitre ${c.n}` }))];
function vueLivres() {
  $('biblio').hidden = !!libre; $('libre').hidden = !libre; if (libre) return;
  $('rayons').innerHTML = LIVRES.map(b => `<section><h2>Évangile selon ${b}</h2><div class="chap">${ev[b].map((_, i) => `<button data-lib="${b} ${i + 1}" aria-label="${b}, chapitre ${i + 1}">${i + 1}</button>`).join('')}</div></section>`).join('') +
    `<section><h2>Jésus-Christ</h2><p class="pt" style="margin:0">Ellen G. White, 87 chapitres</p>${livre ? '' : obtenir()}<div class="sommaire">${chapitres.map(c => `<button data-lib="JC ${c.n}"><b>${c.n}</b><span>${ech(c.t)}</span><span>p. ${c.p}</span></button>`).join('')}</div></section>`;
}
function ouvreLibre(k) {
  const S = suiteLibre(), n = S.findIndex(x => x.b + ' ' + x.c === k); if (n < 0) return;
  sauveNote(); arrete(); choisir(null); libre = k; if (vue !== 'livres') montre('livres'); vueLivres(); $('texte').innerHTML = '';
  const s = S[n], av = S[n - 1], ap = S[n + 1], bt = (x, i) => x && x.b === s.b ? `<button class="b2" data-lib="${x.b} ${x.c}">${i < 0 ? ic('ar') : ''}${ech(x.nom)}${i > 0 ? ic('av') : ''}</button>` : '';
  $('texte2').innerHTML = corps([s.r]) + `<div class="finl">${bt(av, -1)}${bt(ap, 1)}</div>`; peintTout();
  if (s.b !== 'JC') $('texte2').querySelector('h2').textContent = s.nom;
  $('ecouter2').hidden = !segs.length; scrollTo(0, 0);
}
const jourDe = id => { const m = id.match(/^(JC|\S+) (\d+)(?:\.(\d+))?/), p = +m[2], v = +m[3]; const n = plan.findIndex(j => j.r.some(r => r[0] === m[1] && (m[1] === 'JC' ? p >= r[1] && p <= r[2] : (p > r[1] || (p === r[1] && v >= r[2])) && (p < r[3] || (p === r[3] && v <= r[4]))))); return n < 0 ? cur : n; };
$('retourlivres').onclick = () => { arrete(); choisir(null); libre = null; segs = []; $('texte2').innerHTML = ''; vueLivres(); scrollTo(0, 0); };
document.addEventListener('click', e => { const b = e.target.closest('[data-lib]'); if (b) ouvreLibre(b.dataset.lib); });

/* Obtenir le livre : l'exemplaire officiel et gratuit, copié directement sur l'appareil de la personne. */
const PDF_LIVRE = 'https://media4.egwwritings.org/pdf/fr_JC(DA).pdf', EN_LIGNE = 'https://m.egwwritings.org/fr/book/187.3';
let manuel = false;
function obtenir(r) {
  const c = r && chapitres.filter(c => c.p <= r[2]).slice(-1)[0];
  return `<div class="obtenir">${c ? `<h3>Chapitre ${c.n} : ${ech(c.t)}</h3>` : ''}${manuel
    ? `<p>L’ajout automatique n’est pas possible ici. Deux gestes suffisent :</p><ol><li>Téléchargez le livre gratuit, sur le site officiel de l’Ellen G. White Estate.<br><a class="b" style="margin-top:8px" href="${PDF_LIVRE}" target="_blank" rel="noopener">${ic('inst')}Télécharger le livre</a></li><li>Revenez ici et choisissez le fichier téléchargé.<br><button class="b" style="margin-top:8px" data-livre>Choisir le fichier</button></li></ol>`
    : `<p>Ajoutez une fois le livre gratuit de l’Ellen G. White Estate. Ses pages s’afficheront et s’écouteront ensuite ici chaque jour, même sans connexion.</p><button class="b" data-auto>${ic('inst')}Ajouter le livre</button>`}
    <p class="etat pt" role="status"></p><div class="rang"><a class="b2" href="${EN_LIGNE}" target="_blank" rel="noopener">Lire en ligne sur le site officiel</a>${manuel ? '' : '<button class="b2" data-livre>J’ai déjà le PDF</button>'}</div></div>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-livre]')) $('fichierlivre').click(); else if (e.target.closest('[data-auto]')) autoLivre(); });
const disEtat = t => document.querySelectorAll('.obtenir .etat').forEach(x => x.textContent = t);
let enCours = false;
async function autoLivre() {
  if (enCours) return; enCours = true; disEtat('Connexion au site officiel…');
  try {
    if (self.claude?.use) throw 0;
    const r = await fetch(PDF_LIVRE); if (!r.ok) throw 0;
    const L = r.body.getReader(), P = []; let n = 0;
    for (;;) { const { done, value } = await L.read(); if (done) break; P.push(value); n += value.length; disEtat(`Téléchargement : ${(n / 1e6).toFixed(1).replace('.', ',')} Mo`); }
    enCours = false; await importeLivre(new Blob(P));
  } catch { enCours = false; manuel = true; rafraichit(); }
}
function rafraichit() { etatLivre(); if (libre) { ouvreLibre(libre); return; } if (vue === 'livres') vueLivres(); else if (vue === 'jour') affiche(); }

function boutonsLu(j) {
  const lu = !!jr(j.d).lu;
  $('lu').setAttribute('aria-pressed', lu); $('lu').querySelector('span').textContent = lu ? 'Lu' : 'Marquer comme lu';
  const f = $('texte').querySelector('[data-fini]'); if (f) { f.className = lu ? 'b2' : 'b'; f.querySelector('span').textContent = lu ? 'Lecture terminée' : 'J’ai terminé cette lecture'; }
}
function semaine() {
  const t = dt(plan[cur].d).getDay(), deb = cur - t; let h = '';
  for (let k = 0; k < 7; k++) {
    const j = plan[deb + k];
    h += j ? `<button data-n="${deb + k}" class="${jr(j.d).lu ? 'lu' : ''}"${deb + k === cur ? ' aria-current="date"' : ''} aria-label="${ech(nomJour(j.d))}${jr(j.d).lu ? ', lu' : ''}">${maj(JOURS[k].slice(0, 3))}<b>${+j.d.slice(3)}</b></button>` : '<span class="vide"></span>';
  }
  $('semaine').innerHTML = h;
}
function avis(j) {
  const a = $('avis'), ret = avant ? [] : plan.slice(0, auj).filter(x => !jr(x.d).lu); let h = '';
  if (j.old) h = `<span>Lecture corrigée : le plan imprimé indique ${ech(j.old.replace('-', '–'))}.</span>`;
  else if (avant && cur === 0) h = `<span>Le plan commence le vendredi 1er janvier 2027. Vous pouvez déjà le parcourir.</span>`;
  else if (cur === auj && ret.length) h = `<span>${ret.length} lecture${ret.length > 1 ? 's' : ''} à rattraper</span><button class="b2" data-n="${plan.indexOf(ret[0])}">Reprendre au ${ech(court(ret[0].d))}</button>`;
  else if (cur !== auj && !avant) h = `<span>Vous consultez un autre jour.</span><button class="b2" data-n="${auj}">Revenir à aujourd’hui</button>`;
  a.innerHTML = h; a.hidden = !h;
}
function affiche() {
  const j = plan[cur]; choix = []; parSelection = false; $('outils').hidden = true;
  paysage($('scene'), j);
  $('date').textContent = `${maj(nomJour(j.d))} · jour ${cur + 1} sur 365`;
  $('refs').innerHTML = j.r.map((r, i) => `<span>${ech(nomRef(r))}${i < j.r.length - 1 ? ' ;' : ''}</span>`).join(' ');
  $('veille').disabled = !cur; $('demain').disabled = cur === 364;
  rendTexte(j); peintTout();
  const mots = segs.reduce((n, s) => n + s.x.split(/\s+/).length, 0);
  $('section').textContent = j.s + (mots > 25 ? ` · environ ${Math.max(1, Math.round(mots / 150))} min à voix haute` : '');
  $('ecouter').hidden = !segs.length;
  boutonsLu(j); semaine(); avis(j);
  $('note').value = jr(j.d).note || ''; $('etatnote').textContent = '';
  pistes(j); rendSons();
}
function pistes(j) {
  const L = [['Ce que je découvre de Jésus', 'La parole qui me touche', 'Ce que je veux vivre aujourd’hui'], ['Un geste ou un mot de Jésus à retenir', 'Une question que je me pose', 'Ma prière'], ['Ce que ce passage dit de Dieu', 'Une promesse pour moi', 'Avec qui en parler']][cur % 3];
  $('pistes').innerHTML = L.map(x => `<button>${ech(x)}</button>`).join('');
}
function va(n, garde) {
  if (n < 0 || n > 364) return;
  sauveNote(); if (!garde) arrete();
  try { sessionStorage.setItem('lecture', '1'); } catch {}
  libre = null; cur = n; montre('jour'); affiche(); scrollTo(0, 0);
  history.replaceState(null, '', n === auj ? '#jour' : '#j-' + plan[n].d);
}
function marqueLu(v) { const j = jr(plan[cur].d); if (v) j.lu = j.lu || Date.now(); else delete j.lu; garder(j.d).catch(plein); boutonsLu(plan[cur]); semaine(); avis(plan[cur]); }
const plein = () => bulle('L’enregistrement a échoué : ce navigateur bloque le stockage ou manque de place.');
const bascule = () => { const v = !jr(plan[cur].d).lu; marqueLu(v); if (v) { const s = serie(); bulle(s > 1 ? `Lecture terminée. ${s} jours de suite.` : 'Lecture terminée.'); } };

/* Notes écrites */
let noteT, noteD = null;
function sauveNote() {
  clearTimeout(noteT); if (noteD === null) return;
  const j = jr(noteD), v = $('note').value; noteD = null;
  if ((j.note || '') === v) return;
  if (v.trim()) j.note = v; else delete j.note;
  garder(j.d).then(() => $('etatnote').textContent = 'Note enregistrée', plein);
}
$('note').oninput = () => { noteD = plan[cur].d; $('etatnote').textContent = ''; clearTimeout(noteT); noteT = setTimeout(sauveNote, 500); };
$('note').onblur = sauveNote; addEventListener('pagehide', sauveNote);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return sauveNote();
  const a = auj; calcAuj(); if (a !== auj && cur === a && vue === 'jour' && !joue && !rec) va(auj); veille();
});
function ajouteNote(t) { const n = $('note'); n.value = (n.value.trim() ? n.value.trimEnd() + '\n\n' : '') + t; noteD = plan[cur].d; sauveNote(); n.focus(); n.setSelectionRange(n.value.length, n.value.length); n.scrollIntoView({ block: 'center' }); }
$('pistes').onclick = e => { const b = e.target.closest('button'); if (b) ajouteNote(b.textContent + '\u00a0: '); };

/* ---------- Choix d'un passage et surlignage ----------
   On touche un verset ou un paragraphe entier, ou on sélectionne les mots voulus.
   Un surlignage : { id, x: texte, c: couleur, a: position dans le verset, av: mots qui précèdent }. */
const COUL = { j: 'jaune', v: 'vert', b: 'bleu', r: 'rose' };
const zone = () => $(libre ? 'texte2' : 'texte');
const elItem = i => zone().querySelector(`.v[data-i="${i}"]`);
const jourItem = i => plan[libre ? jourDe(items[i].id) : cur].d;
const nomItem = id => id.replace(/^JC (\d+) · \d+$/, 'Jésus-Christ, p. $1');
let choix = [], outilT;

function place(m, it) {
  if (m.id === it.id && m.a !== undefined && it.x.substr(m.a, m.x.length) === m.x) return m.a;
  if (m.id !== it.id && !(it.id.startsWith('JC') && m.id.startsWith('JC') && Math.abs(parseInt(m.id.slice(3)) - parseInt(it.id.slice(3))) < 2)) return -1;
  if (m.av) { const k = it.x.indexOf(m.av + m.x); if (k >= 0) return k + m.av.length; if (m.id !== it.id) return -1; }
  return m.id === it.id || m.x.length > 20 ? it.x.indexOf(m.x) : -1;
}
/* Surlignages présents dans un verset, tous jours confondus (deux jours peuvent partager une page). */
function marquesDe(i) {
  const o = [], it = items[i], g = it.id.split('.')[0].split(' · ')[0];
  for (const d in jours) for (const m of jours[d].m || []) {
    if (it.id[0] === 'J' && it.id[1] === 'C' ? !m.id.startsWith('JC') : m.id.split('.')[0] !== g) continue;
    const a = place(m, it); if (a >= 0) o.push({ d, m, a, b: a + m.x.length, c: COUL[m.c] ? m.c : 'j' });
  }
  return o.sort((x, y) => x.a - y.a);
}
function peint(i) {
  const el = elItem(i); if (!el) return; const L = marquesDe(i); let off = 0;
  if (!L.length && !el.querySelector('mark')) return;
  el.querySelectorAll('[data-k]').forEach(s => {
    const t = s.textContent, f = off + t.length; let h = '', p = off;
    for (const m of L) { const a = Math.max(m.a, p), b = Math.min(m.b, f); if (b <= a) continue; h += ech(t.slice(p - off, a - off)) + `<mark class="c-${m.c}" data-a="${m.a}" data-b="${m.b}">${ech(t.slice(a - off, b - off))}</mark>`; p = b; }
    s.innerHTML = h + ech(t.slice(p - off)); off = f;
  });
}
const peintTout = () => { if (Object.values(jours).some(j => j.m?.length)) items.forEach((_, i) => peint(i)); };

function montreOutils() {
  const O = $('outils'); O.hidden = !choix.length; if (O.hidden) return;
  const la = choix.flatMap(z => marquesDe(z.i).filter(m => m.a < z.b && m.b > z.a)), c = la.length && la.every(m => m.c === la[0].c) ? la[0].c : '';
  O.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
  O.querySelector('[data-o=efface]').hidden = !la.length;
  O.style.marginBottom = $('lecteur').hidden ? '' : '66px';
}
function choisir(el, mk) {
  document.querySelectorAll('.v.sel').forEach(x => x.classList.remove('sel'));
  const i = el ? +el.dataset.i : -1, z = el && (mk ? { i, a: +mk.dataset.a, b: +mk.dataset.b } : { i, a: 0, b: items[i].x.length });
  const meme = z && choix.length === 1 && choix[0].i === z.i && choix[0].a === z.a && choix[0].b === z.b;
  choix = z && !meme ? [z] : [];
  if (choix.length && !mk) el.classList.add('sel');
  montreOutils();
}
/* Mots sélectionnés à la souris ou au doigt, sur un ou plusieurs versets. */
function lisSelection() {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null;
  const r = s.getRangeAt(0), Z = zone(); if (!Z.contains(r.startContainer) && !Z.contains(r.endContainer)) return null;
  const o = [], mot = /[\p{L}\p{N}]/u;
  Z.querySelectorAll('.v').forEach(el => {
    if (!r.intersectsNode(el)) return; const i = +el.dataset.i, x = items[i].x; let off = 0, a = -1, b = -1;
    el.querySelectorAll('[data-k]').forEach(k => {
      const n = k.textContent.length;
      if (r.intersectsNode(k)) {
        const p = (c, q) => { const t = document.createRange(); t.selectNodeContents(k); t.setEnd(c, q); return t.toString().length; };
        const u = k.contains(r.startContainer) ? p(r.startContainer, r.startOffset) : 0, v = k.contains(r.endContainer) ? p(r.endContainer, r.endOffset) : n;
        if (v > u) { if (a < 0) a = off + u; b = off + v; }
      }
      off += n;
    });
    if (a < 0) return;
    while (a < b && /\s/.test(x[a])) a++; while (b > a && /\s/.test(x[b - 1])) b--;
    if (b <= a) return;
    while (a > 0 && mot.test(x[a]) && mot.test(x[a - 1])) a--; while (b < x.length && mot.test(x[b - 1]) && mot.test(x[b])) b++;
    o.push({ i, a, b });
  });
  return o.length ? o : null;
}
let parSelection = false, surOutils = false;
document.addEventListener('selectionchange', () => {
  clearTimeout(outilT);
  if (vue !== 'jour' && vue !== 'livres') return;
  const z = lisSelection();
  if (z) { document.querySelectorAll('.v.sel').forEach(x => x.classList.remove('sel')); choix = z; parSelection = true; montreOutils(); }
  else if (parSelection) outilT = setTimeout(() => { if (surOutils || lisSelection()) return; parSelection = false; choix = []; montreOutils(); }, 250);
});
$('outils').onpointerdown = e => { surOutils = true; e.preventDefault(); };
addEventListener('pointerup', () => setTimeout(() => surOutils = false, 400));
addEventListener('pointercancel', () => surOutils = false);

function surligne(Z, c) {
  const avantM = {}, touche = new Set(), note = d => { if (!(d in avantM)) avantM[d] = JSON.stringify(jr(d).m || []); touche.add(d); };
  for (const z of Z) {
    const it = items[z.i]; let { a, b } = z;
    const pose = (d, a, b, c) => { while (a < b && /\s/.test(it.x[a])) a++; while (b > a && /\s/.test(it.x[b - 1])) b--; if (b > a) { const j = jr(d); (j.m = j.m || []).push({ id: it.id, x: it.x.slice(a, b), c, a, av: it.x.slice(Math.max(0, a - 24), a) }); } };
    for (const m of marquesDe(z.i)) {
      if (m.b <= z.a || m.a >= z.b) continue;
      note(m.d); jr(m.d).m = jr(m.d).m.filter(x => x !== m.m);
      if (m.c === c) { a = Math.min(a, m.a); b = Math.max(b, m.b); }
      else { pose(m.d, m.a, z.a, m.c); pose(m.d, z.b, m.b, m.c); }
    }
    if (c) { const d = jourItem(z.i); note(d); pose(d, a, b, c); }
  }
  const fini = () => { for (const d of touche) { const j = jr(d); if (j.m && !j.m.length) delete j.m; garder(d).catch(plein); } Z.forEach(z => peint(z.i)); };
  fini();
  if (!c) bulle('Surlignage effacé.', 'Annuler', () => { for (const d in avantM) jr(d).m = JSON.parse(avantM[d]); touche.forEach(d => { if (!jr(d).m.length) delete jr(d).m; garder(d).catch(plein); }); items.forEach((_, i) => peint(i)); });
}

$('texte').onclick = $('texte2').onclick = e => {
  if (e.target.closest('.obtenir')) return;
  if (e.target.closest('[data-fini]')) return bascule();
  if (e.target.closest('[data-suite]')) return va(cur + 1);
  if (String(getSelection()) || parSelection) return;
  choisir(e.target.closest('.v'), e.target.closest('mark'));
};
$('texte').onkeydown = $('texte2').onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('v')) { e.preventDefault(); choisir(e.target); } };
$('outils').onclick = async e => {
  const b = e.target.closest('button'), Z = choix; if (!b || !Z.length) return;
  const o = b.dataset.o, it = items[Z[0].i], dS = jourItem(Z[0].i), fin = items[Z[Z.length - 1].i];
  const cite = Z.map(z => items[z.i].x.slice(z.a, z.b)).join(' '), entier = Z.length === 1 && Z[0].a === 0 && Z[0].b === it.x.length;
  const nom = nomItem(it.id) + (fin === it || it.id.startsWith('JC') ? '' : '–' + fin.id.split('.')[1]);
  parSelection = false; surOutils = false; try { getSelection().removeAllRanges(); } catch {} choisir(null);
  if (b.dataset.c) surligne(Z, b.dataset.c);
  if (o === 'efface') surligne(Z, '');
  if (o === 'ici') { let k = it.k, f = 0; while (k + 1 < segs.length && segs[k + 1].r === segs[k].r && f + segs[k].x.length <= Z[0].a) f += segs[k++].x.length; lance(k); }
  if (o === 'note') { if (libre) va(plan.findIndex(j => j.d === dS)); ajouteNote(entier ? `${nom}\u00a0: ` : `« ${cite} » (${nom})\n`); }
  if (o === 'copie') { try { await navigator.clipboard.writeText(`« ${cite.replace(/«\u00a0/g, '“').replace(/\u00a0»/g, '”')} »\n${nom}`); bulle('Passage copié.'); } catch { bulle('La copie est refusée ici.'); } }
};

/* ---------- Lecture à voix haute ---------- */
const synth = self.speechSynthesis; let voixT = [], tts = null, joue = false, pos = -1, jeton = 0, dodo = 0, dodoT, ver = null, parole = null;
function chargeVoix() {
  voixT = synth ? synth.getVoices().filter(v => /^fr/i.test(v.lang)) : [];
  const note = v => (/premium|natural|neural|online/i.test(v.name) ? 4 : 0) + (/enhanced|améliorée|google/i.test(v.name) ? 3 : 0) + (/^fr[-_]fr/i.test(v.lang) ? 1 : 0) + (v.default ? 1 : 0);
  voixT.sort((a, b) => note(b) - note(a));
  $('voix').innerHTML = (voixT.length ? voixT.map(v => `<option value="${ech(v.voiceURI)}">${ech(v.name)} (${ech(v.lang)})</option>`).join('') : '<option value="">Voix par défaut</option>') + (tts ? '<option value="claude">Voix de Claude</option>' : '');
  if (R.voix) $('voix').value = R.voix; if (!$('voix').value) $('voix').selectedIndex = 0;
}
const claudeVoix = () => tts && (R.voix === 'claude' || !synth || !voixT.length);
function dire(t) {
  t = t.replace(/[«»]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return Promise.resolve();
  if (claudeVoix()) return tts.speak(t, { rate: Math.min(1.5, Math.max(.7, R.vitesse)), language: 'fr' });
  if (!synth) return Promise.reject(new Error('absente'));
  return new Promise((ok, non) => {
    const u = parole = new SpeechSynthesisUtterance(t); let parti = false;
    const v = voixT.find(v => v.voiceURI === R.voix) || voixT[0]; if (v) u.voice = v; u.lang = v ? v.lang : 'fr-FR'; u.rate = R.vitesse;
    const g = setTimeout(() => { if (!parti && !synth.speaking) non(new Error('muette')); }, 5000);
    u.onstart = () => parti = true; u.onend = () => { clearTimeout(g); ok(); };
    u.onerror = e => { clearTimeout(g); /interrupted|canceled/.test(e.error) ? ok() : non(new Error(e.error)); };
    synth.speak(u);
  });
}
const tais = () => { try { synth?.cancel(); } catch {} try { tts?.stop(); } catch {} };
const veille = async () => { try { if (joue && !document.hidden) ver = ver || await navigator.wakeLock?.request('screen'), ver?.addEventListener('release', () => ver = null); else if (!joue) { ver?.release(); ver = null; } } catch {} };
function eclaire(i) {
  document.querySelector('.dit')?.classList.remove('dit');
  const el = document.querySelector(`[data-k="${i}"]`);
  if (el) { el.classList.add('dit'); const b = el.getBoundingClientRect(); if (b.top < 70 || b.bottom > innerHeight - 200) scrollTo({ top: scrollY + b.top - innerHeight * .3, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  $('quoi').textContent = segs[i]?.r || ''; $('lecteur').querySelector('i').style.width = (i + 1) / segs.length * 100 + '%';
}
function boutonJeu() {
  $('lecteur').hidden = pos < 0; $('pjeu').innerHTML = ic(joue ? 'pause' : 'play'); $('pjeu').setAttribute('aria-label', joue ? 'Pause' : 'Reprendre');
  $('ecouter').innerHTML = $('ecouter2').innerHTML = ic(joue ? 'pause' : 'play') + `<span>${joue ? 'Pause' : pos >= 0 ? 'Reprendre' : 'Écouter'}</span>`; veille();
}
async function lance(i) {
  if (!segs.length) return; if (rec) return bulle('Terminez d’abord l’enregistrement.');
  document.querySelectorAll('audio').forEach(a => a.pause());
  const moi = ++jeton; tais(); joue = true; pos = Math.max(0, i); boutonJeu();
  await new Promise(r => setTimeout(r, 70));
  for (; pos < segs.length; pos++) {
    if (moi !== jeton) return;
    eclaire(pos);
    try { await dire(segs[pos].x); } catch (e) {
      if (moi !== jeton) return;
      joue = false; boutonJeu(); return bulle(/muette|absente|not-allowed|synthesis|voice|language/.test(e.message || '') ? 'Aucune voix ne répond. Vérifiez la synthèse vocale française de l’appareil, puis réessayez.' : 'La lecture s’est interrompue. Touchez Reprendre.');
    }
  }
  if (moi !== jeton) return;
  if (libre) return arrete();
  const deja = jr(plan[cur].d).lu; arrete(); if (!deja) marqueLu(true); bulle('Lecture terminée. Le jour est marqué comme lu.');
}
function pause() { jeton++; joue = false; tais(); boutonJeu(); }
function arrete() { jeton++; joue = false; pos = -1; tais(); document.querySelector('.dit')?.classList.remove('dit'); finDodo(); boutonJeu(); }
const bascLecture = () => joue ? pause() : lance(pos < 0 ? 0 : pos);
$('ecouter').onclick = $('ecouter2').onclick = $('pjeu').onclick = bascLecture; $('pfin').onclick = arrete;
$('pav').onclick = () => lance(pos - 1); $('pap').onclick = () => pos + 1 < segs.length && lance(pos + 1);
function vitesse(v) { R.vitesse = v; $('vitesse').value = v; const t = String(v).replace('.', ','); $('vaff').textContent = t + '×'; $('pvit').textContent = t + '×'; garderR(); }
$('pvit').onclick = () => { const L = [.8, 1, 1.15, 1.3, 1.5]; vitesse(L.find(x => x > R.vitesse + .01) || L[0]); if (joue) lance(pos); };
function finDodo() { clearTimeout(dodoT); dodo = 0; $('psom').innerHTML = ic('lune'); }
$('psom').onclick = () => { const n = { 0: 10, 10: 20, 20: 30, 30: 0 }[dodo]; finDodo(); if (n) { dodo = n; $('psom').textContent = n + ' min'; dodoT = setTimeout(() => { pause(); finDodo(); }, n * 6e4); bulle(`La lecture s’arrêtera dans ${n} minutes.`); } else bulle('Minuterie désactivée.'); };

/* ---------- Notes audio ---------- */
let rec = null, urls = [];
const duree = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
async function ajouteSon(blob, s, nom, d) {
  const a = { id: 's' + Date.now() + Math.random().toString(36).slice(2, 6), d, blob, s, nom: nom || '', t: Date.now() };
  try { await ecrire('audio', a); sons.push(a); rendSons(); $('etataudio').textContent = 'Note audio enregistrée sur cet appareil.'; } catch { plein(); }
}
function blocSon(a) {
  const u = URL.createObjectURL(a.blob); urls.push(u); const t = new Date(a.t);
  return `<div class="son"><audio controls preload="metadata" src="${u}"></audio><button data-sup="${a.id}" aria-label="Supprimer cette note audio">${ic('x')}</button><span class="pt">${a.nom ? ech(a.nom) + ' · ' : ''}${a.s ? duree(a.s) + ' · ' : ''}${t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></div>`;
}
function rendSons() { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; $('sons').innerHTML = sons.filter(a => a.d === plan[cur].d).map(blocSon).join(''); }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-sup]'); if (!b) return;
  const a = sons.find(x => x.id === b.dataset.sup); sons = sons.filter(x => x !== a);
  const re = () => vue === 'notes' ? vueNotes() : rendSons(); re();
  await oter('audio', a.id).catch(() => {}); bulle('Note audio supprimée.', 'Annuler', async () => { await ecrire('audio', a).catch(plein); sons.push(a); sons.sort((x, y) => x.t - y.t); re(); });
});
$('enreg').onclick = async () => {
  if (rec) return; if (joue) pause();
  if (!navigator.mediaDevices?.getUserMedia || !self.MediaRecorder) return micAbsent();
  let flux; try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return micAbsent(); }
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
  const m = new MediaRecorder(flux, type ? { mimeType: type } : {}), bouts = [], deb = Date.now(), d = plan[cur].d;
  let ctx, an; try { ctx = new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(flux).connect(an); } catch {}
  const buf = new Uint8Array(512);
  const tic = setInterval(() => { $('chrono').textContent = duree((Date.now() - deb) / 1000); if (an) { an.getByteTimeDomainData(buf); let x = 0; for (const b of buf) x = Math.max(x, Math.abs(b - 128)); $('prise').style.setProperty('--n', Math.min(100, 3 + x * 1.4) + '%'); } }, 120);
  m.ondataavailable = e => e.data.size && bouts.push(e.data);
  m.onstop = () => { clearInterval(tic); flux.getTracks().forEach(t => t.stop()); ctx?.close(); rec = null; $('prise').hidden = true; $('enreg').hidden = $('importer').hidden = false; if (bouts.length) ajouteSon(new Blob(bouts, { type: m.mimeType || type }), (Date.now() - deb) / 1000, '', d); };
  rec = m; m.start(1000); $('chrono').textContent = '0:00'; $('etataudio').textContent = ''; $('prise').hidden = false; $('enreg').hidden = $('importer').hidden = true; $('arret').focus();
};
$('arret').innerHTML += 'Terminer'; $('arret').onclick = () => rec?.stop();
function micAbsent() { $('etataudio').textContent = 'Le micro n’est pas accessible ici. Autorisez-le dans le navigateur, ou enregistrez avec l’application Dictaphone de votre appareil puis touchez « Importer un audio ».'; }
$('importer').onclick = () => $('fichieraudio').click();
$('fichieraudio').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) ajouteSon(f, 0, f.name, plan[cur].d); };

/* ---------- Plan, recherche ---------- */
let aff = 'cal';
function serie() { let n = avant ? plan.length - 1 : auj, s = 0; if (avant) { while (plan[s] && jr(plan[s].d).lu) s++; return s; } if (!jr(plan[n].d).lu) n--; while (n >= 0 && jr(plan[n].d).lu) { s++; n--; } return s; }
function vuePlan() {
  const lus = plan.filter(j => jr(j.d).lu).length, ret = avant ? 0 : plan.slice(0, auj).filter(j => !jr(j.d).lu).length;
  $('bilan').innerHTML = [[lus, (lus > 1 ? 'jours lus' : 'jour lu') + ' sur 365'], [serie(), serie() > 1 ? 'jours de suite' : 'jour de suite'], avant ? [Math.ceil((new Date(2027, 0, 1) - new Date()) / 864e5), 'avant le 1er janvier (en jours)'] : [ret, 'à rattraper']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  const son = new Set(sons.map(a => a.d)), note = j => jr(j.d).note || son.has(j.d); let h = '';
  if (aff === 'cal') for (let m = 0; m < 12; m++) {
    h += `<section id="m${m}"><h2>${maj(MOIS[m])}</h2><div class="grille">${['D', 'L', 'M', 'M', 'J', 'V', 'S'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(new Date(2027, m, 1).getDay())}`;
    plan.forEach((j, n) => { if (+j.d.slice(0, 2) === m + 1) h += `<button data-n="${n}" class="${jr(j.d).lu ? 'lu ' : ''}${n === auj && !avant ? 'auj ' : ''}${note(j) ? 'n' : ''}" aria-label="${ech(nomJour(j.d) + ', ' + refs(j) + (jr(j.d).lu ? ', lu' : ''))}">${+j.d.slice(3)}</button>`; });
    h += '</div></section>';
  } else { let s = ''; h = '<div class="liste" style="grid-column:1/-1">'; plan.forEach((j, n) => { if (j.s !== s) h += `<h2 style="margin:26px 0 6px">${ech(s = j.s)}</h2>`; h += `<button data-n="${n}" id="l${n}"><b>${jr(j.d).lu ? '✓ ' : ''}${ech(court(j.d))}</b><span>${ech(refs(j))}${j.old ? ` <span class="pt">(corrigé, imprimé ${ech(j.old.replace('-', '–'))})</span>` : ''}</span></button>`; }); h += '</div>'; }
  $('mois').innerHTML = h;
}
const plat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\u00a0/g, ' ').toLowerCase();
function extraitMot(x, q) { const p = plat(x); if (p.length !== x.length) return ech(x.slice(0, 180)); const k = p.indexOf(q), a = Math.max(0, k - 70); return (a ? '…' : '') + ech(x.slice(a, k)) + '<mark>' + ech(x.slice(k, k + q.length)) + '</mark>' + ech(x.slice(k + q.length, k + q.length + 110)) + '…'; }
function cherche() {
  const q = plat($('q').value.trim()); $('calendrier').hidden = !!q; if (!q) return $('resultats').innerHTML = '';
  const o = [], vu = new Set(), add = (n, t) => { if (o.length < 60) o.push(`<button class="res" data-n="${n}"><b>${ech(court(plan[n].d))}</b><p>${t}</p></button>`); };
  const mr = q.match(/^(matthieu|mt|marc|mc|luc|lc|jean|jn)\s+(\d+)(?:\s*[.:,]\s*(\d+))?$/), mp = q.match(/^(?:jc|page|p\.?|jesus-christ,? p\.?)\s*(\d+)$/);
  const N = { mt: 'Matthieu', matthieu: 'Matthieu', mc: 'Marc', marc: 'Marc', lc: 'Luc', luc: 'Luc', jn: 'Jean', jean: 'Jean' };
  if (mr) plan.forEach((j, n) => { if (j.r.some(r => r[0] === N[mr[1]] && +mr[2] >= r[1] && +mr[2] <= r[3] && (!mr[3] || versets(r).some(v => v.c === +mr[2] && v.v === +mr[3])))) add(n, ech(refs(j))); });
  else if (mp) plan.forEach((j, n) => { if (j.r.some(r => r[0] === 'JC' && +mp[1] >= r[1] && +mp[1] <= r[2])) add(n, ech(refs(j))); });
  else {
    plan.forEach((j, n) => { if (plat(nomJour(j.d) + ' ' + j.s).includes(q)) { add(n, ech(refs(j))); vu.add(n); } });
    if (q.length > 2) plan.forEach((j, n) => j.r.forEach(r => { if (r[0] !== 'JC') versets(r).forEach(v => { if (plat(v.x).includes(q)) add(n, `<b>${r[0]} ${v.c}.${v.v}</b> ${extraitMot(v.x, q)}`); }); else if (livre) Livre.extrait(livre, r[1], r[2]).forEach(p => { if (plat(p.x).includes(q)) add(n, `<b>Jésus-Christ, p. ${p.p}</b> ${extraitMot(p.x, q)}`); }); }));
  }
  $('resultats').innerHTML = o.length ? `<p class="pt">${o.length === 60 ? 'Les 60 premiers résultats' : o.length + (o.length > 1 ? ' résultats' : ' résultat')}</p>` + o.join('') : '<p>Aucun résultat. Essayez une référence comme « Luc 15 », une date ou d’autres mots.</p>';
}
let qT; $('q').oninput = () => { clearTimeout(qT); qT = setTimeout(cherche, 180); };
document.querySelectorAll('[data-aff]').forEach(b => b.onclick = () => { aff = b.dataset.aff; document.querySelectorAll('[data-aff]').forEach(x => x.setAttribute('aria-pressed', x === b)); vuePlan(); });
$('allerauj').onclick = () => va(auj);
document.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) va(+b.dataset.n); });

/* ---------- Carnet ---------- */
let filtre = '';
const parLivre = (a, b) => a.id.localeCompare(b.id, 'fr', { numeric: true }) || (a.a || 0) - (b.a || 0);
$('filtres').onclick = e => { const b = e.target.closest('button'); if (b) { filtre = b.dataset.f; vueNotes(); } };
function vueNotes() {
  const nb = {}; Object.values(jours).forEach(j => (j.m || []).forEach(m => { const c = COUL[m.c] ? m.c : 'j'; nb[c] = (nb[c] || 0) + 1; }));
  if (filtre && !nb[filtre]) filtre = '';
  $('filtres').hidden = !Object.keys(nb).length;
  $('filtres').innerHTML = `<button data-f="" aria-pressed="${!filtre}">Tout</button>` + Object.keys(COUL).filter(c => nb[c]).map(c => `<button data-f="${c}" aria-pressed="${filtre === c}"><i class="c-${c}"></i>${maj(COUL[c])} (${nb[c]})</button>`).join('');
  const q = plat($('qn').value.trim()); urls.forEach(u => URL.revokeObjectURL(u)); urls = []; let h = '';
  plan.forEach((j, n) => {
    const x0 = jr(j.d), M = [...(x0.m || [])].filter(m => !filtre || (COUL[m.c] ? m.c : 'j') === filtre).sort(parLivre), x = filtre ? { m: M } : { ...x0, m: M }, s = filtre ? [] : sons.filter(a => a.d === j.d); if (!x.note && !s.length && !M.length) return;
    if (q && !plat((x.note || '') + ' ' + refs(j) + ' ' + nomJour(j.d) + ' ' + (x.m || []).map(m => m.x).join(' ')).includes(q)) return;
    h += `<section class="carnet"><h2><button data-n="${n}">${ech(maj(nomJour(j.d)))}</button></h2><div class="pt">${ech(refs(j))}</div>${(x.m || []).map(m => `<blockquote class="c-${COUL[m.c] ? m.c : 'j'}">${ech(m.x)} <span>${ech(nomItem(m.id))}</span></blockquote>`).join('')}${x.note ? `<p>${ech(x.note)}</p>` : ''}${s.map(blocSon).join('')}</section>`;
  });
  $('carnet').innerHTML = h || `<p>${q ? 'Aucune note ne contient ces mots.' : 'Vos notes écrites, vos notes audio et vos passages surlignés se rangeront ici, jour après jour.'}</p>${q ? '' : `<button class="b" data-n="${auj}">Ouvrir la lecture du jour</button>`}`;
}
$('qn').oninput = vueNotes;

/* ---------- Fichiers ---------- */
let dl = null;
async function enregistreFichier(nom, blob) {
  if (dl) { try { await dl.save({ filename: nom, data: blob }); bulle('Fichier enregistré.'); } catch (e) { if (e.code !== 'declined') bulle('L’enregistrement de fichiers n’est pas possible ici. Ouvrez l’application dans un navigateur.'); } return; }
  if (self.claude?.use) return bulle('L’enregistrement de fichiers n’est pas possible dans cette vue.');
  if (iOS && navigator.canShare) { const f = new File([blob], nom, { type: blob.type }); if (navigator.canShare({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4);
}
$('exptxt').onclick = () => {
  let t = 'LA VIE DE JÉSUS EN 365 JOURS\nMon carnet\n';
  plan.forEach(j => { const x = jr(j.d); if (x.note || x.m?.length) t += `\n${maj(nomJour(j.d))}\n${refs(j)}\n${(x.m || []).map(m => `« ${m.x} » (${nomItem(m.id)}, surligné en ${COUL[m.c] || 'jaune'})\n`).join('')}${x.note ? x.note + '\n' : ''}`; });
  enregistreFichier('Mon carnet 2027.txt', new Blob([t], { type: 'text/plain' }));
};
const b64 = b => new Promise((ok, non) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = non; r.readAsDataURL(b); });
$('sauver').onclick = async () => {
  sauveNote(); const o = { app: 'vie-jesus-365', v: 1, jours: Object.values(jours).filter(j => j.maj), sons: [] };
  for (const a of sons) o.sons.push({ ...a, blob: await b64(a.blob) });
  enregistreFichier('Sauvegarde La vie de Jesus 2027.json', new Blob([JSON.stringify(o)], { type: 'application/json' }));
};
$('restaurer').onclick = () => $('fichiersauv').click();
$('fichiersauv').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const o = JSON.parse(await f.text()); if (o.app !== 'vie-jesus-365') throw 0; let n = 0;
    for (const j of o.jours) if (/^\d\d-\d\d$/.test(j.d) && (j.maj || 0) > (jours[j.d]?.maj || 0)) { jours[j.d] = j; await ecrire('jours', j); if (nuage) pousser(j.d); n++; }
    for (const a of o.sons) if (/^s\w+$/.test(a.id) && !sons.some(x => x.id === a.id)) { const [t, d] = a.blob.split(','), b = atob(d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const x = { ...a, blob: new Blob([u], { type: t.slice(5).split(';base64')[0] }) }; await ecrire('audio', x); sons.push(x); n++; }
    affiche(); bulle(n ? `Sauvegarde restaurée : ${n} élément${n > 1 ? 's' : ''}.` : 'Tout était déjà à jour.');
  } catch { bulle('Ce fichier n’est pas une sauvegarde de l’application.'); }
};
$('ics').onclick = () => {
  const [h, m] = R.heure.split(':'), p = n => String(n).padStart(2, '0'), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const f = new Date(2027, 0, 1, +h, +m + 15), fin = p(f.getHours()) + p(f.getMinutes()), tard = f.getDate() > 1;
  const e = s => s.replace(/([,;\\])/g, '\\$1'), pli = l => { let o = '', c = 0; for (const x of l) { const w = new TextEncoder().encode(x).length; if (c + w > 73) { o += '\r\n '; c = 1; } o += x; c += w; } return o; };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//La vie de Jesus en 365 jours//FR'];
  for (const j of plan) { const d = '2027' + j.d.replace('-', ''); L.push('BEGIN:VEVENT', `UID:vj365-${d}@lecture`, 'DTSTAMP:' + stamp, `DTSTART:${d}T${h}${m}00`, `DTEND:${d}T${tard ? '2359' : fin}00`, 'SUMMARY:' + e('Lecture : ' + refs(j)), 'DESCRIPTION:' + e(j.s), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(refs(j)), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'); }
  enregistreFichier('Lectures 2027.ics', new Blob([[...L, 'END:VCALENDAR', ''].map(pli).join('\r\n')], { type: 'text/calendar' }));
};

/* Livre */
const script = s => new Promise((ok, non) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = non; document.head.append(e); });
function etatLivre() { $('etatlivre').textContent = livre ? 'Le livre est prêt. Ses pages s’affichent et s’écoutent chaque jour, même sans connexion.' : 'Le livre n’est pas encore ajouté sur cet appareil.'; $('retirelivre').hidden = !livre; $('reglivre').innerHTML = livre ? '' : obtenir(); }
$('retirelivre').onclick = async () => { livre = null; await oter('kv', 'livre').catch(() => {}); etatLivre(); };
$('fichierlivre').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importeLivre(f); };
async function importeLivre(f) {
  if (enCours) return; enCours = true; arrete(); const a = $('avance'); a.hidden = false; a.value = 0;
  try {
    disEtat('Ouverture du livre…');
    if (!self.pdfjsLib) { await script('lib/pdf.min.js'); await script('lib/pdf.worker.min.js'); }
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), verbosity: 0 }).promise;
    const g = await Livre.lire(doc, p => { a.value = p; disEtat(`Préparation du livre : ${Math.round(p * 100)} %`); });
    if (!Livre.valide(g)) throw new Error('edition');
    livre = g; await ecrire('kv', g, 'livre').catch(plein); rafraichit(); bulle('Le livre est prêt.');
  } catch (x) { rafraichit(); bulle(x.message === 'edition' ? 'Ce PDF n’est pas l’édition attendue : il faut celle de l’Ellen G. White Estate, avec les numéros de page en marge.' : 'Ce fichier n’a pas pu être lu comme un PDF.'); }
  a.hidden = true; enCours = false;
}

/* ---------- Page d'accueil ---------- */
let accueilPret = false;
function vueAccueil() {
  const lus = plan.some(j => jr(j.d).lu);
  document.querySelectorAll('[data-commence] span').forEach(x => x.textContent = avant ? 'Découvrir la première lecture' : lus ? 'Lire le passage du jour' : 'Commencer la lecture');
  if (accueilPret) return; accueilPret = true;
  paysage($('scene-une'), plan.find(j => j.d === '12-15'));
  const E = [];
  plan.forEach((j, n) => { const d = E[E.length - 1]; if (d && d.s === j.s) d.f = n; else E.push({ s: j.s, n, f: n }); });
  $('etapes').innerHTML = E.map(e => `<button data-n="${e.n}"><svg viewBox="560 0 640 430" preserveAspectRatio="xMidYMax slice" aria-hidden="true"></svg><div><b>${ech(e.s)}</b><span>${e.f > e.n ? `Du ${ech(jourMois(e.n))} au ${ech(jourMois(e.f))}` : `Le ${ech(jourMois(e.n))}`}</span></div></button>`).join('');
  $('etapes').querySelectorAll('svg').forEach((s, i) => paysage(s, plan[E[i].n]));
}
const jourMois = n => { const t = dt(plan[n].d); return `${t.getDate() === 1 ? '1er' : t.getDate()} ${MOIS[t.getMonth()]}`; };
const glisse = k => $('etapes').scrollBy({ left: k * Math.max(316, $('etapes').clientWidth * .7), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
$('et-av').onclick = () => glisse(-1); $('et-ap').onclick = () => glisse(1);
document.querySelectorAll('[data-commence]').forEach(b => b.onclick = () => va(auj));
document.querySelectorAll('[data-aller]').forEach(b => b.onclick = () => document.querySelector(`nav [data-vue=${b.dataset.aller}]`).click());

/* ---------- Réglages et navigation ---------- */
let vue = 'jour';
function applique() {
  document.documentElement.style.setProperty('--t', R.taille + 'px'); $('taille').value = R.taille; $('heure').value = R.heure;
  if (R.mode === 'auto') delete document.documentElement.dataset.mode; else document.documentElement.dataset.mode = R.mode;
  document.querySelectorAll('button[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === R.mode)); vitesse(R.vitesse);
}
$('taille').oninput = e => { R.taille = +e.target.value; applique(); };
document.querySelectorAll('button[data-mode]').forEach(b => b.onclick = () => { R.mode = b.dataset.mode; applique(); });
$('vitesse').oninput = e => vitesse(+e.target.value);
$('voix').onchange = e => { R.voix = e.target.value; garderR(); };
$('heure').onchange = e => { if (e.target.value) { R.heure = e.target.value; garderR(); } };
$('essai').onclick = () => { arrete(); tais(); setTimeout(() => dire(ev.Jean[2][15]).catch(() => bulle('Aucune voix ne répond sur cet appareil.')), 80); };
/* La première ouverture montre l'accueil : une fois dans le navigateur, une fois dans l'application installée. */
const cleVu = () => installee() ? 'vuApp' : 'vuWeb';
function montre(v) {
  if (vue === 'accueil' && v !== 'accueil' && !R[cleVu()]) { R[cleVu()] = 1; garderR(); }
  if (v !== 'jour') sauveNote();
  vue = v; document.querySelectorAll('.vue').forEach(m => m.hidden = m.id !== 'v-' + v); choisir(null);
  document.querySelectorAll('nav button').forEach(b => b.dataset.vue === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (v === 'accueil') vueAccueil(); if (v === 'livres') vueLivres(); if (v === 'jour' && libre) { arrete(); libre = null; affiche(); } else if (v === 'jour' && !segs.length && plan.length) affiche(); if (v === 'plan') { vuePlan(); cherche(); } if (v === 'notes') vueNotes(); if (v === 'jour') rendSons();
}
document.querySelector('nav').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const v = b.dataset.vue;
  if (v === 'jour' && vue === 'jour') return va(auj);
  if (v === 'livres' && vue === 'livres' && libre) return $('retourlivres').click();
  montre(v); scrollTo(0, 0); history.replaceState(null, '', '#' + v);
  if (v === 'plan' && !avant && aff === 'cal' && auj > 58) $('m' + (+plan[auj].d.slice(0, 2) - 1)).scrollIntoView();
};
$('veille').onclick = () => va(cur - 1); $('demain').onclick = () => va(cur + 1); $('lu').onclick = bascule;
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select,audio') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || vue !== 'jour') return;
  if (e.key === 'ArrowLeft') va(cur - 1); if (e.key === 'ArrowRight') va(cur + 1); if (e.key === 'Escape') choisir(null);
});
function route(debut) {
  const h = location.hash.slice(1), m = h.match(/^j-(\d\d-\d\d)$/), n = m ? plan.findIndex(j => j.d === m[1]) : -1;
  if (n >= 0) return va(n); let enLecture = null; try { enLecture = sessionStorage.getItem('lecture'); } catch {}
  if (debut === true && !R[cleVu()] && !enLecture) return montre('accueil'); if (['accueil', 'plan', 'livres', 'notes', 'options'].includes(h)) return montre(h); if (cur !== auj) va(auj); else montre('jour');
}
/* ---------- Installation sur l'appareil ---------- */
const ADRESSE = ''; // adresse du site une fois en ligne, par ex. 'https://compte.github.io/vie-de-jesus/'
let inst = null;
const ua = navigator.userAgent, iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const interne = /FBAN|FBAV|Instagram|WhatsApp|Messenger|; wv\)/.test(ua) || (iOS && !/Safari\//.test(ua));
const GUIDES = {
  ios: ['iPhone et iPad', [`Ouvrez cette page dans <b>Safari</b>.`, `Touchez le bouton <b>Partager</b> ${ic('part')}. Sur les iPhone récents, il se trouve parfois derrière les trois points.`, `Choisissez <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.`]],
  android: ['Android', [`Ouvrez cette page dans <b>Chrome</b>.`, `Touchez les <b>trois points</b>, en haut à droite.`, `Choisissez <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.`]],
  bureau: ['Ordinateur', [`Ouvrez cette page dans <b>Chrome</b> ou <b>Edge</b>.`, `Cliquez sur l’icône d’installation, à droite de la barre d’adresse.`, `Sur Mac avec Safari : menu <b>Fichier</b>, puis <b>Ajouter au Dock</b>.`]]
};
const etapesG = k => `<ol>${GUIDES[k][1].map(x => `<li><div>${x}</div></li>`).join('')}</ol>`;
function vueInstall() {
  const claudeIci = !!self.claude?.use, cache = installee() || (claudeIci && !ADRESSE);
  document.querySelectorAll('[data-inst]').forEach(x => x.hidden = cache); if (cache) return;
  const moi = iOS ? 'ios' : android ? 'android' : 'bureau'; let h;
  if (claudeIci) h = `<p>L’installation se fait depuis le site de l’application :</p><a href="${ech(ADRESSE)}" rel="noopener">${ech(ADRESSE)}</a>`;
  else {
    h = inst ? `<button class="b" data-installer>${ic('inst')}Installer l’application</button>` : `<h3>Sur votre ${iOS ? (/iPhone/.test(ua) ? 'iPhone' : 'iPad') : android ? 'téléphone Android' : 'ordinateur'}</h3>${interne ? `<p><b>Vous êtes dans le navigateur d’une autre application.</b> Ouvrez d’abord ce lien dans ${iOS ? 'Safari' : 'Chrome'} : utilisez le menu de cette fenêtre, ou copiez l’adresse.</p>` : ''}${etapesG(moi)}`;
    if (iOS) h += '<p class="pt">Installez l’application avant de prendre vos notes ou d’ajouter le livre : l’application installée a sa propre mémoire, séparée de Safari.</p>';
    h += `<button class="b2" data-partager>${ic('part')}Partager le lien</button><details><summary>Un autre appareil</summary>${Object.keys(GUIDES).filter(k => k !== moi).map(k => `<h3>${GUIDES[k][0]}</h3>${etapesG(k)}`).join('')}</details>`;
  }
  document.querySelectorAll('.guide').forEach(g => g.innerHTML = h);
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; vueInstall(); });
addEventListener('appinstalled', () => { inst = null; document.querySelectorAll('[data-inst]').forEach(x => x.hidden = true); bulle('L’application est installée.'); });
document.addEventListener('click', async e => {
  if (e.target.closest('[data-installer]') || (inst && e.target.closest('[data-verinst]'))) { const i = inst; if (!i) return; inst = null; await i.prompt(); await i.userChoice; return vueInstall(); }
  if (e.target.closest('[data-verinst]')) return $('install').scrollIntoView({ block: 'start' });
  if (e.target.closest('[data-partager]')) {
    const url = location.href.split('#')[0];
    if (navigator.share) return navigator.share({ title: 'La vie de Jésus en 365 jours', text: 'Lisons ensemble la vie de Jésus, chaque jour de 2027.', url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); bulle('Lien copié.'); } catch { bulle(url); }
  }
});
vueInstall();

(async () => {
  try {
    const js = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
    const [p, g, c] = await Promise.all([js('plan.json'), js('evangiles.json'), js('chapitres.json'), ouvre()]);
    plan = p; chapitres = c; g.forEach(c => (ev[c.livre] = ev[c.livre] || [])[c.ch - 1] = c.v);
  } catch { $('v-jour').hidden = false; $('section').textContent = 'Le plan n’a pas pu être chargé. Vérifiez la connexion, puis rouvrez l’application.'; return; }
  const [r, js, so, li] = await Promise.all([lire('kv', 'reglages'), tous('jours'), tous('audio'), lire('kv', 'livre')]);
  Object.assign(R, r); js.forEach(j => jours[j.d] = j); sons = so.sort((a, b) => a.t - b.t); livre = li || null;
  calcAuj(); cur = auj; applique(); chargeVoix(); if (synth) synth.onvoiceschanged = chargeVoix; etatLivre(); affiche(); route(true); addEventListener('hashchange', () => route());
  try { navigator.storage?.persist?.(); } catch {}
  if (self.claude?.use) { relier(); cap('downloads').then(x => dl = x); cap('tts').then(x => { tts = x; chargeVoix(); }); }
  else if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
