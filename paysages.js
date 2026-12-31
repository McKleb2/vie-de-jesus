/* Un paysage par période de la vie de Jésus, dessiné en SVG. Lumière venant de la droite. */
(function () {
  let no = 0;
  const P = {
    'Introduction': { ciel: ['#0f3f4a', '#2f7f7c', '#f7cf83'], astre: [905, 300, 46, '#fff1c4'], m: ['#5e9a86', '#2f6f60', '#174a40', '#0b2a26'], o: palmiers },
    'Naissance': { ciel: ['#071a33', '#123a5c', '#3f6f86'], etoiles: 1, m: ['#2a5468', '#1a3d50', '#102b3a', '#081b26'], o: bethleem },
    'Enfance': { ciel: ['#17536b', '#3f93a0', '#f3dfa9'], astre: [960, 190, 40, '#fff6d6'], m: ['#86b08a', '#4d8a63', '#276148', '#123c30'], o: nazareth },
    'Première année et demie de ministère': { ciel: ['#154a63', '#3b8c9c', '#f8d9a0'], astre: [860, 262, 44, '#fff3cf'], m: ['#7aa59a', '#4b8073', '#1f5f6b', '#0e3a3d'], eau: '#2d7f8c', o: jourdain },
    'Deuxième année de ministère': { ciel: ['#0f4d6e', '#3796ab', '#d9efdf'], astre: [940, 130, 38, '#fffbe6'], m: ['#7fb0a0', '#47867a', '#1d6b7d', '#0c4350'], eau: '#2a8aa0', o: barque },
    'Troisième année de ministère': { ciel: ['#3a2f5b', '#a7596a', '#f9c27a'], astre: [880, 285, 50, '#ffe9b0'], m: ['#8c5f78', '#5c4565', '#38324f', '#1d2238'], o: montagne },
    'semaine': { ciel: ['#33264f', '#9a4f62', '#f7b56c'], astre: [930, 300, 48, '#ffe2a0'], m: ['#8a5668', '#5c3e58', '#3a2c47', '#1c1a2e'], o: jerusalem },
    'Vendredi': { ciel: ['#1a0f1c', '#4a1c2c', '#a8432f'], astre: [600, 292, 54, '#f09a5a'], m: ['#5a2630', '#3b1a26', '#25121d', '#120a12'], o: calvaire },
    'repos': { ciel: ['#060f1f', '#122a45', '#2f4c66'], etoiles: 1, m: ['#22405a', '#172e44', '#0f2132', '#07131f'], o: tombeauFerme },
    'matin': { ciel: ['#1b4f7a', '#e08d6b', '#ffe3a1'], astre: [640, 300, 66, '#fffbe2'], rayons: 1, m: ['#c98a6d', '#7d7a5c', '#3f6148', '#1c3d2f'], o: tombeauOuvert },
    'Après la résurrection': { ciel: ['#17607e', '#59aeb2', '#fff0bf'], astre: [700, 238, 58, '#fffdf0'], rayons: 1, m: ['#8dbfae', '#4f9482', '#1f7583', '#0e4a55'], eau: '#3596a3', o: barque }
  };
  function choix(j) {
    if (P[j.s]) return P[j.s];
    if (/Vendredi/.test(j.s)) return P.Vendredi;
    if (/Sabbat/.test(j.s) && j.d > '12') return P.repos;
    if (/Dimanche/.test(j.s) && j.d > '12') return P.matin;
    return P.semaine;
  }
  const palmier = (x, y, h, c, k = 1) => {
    let f = '';
    for (const [dx, dy] of [[-62, 4], [-54, -24], [-30, -44], [8, -52], [40, -38], [60, -14], [58, 14]])
      f += `<path d="M${x + 8 * k} ${y - h}q${dx * .5 * k} ${dy - 14} ${dx * k} ${dy + 14}q${-dx * .62 * k} ${-dy * .3 - 16} ${-dx * k} ${-dy - 14}z"/>`;
    return `<g fill="${c}"><path d="M${x} ${y}q${-3 * k} ${-h * .5} ${6 * k} ${-h}l6 0q${-6 * k} ${h * .5} 2 ${h}z"/>${f}</g>`;
  };
  const maison = (x, y, l, h, c, lum) => `<path fill="${c}" d="M${x} ${y}v${-h}h${l}v${h}z"/><path fill="#000" opacity=".22" d="M${x} ${y}v${-h}h${l * .34}v${h}z"/>${lum ? `<path fill="${lum}" d="M${x + l * .55} ${y - h * .62}h${l * .16}v${h * .24}h${-l * .16}z"/>` : ''}`;
  function palmiers(m) { return palmier(1080, 420, 190, m[3]) + palmier(1140, 430, 130, m[3], -1) + palmier(70, 430, 110, m[3], .8); }
  function bethleem(m) {
    return `<path d="M905 60l5 42 34 8-34 8-5 120-5-120-34-8 34-8z" fill="#fff3c8"/><circle cx="905" cy="110" r="60" fill="#fff3c8" opacity=".12"/>` +
      maison(760, 352, 70, 46, '#1d3a4b', '#ffd27a') + maison(822, 356, 96, 70, '#254859', '#ffd27a') + maison(912, 356, 62, 42, '#1d3a4b') + maison(968, 360, 84, 58, '#254859', '#ffd27a') + maison(1046, 366, 60, 38, '#1d3a4b', '#ffd27a') + palmier(735, 372, 92, m[3], .7);
  }
  function nazareth(m) {
    const o = (x, y, r) => `<g><path fill="#3d2e22" d="M${x - 5} ${y}q6 -30 -4 -52l14 0q-2 24 6 52z"/><ellipse cx="${x}" cy="${y - 66}" rx="${r}" ry="${r * .62}" fill="#1d4f3a"/><ellipse cx="${x + r * .3}" cy="${y - 74}" rx="${r * .58}" ry="${r * .34}" fill="#5c9364"/></g>`;
    return maison(800, 340, 78, 50, '#e8d2a2') + maison(870, 346, 104, 74, '#f1e0b8') + maison(966, 350, 70, 46, '#dcc391') + maison(1030, 354, 92, 60, '#ecd8aa') + o(745, 392, 54) + o(1130, 404, 62);
  }
  function eauBrille(y) { let s = ''; for (let i = 0; i < 9; i++) s += `<path d="M${690 + (i * 53) % 330 - i * 6} ${y + 8 + i * 9}h${40 + i * 14}" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="${.5 - i * .04}"/>`; return s; }
  function jourdain(m) { let r = ''; for (let i = 0; i < 26; i++) { const x = 985 + i * 9, h = 60 + (i * 37) % 60; r += `<path d="M${x} 430q${(i % 3) * 5 - 4} ${-h * .5} ${(i % 5) * 4 - 6} ${-h}" stroke="${m[3]}" stroke-width="4" fill="none"/>`; } return eauBrille(330) + r + palmier(1120, 420, 150, m[3]); }
  function barque(m) {
    return eauBrille(322) + `<g transform="translate(820 262)"><path d="M62 -112V68" stroke="#4a2f1f" stroke-width="6"/><path d="M66 -108q92 62 84 156H66z" fill="#fff4d8"/><path d="M58 -100q-46 74 -50 140H58z" fill="#e2c796"/><path d="M-52 60h236q-18 46 -58 46H12q-46 0 -64 -46z" fill="#5a3823"/><path d="M-52 60h236l-6 14H-44z" fill="#8a5a38"/><path d="M-30 112q90 14 210 0" stroke="#fff" stroke-width="4" opacity=".45" fill="none"/></g>`;
  }
  function montagne(m) {
    return `<path d="M700 350L900 128l66 58 34-24L1200 350z" fill="${m[1]}"/><path d="M900 128l66 58 34-24L1200 350H990q-20 -110 -90 -222z" fill="#b5737a" opacity=".55"/><path d="M900 128l-34 38 22 -6 14 16 18 -14 24 8z" fill="#ffe7c7"/>` + palmier(1110, 425, 120, m[3], .9);
  }
  function jerusalem(m) {
    let c = ''; for (let x = 640; x < 1200; x += 22) c += `M${x} 330v-14h12v14z`;
    return `<path d="${c}M630 330h570v70H630z" fill="${m[2]}"/>` + maison(690, 330, 54, 70, '#c98f6b') + maison(1070, 330, 70, 58, '#b97d60') +
      `<path d="M800 330V196h190v134z" fill="#f0c48c"/><path d="M800 330V196h52v134z" fill="#c78e63"/><path d="M786 196h218v-16H786z" fill="#ffdfa6"/><path d="M826 330V212h12v118zM864 330V212h12v118zM914 330V212h12v118zM952 330V212h12v118z" fill="#a86e4e"/><path d="M880 330v-70q15 -20 30 0v70z" fill="#4a2c3b"/><path d="M640 400h560v-60H640z" fill="${m[3]}" opacity=".35"/>`;
  }
  function calvaire(m) {
    const x = (a, b, k) => `<path fill="#0b0609" d="M${a - 5 * k} ${b}v${-150 * k}h${10 * k}v${150 * k}zM${a - 44 * k} ${b - 112 * k}h${88 * k}v${10 * k}h${-88 * k}z"/>`;
    return `<path d="M560 400q160 -120 330 -122 150 2 310 122z" fill="${m[2]}"/>` + x(890, 284, 1.15) + x(770, 306, .82) + x(1010, 304, .82);
  }
  const roc = (m, r) => `<path d="M690 400q30 -150 170 -168 190 -20 260 80 40 50 80 88z" fill="${r[0]}"/><path d="M690 400q30 -150 170 -168 -60 60 -70 168z" fill="#000" opacity=".25"/>`;
  function tombeauFerme(m) { return roc(m, ['#2b4258']) + `<circle cx="930" cy="340" r="58" fill="#4a647b"/><path d="M930 282a58 58 0 010 116 70 70 0 000 -116z" fill="#6d879d"/>` + palmier(1130, 420, 110, m[3], .8); }
  function tombeauOuvert(m) { return roc(m, ['#8b7a5a']) + `<path d="M880 398v-66q46 -60 92 0v66z" fill="#fff6cf"/><path d="M880 398v-66q46 -60 92 0v66l-14 0v-58q-32 -40 -64 0v58z" fill="#4c4634"/><circle cx="1040" cy="346" r="54" fill="#a8946c"/><path d="M1040 292a54 54 0 000 108 66 66 0 010 -108z" fill="#c9b588"/>` + palmier(700, 425, 100, m[3], .8); }

  window.paysage = function (svg, j) {
    const p = choix(j), m = p.m;
    const u = ++no;
    let s = `<defs><linearGradient id="gc${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.ciel[0]}"/><stop offset=".5" stop-color="${p.ciel[1]}"/><stop offset=".84" stop-color="${p.ciel[2]}"/></linearGradient><linearGradient id="gv${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.ciel[0]}" stop-opacity=".94"/><stop offset=".42" stop-color="${p.ciel[0]}" stop-opacity=".72"/><stop offset=".72" stop-color="${p.ciel[0]}" stop-opacity="0"/></linearGradient><linearGradient id="gh${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.ciel[0]}"/><stop offset=".34" stop-color="${p.ciel[0]}" stop-opacity="0"/></linearGradient></defs><path fill="url(#gc${u})" d="M0 0h1200v430H0z"/>`;
    if (p.etoiles) for (let i = 0; i < 60; i++) s += `<circle cx="${(i * i * 137 + i * 71) % 1200}" cy="${(i * i * 53 + i * 29) % 260}" r="${1 + i % 3 * .6}" fill="#fff" opacity="${.35 + i % 4 * .15}"/>`;
    if (p.rayons) for (let i = 0; i < 12; i++) { const a = Math.PI * (1.04 + i * .084), b = a + .035, [x, y] = p.astre; s += `<path d="M${x} ${y}L${x + 900 * Math.cos(a)} ${y + 900 * Math.sin(a)}L${x + 900 * Math.cos(b)} ${y + 900 * Math.sin(b)}z" fill="#fff6d0" opacity=".2"/>`; }
    if (p.astre) { const [x, y, r, c] = p.astre; s += `<circle cx="${x}" cy="${y}" r="${r * 2}" fill="${c}" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`; }
    s += `<path fill="${m[0]}" d="M0 300q130 -70 270 -34 150 -76 300 -4 120 -50 240 6 160 -80 390 0v170H0z"/><path fill="${m[1]}" d="M0 340q170 -70 340 -20 190 -58 360 14 220 -66 500 -10v110H0z"/>`;
    if (p.eau) s += `<path fill="${p.eau}" d="M0 332h1200v100H0z"/><path fill="${m[2]}" d="M0 430V360q230 -10 460 70z"/>` + p.o(m) + `<path fill="${m[3]}" d="M0 430V392q260 -20 640 38z"/>`;
    else if (p.o === palmiers || p.o === montagne) s += (p.o === montagne ? p.o(m) : '') + `<path fill="${m[2]}" d="M0 372q260 -60 560 -6 300 -50 640 4v70H0z"/>` + (p.o === palmiers ? p.o(m) : '') + `<path fill="${m[3]}" d="M0 408q330 -34 640 0 300 -26 560 -6v30H0z"/>`;
    else s += `<path fill="${m[2]}" d="M0 372q260 -60 560 -20 300 -30 640 0v80H0z"/>` + p.o(m) + `<path fill="${m[3]}" d="M0 408q330 -34 640 -8 300 -20 560 -8v40H0z"/>`;
    if (svg.parentNode.tagName === 'HEADER') svg.parentNode.style.background = p.ciel[0];
    svg.innerHTML = s + `<path class="vl" fill="url(#gv${u})" d="M0 0h1200v430H0z"/><path class="vh" fill="url(#gh${u})" d="M0 0h1200v430H0z"/>`;
  };
})();
