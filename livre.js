/* Lecture du PDF « Jésus-Christ » (Ellen G. White Estate) choisi par la personne.
   Le PDF porte en marge les numéros de page de l'édition papier, par ex. [154] :
   on s'en sert pour retrouver exactement les pages du plan.
   Résultat : { "9": [ {t:'h'|'b'|'p', x:"texte", c:1 si suite de paragraphe} ], ... } */
(function (root) {
  const MARQUE = /^\[\s*(\d{1,3})\s*\]$/;

  /* Un signe \u0001154\u0001 est glissé dans le flux là où commence la page 154. */
  function lignes(items) {
    const L = [], marques = [];
    for (const i of items) {
      const s = i.str, x = i.transform[4], y = i.transform[5], h = Math.abs(i.transform[0]);
      if (!s || y > 720) continue;                                   // titre courant
      const m = s.trim().match(MARQUE);
      if (m && (x < 65 || x > 460)) { marques.push({ y, n: +m[1] }); continue; }
      if (s.trim() && h < 13) continue;                              // appels et notes de bas de page
      if (!s.trim() && !L.length) continue;
      let l = L.find(l => Math.abs(l.y - y) < 4);
      if (!l) { if (!s.trim()) continue; L.push(l = { y, x, h, s: '', fin: x }); }
      l.s += s; l.fin = Math.max(l.fin, x + i.width);
    }
    L.sort((a, b) => b.y - a.y);
    for (const m of marques) {
      let p = null;
      for (const l of L) if (!p || Math.abs(l.y - m.y) < Math.abs(p.y - m.y)) p = l;
      if (p) p.n = m.n;
    }
    return L;
  }

  const propre = s => s
    .replace(/\s+/g, ' ')
    .replace(/“\s*/g, '«\u00a0').replace(/\s*”/g, '\u00a0»')
    .replace(/\s*([:;?!])/g, '\u00a0$1')
    .replace(/\s+([.,])(?!\.)/g, '$1')
    .replace(/(\d)\u00a0:(\d)/g, '$1.$2')
    .trim();

  const FIN = /^[\s\S]*?[.!?…]+(?:\u00a0»)*(?=\s+[^a-zà-ÿ\s]|$)/;
  const FINI = /[.!?…](?:\u00a0»)*$/;
  const COMPOSE = /^(vous|nous|moi|toi|lui|leur|les?|la|ils?|elles?|on|je|tu|ce|ci|là|mêmes?|y|en|t)(?![a-zà-ÿ])/i;

  async function lire(pdf, progres) {
    const blocs = [];
    let commence = false, dernier = null;
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const L = lignes((await page.getTextContent()).items);
      page.cleanup && page.cleanup();
      for (const l of L) {
        const s = l.s.replace(/\s+/g, ' ').trim();
        if (!s) continue;
        const titre = l.h > 16;
        if (titre && /^Chapitre 1\s*—/.test(s)) commence = true;
        if (!commence) continue;
        const centre = l.x > 100 && Math.abs((l.x + l.fin) / 2 - 264) < 8;
        const type = titre ? 'h' : /^Ce chapitre est bas/.test(s) || (centre && dernier && dernier.t === 'b') ? 'b' : 'p';
        const nouveau = !dernier || dernier.t !== type || (type === 'p' && l.x > 85);
        const m = l.n ? '\u0001' + l.n + '\u0001' : '';
        if (nouveau) blocs.push(dernier = { t: type, s: m + s });
        else if (/[a-zà-ÿœ]-$/i.test(dernier.s)) {                    // mot coupé en fin de ligne
          const mot = s.split(' ')[0], reste = s.slice(mot.length);
          if (!COMPOSE.test(mot) && !/^[A-ZÉÈ]/.test(mot)) dernier.s = dernier.s.slice(0, -1);
          dernier.s += mot + ' ' + m + reste;
        } else dernier.s += ' ' + m + s;
      }
      if (progres && (n % 8 === 0 || n === pdf.numPages)) { progres(n / pdf.numPages); await new Promise(r => setTimeout(r)); }
    }
    /* Découpe par page. Une phrase à cheval reste entière, avec la page où elle commence,
       pour que la lecture du jour s'ouvre toujours sur un début de phrase. */
    const pages = {};
    let p = 9;
    const pose = (t, x, c) => { x = x.trim(); if (x) (pages[p] = pages[p] || []).push(c ? { t, x, c: 1 } : { t, x }); };
    for (const b of blocs) {
      const bouts = b.s.split(/\u0001(\d+)\u0001/);
      let reste = propre(bouts[0]), suite = 0;
      for (let k = 1; k < bouts.length; k += 2) {
        const num = +bouts[k];
        let txt = propre(bouts[k + 1] || '');
        if (b.t !== 'p') { reste = (reste + ' ' + txt).trim(); if (num > p && !bouts[0]) p = num; continue; }
        if (reste) {
          const fini = FINI.test(reste) && !/^[a-zà-ÿ]/.test(txt), f = txt.match(FIN);
          if (!fini && !f) { reste += ' ' + txt; continue; }          // phrase encore ouverte
          const garde = fini ? '' : f[0];
          pose(b.t, reste + (garde ? ' ' + garde : ''), suite);
          txt = txt.slice(garde.length).trim(); suite = 1;
        }
        p = num; reste = txt;
      }
      pose(b.t, reste, suite);
    }
    /* Un chapitre commence toujours en haut de page : ce qui précède le titre finit la page d'avant. */
    for (let n = 10; n <= 838; n++) {
      const b = pages[n], k = b ? b.findIndex(q => q.t === 'h') : -1;
      if (k > 0) (pages[n - 1] = pages[n - 1] || []).push(...b.splice(0, k));
    }
    /* Une citation annoncée par « : » reste avec la phrase qui l'annonce. */
    for (let n = 9; n < 838; n++) {
      const a = pages[n], b = pages[n + 1];
      if (a && b && b.length > 1 && /:$/.test(a[a.length - 1].x)) a.push(b.shift());
    }
    return pages;
  }

  root.Livre = {
    lire,
    /* Paragraphes des pages a à b, recousus. */
    extrait(pages, a, b) {
      const out = [];
      for (let n = a; n <= b; n++) for (const q of pages[n] || []) {
        const d = out[out.length - 1];
        if (q.c && d && d.t === q.t) d.x += ' ' + q.x; else out.push({ t: q.t, x: q.x, p: n });
      }
      return out;
    },
    valide: pages => Object.keys(pages).length > 800 && !!pages[838]
  };
})(typeof window === 'undefined' ? module.exports : window);
