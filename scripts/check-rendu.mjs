#!/usr/bin/env node
/**
 * check-rendu.mjs — ce que voit le lecteur, menus ouverts, pages intérieures, 4 largeurs (règle du 2026-11-27).
 *
 * Né de la revue Chrome du 2026-11-27 : 16 défauts sur 15 sites tirés au hasard, aucun vu par les contrôles,
 * qui ne regardaient que l'accueil fermé, aux valeurs par défaut, à 390 et 1 280 px.
 *   1. Mots internes visibles (TOUTES les pages du sitemap) : « fait mieux que le premier résultat Google »
 *      (hilfenrechner : la phrase du rapport SERP, MASTERFACTORY §2.1, posée sur la page), SERP, TODO,
 *      lorem ipsum, NaN, undefined, [object Object].
 *   2. Menus du haut OUVERTS (survol puis clic, 1 440 px) et menu ☰ ouvert (390 px) : chaque lien visible
 *      et lisible, contraste ≥ 3 sur le fond réellement peint (canadanetpay : panneau blanc, liens blancs).
 *   3. En-tête et fil d'Ariane lisibles : contraste ≥ 3 (canadanetpay : « GIS Calculator » rouge sur rouge).
 *   4. Graphique vide : barre dont tous les segments ont une largeur nulle (canadanetpay « Salary breakdown » :
 *      la largeur venait d'une animation supprimée le 2026-09-22).
 *   5. Résultat vide : un grand « – », « NaN », « undefined » à la place d'un chiffre (usparcelrates).
 *   6. Grand vide sous une colonne du simulateur (≥ 1 280 px) : formulaire et résultat côte à côte, une colonne
 *      finit 250 px ou plus avant l'autre (8 sites sur 15). Une colonne collante (sticky) est admise.
 *   7. Choix coupé dans une liste déroulante, valeur coupée dans un champ (verifactuhoy, pcndates, « Student Loa »).
 *   8. (2026-11-28, calcolalordonetto) Toutes les pages : simulateur d'une page anglaise resté dans la langue du site
 *      (composant sans la prop lang), nombres au format local sur une page anglaise (« 1.234,56 € », « 9,19% »),
 *      entité HTML affichée en clair (« &le; » écrit dans une chaîne JS). Pages regardées : erreur JavaScript à
 *      l'ouverture, colonne collante plus haute que l'écran (le bas du formulaire reste hors de vue).
 *   9. (2026-11-28, costoflivingusa, salaryafter) 1 280 et 1 440 px : long paragraphe bien plus étroit que les cartes et le
 *      simulateur, à côté d'un vide de 200 px ou plus (centré ou calé à gauche). Pages : entrée puis détail de chaque rubrique.
 *  10. (2026-11-28, salaryafter) Bandeau du titre : chaque bloc de texte centré sur l'axe du titre ou calé sur un bord
 *      (titre ou contenu) ; sinon « texte décalé » (date « Updated… » qui flotte entre les deux).
 *  11. (2026-11-28, défauts corrigés depuis le 27 et jamais contrôlés) Toutes les pages : « 1 fechas / 1 years / 1 Jahre »
 *      (singulier oublié), nom technique snake_case visible. Pages regardées : texte quasi invisible (contraste < 1,5,
 *      hors texte inversé et fonds en dégradé), contenu collé au bord d'un bloc encadré (ordinateur), titres ou grille
 *      décalés de 12 à 80 px par rapport au logo ou à la fin du menu (ordinateur), premier champ du simulateur au-delà
 *      d'un écran et demi (mobile), toute option d'une liste coupée une fois choisie.
 * CR_CAPTURE=<dossier> : photo de chaque élément signalé, encadré en rouge (pour juger à l'œil avant de corriger).
 * Pages : l'accueil et une page par rubrique (jusqu'à --pages=8), à 390, 1 280, 1 440 et 1 920 px.
 *
 * Usage : node check-rendu.mjs <dossier-du-site | https://domaine> [--pages=8]
 * Sortie : défauts par page, code 1 s'il y en a. Validé le 2026-11-27 sur des cas connus mauvais
 * (canadanetpay, hilfenrechner, verifactuhoy, taxyearcalc, mydebtpayoff) et bons (globalfinancepro).
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }

const arg = process.argv[2];
const NB = Number((process.argv.find((a) => a.startsWith('--pages=')) || '--pages=8').split('=')[1]);
if (!arg) { console.error('usage: check-rendu.mjs <site-dir | https://domaine> [--pages=8]'); process.exit(2); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
async function serve(dir) {
  const root = ['dist', 'out'].map((d) => resolve(dir, d)).find((d) => existsSync(d))
    || (existsSync(join(resolve(dir), 'index.html')) ? resolve(dir) : resolve(dir, 'dist'));
  const server = createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = join(root, p);
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); } catch { f = f + '.html'; }
    try { const body = await readFile(f); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(body); }
    catch { res.writeHead(404); res.end('404'); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, server };
}
async function sitemapUrls(b) {
  const seen = new Set(); const out = new Set(); const todo = [`${b}/sitemap.xml`, `${b}/sitemap-index.xml`];
  while (todo.length) {
    const u = todo.pop(); if (seen.has(u)) continue; seen.add(u);
    const r = await fetch(u).catch(() => null); if (!r || !r.ok) continue;
    for (const [, loc] of (await r.text()).matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const l = loc.trim().replace(/^https?:\/\/[^/]+/, b);
      if (l.endsWith('.xml')) todo.push(l); else out.add(l);
    }
  }
  return [...out];
}

// 1. Mots internes : texte visible du HTML servi, scripts et styles retirés.
const INTERNE = /mieux que (le|les) (premier|1er)s? résultats?|premier résultat (de |sur )?Google|(better than|beats|outdoes) the (first|top) (Google |search )?(results?|hits?)|mejor que el primer resultado|meglio del primo risultato|first (result|hit) (on|in) Google|erste[nr]? Treffer bei Google|besser als (der|die) erste|primer resultado (de|en) Google|primo risultato (di|su) Google|lorem ipsum/i;
const INTERNE_CASSE = /\bSERP\b|\bTODO\b|\bFIXME\b|\[object Object\]|\bNaN\b|\bundefined\b/; // casse exacte : « todo » est de l'espagnol
// Mots-outils de la langue du site : nombreux dans le simulateur d'une page anglaise = composant resté non traduit.
const MOTS = {
  it: /\b(della|delle|degli|dello|nella|sono|anche|questo|questa|perché|più|ogni|tuo|tua|Calcola|stipendio|mese|anni|Inserisci|Risparmio|Costo|Totale|Detrazione)\b/g,
  fr: /\b(les|des|pour|avec|dans|votre|vos|une|selon|mois|Calculer|Montant|Coût|Économie)\b/g,
  de: /\b(und|nicht|Ihr|Ihre|für|mit|bei|oder|wird|sind|Monat|Jahr|Betrag|Berechnen|Kosten|Ergebnis)\b/g,
  es: /\b(los|las|del|para|una|según|usted|meses|años|Calcular|Importe|Coste|Ahorro)\b/g,
  pt: /\b(dos|das|para|com|uma|não|você|meses|anos|Calcular|Valor|Custo|Poupança)\b/g,
  nl: /\b(het|een|van|voor|met|niet|uw|jouw|maand|jaar|Bedrag|Berekenen|Kosten)\b/g,
  pl: /\b(nie|jest|oraz|dla|miesiąc|kwota|Oblicz|Koszt|lat)\b/g,
  sv: /\b(och|inte|eller|månad|belopp|Beräkna|kostnad)\b/g,
  da: /\b(og|ikke|eller|måned|beløb|Beregn|udgift)\b/g,
  no: /\b(og|ikke|eller|måned|beløp|Beregn|kostnad)\b/g,
  fi: /\b(ja|tai|kuukausi|euroa|vuosi|Laske|summa)\b/g,
};
const FORMAT_LOCAL = /\d{1,3}(?:\.\d{3})+,\d{1,2}\b|\b\d+,\d{2}\s?€|€\s?\d+,\d{2}\b|\b\d+,\d{1,2}\s?%/;
const ENTITE = /&amp;(?:lt|gt|le|ge|amp|nbsp|euro|times|ndash|mdash|hellip|rarr|larr|laquo|raquo|[a-z](?:acute|grave|circ|uml));/;
// « Las 1 fechas » (calendarionit) : 1 suivi d'un pluriel, dans la langue du site.
const PLURIEL_1 = /(?<![\d.,'’/-])\b1 (days|weeks|months|years|hours|minutes|fechas|días|dias|meses|años|semanas|horas|jours|semaines|ans|heures|Tage|Wochen|Monate|Jahre|Stunden|giorni|settimane|mesi|anni|ore|dagen|weken|maanden|jaren|dage|uger|måneder|dager|uker|dagar|veckor|månader)\b/;
// Nom technique montré au lecteur (« nonmachinable No ») : identifiant snake_case ou camelCase dans le texte visible.
const TECHNIQUE = /(?<![\p{L}\p{N}_@./:-])\p{Ll}+_[\p{Ll}\p{N}_]*[\p{Ll}\p{N}](?![\p{L}\p{N}@.-]*\.[a-z]{2,})(?![\p{L}\p{N}_-])/u; // snake_case seul : le camelCase attrape surtout des marques (senseFly, digiPortfolio)
const MARQUES = /^(iPhone|iPad|iPod|iOS|iCloud|iMac|eBay|macOS|watchOS|tvOS|iTunes|eToro|mySugr|youTube|bitcoin|eSIM|eID|ePrix|eVisa|eTA|eSignature|eFile|eFiling|mL|mmHg|mmol|kWh|kW|mAh|xAI|openAI|deVries|localStorage|sessionStorage|freeCodeCamp|JavaScript|TypeScript|PayPal|YouTube|LinkedIn|WhatsApp|GitHub|PowerPoint)$/;
const langue = (html) => ((html.match(/<html[^>]*\blang="([a-zA-Z]+)/) || [])[1] || '').toLowerCase();
// shortcut: ne lit que les îlots (astro-island) ; un simulateur rendu sans îlot n'est pas mesuré, à étendre si un site en souffre.
const ilots = (html) => texteVisible((html.match(/<astro-island[\s\S]*?<\/astro-island>/g) || []).join(' '));
function texteVisible(html) {
  return html.replace(/<(script|style|noscript|template)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
}

// Exécuté dans la page : outils communs (contraste sur le fond réellement peint, visibilité).
function outils() {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('details:not([open]) > :not(summary)'); };
  // Toute couleur CSS (rgb, oklch, oklab, color-mix de Tailwind v4…) passe par le canvas : lire les chiffres
  // d'« oklab(1 0 0 / .95) » comme du rgb donnait un fond noir (faux positif sur auspaycalculator, 2026-11-28).
  const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cx.canvas.width = cx.canvas.height = 1;
  const rgba = (s) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = 'rgba(0,0,0,0)'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1); const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data; return { r, g, b, a: a / 255 }; };
  const lum = ({ r, g, b }) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  // Fond peint derrière e : on remonte les ancêtres ; une image ou un dégradé rend la mesure impossible (null).
  const fond = (e) => {
    const couches = [];
    for (let x = e; x; x = x.parentElement) {
      const cs = getComputedStyle(x);
      // bandeau de la refonte (24 sites) : border-image en dégradé d'une seule couleur = fond uni, mesurable (fil d'Ariane gris sur rouge, canadanetpay)
      const uni = (g) => { if (g === 'none') return 'none'; const cl = g.match(/(?:rgba?|oklch|oklab|lab|lch|hsla?)\([^)]*\)|#[0-9a-f]{3,8}\b/gi) || []; return cl.length && /^linear-gradient/.test(g) && cl.every((k) => k === cl[0]) ? cl[0] : null; };
      const bi = uni(cs.borderImageSource), bg = uni(cs.backgroundImage);
      if (bi === null || bg === null) return null; // image ou vrai dégradé : non mesurable
      const c = rgba(bg !== 'none' ? bg : bi !== 'none' && rgba(cs.backgroundColor).a === 0 ? bi : cs.backgroundColor); if (c.a > 0) { couches.push(c); if (c.a >= 0.99) break; }
    }
    let f = { r: 255, g: 255, b: 255, a: 1 };
    for (const c of couches.reverse()) f = mix(c, f);
    return f;
  };
  const contraste = (e) => {
    const b = fond(e); if (!b) return 21;
    const c = mix(rgba(getComputedStyle(e).color), b);
    const [l1, l2] = [lum(c), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05);
  };
  const aTexte = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const nom = (e) => (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const sombre = (e) => { const b = fond(e); if (b) return lum(b) < 0.25; const t = rgba(getComputedStyle(e).color); return t.a > 0.5 ? lum(t) > 0.6 : null; }; // fond en border-image (usparcelrates) : texte clair ⇒ bandeau sombre
  window.__r = { vis, contraste, aTexte, nom, sombre, fond, rgba };
}

// Haut de page (en-tête, fil d'Ariane, bandeau du titre) : le CSS peut mentir sur le fond (image, dégradé, pseudo-élément,
// calque absolu posé derrière, border-image) ; on mesure donc toujours les pixels
// réellement affichés. Sans ça, tout texte posé sur un tel fond était sauté sans le dire (fil d'Ariane de canadanetpay).
async function controlePixels(page, analyse) {
  // remontée immédiate (scroll-behavior: smooth décalait la photo par rapport aux positions mesurées)
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' })); await page.waitForTimeout(150);
  const cibles = await page.evaluate(() => {
    const { vis, fond, rgba, nom } = window.__r;
    const h1 = document.querySelector('main h1') || document.querySelector('h1'); const bas = h1 ? h1.getBoundingClientRect().bottom + 250 : 500;
    return [...document.querySelectorAll('header *, nav *, main *, body > div *')].filter((e) => {
      if (!vis(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) return false;
      const r = e.getBoundingClientRect(); if (!(r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= Math.min(bas, innerHeight) && r.width > 8)) return false;
      const dessus = document.elementFromPoint(r.left + Math.min(r.width / 2, 20), r.top + r.height / 2); return !!dessus && (e.contains(dessus) || dessus.contains(e)); // vraiment au premier plan (pas un menu replié)
    }).slice(0, 80).map((e) => { const r = e.getBoundingClientRect(); const c = rgba(getComputedStyle(e).color); return { n: nom(e), x: r.left, y: r.top, w: r.width, h: r.height, c: [c.r, c.g, c.b] }; });
  });
  if (!cibles.length) return [];
  const png = (await page.screenshot({ animations: 'disabled' })).toString('base64');
  const iw = await page.evaluate(() => innerWidth); // la page d'analyse (about:blank, mobile) n'a pas la même largeur
  return analyse.evaluate(async ({ png, cibles, iw }) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
    const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((u, v) => v - u); return (x + 0.05) / (y + 0.05); };
    const k = im.width / iw || 1; const out = [];
    for (const t of cibles) {
      const d = cx.getImageData(Math.round(t.x * k), Math.round(t.y * k), Math.max(1, Math.round(t.w * k)), Math.max(1, Math.round(t.h * k))).data;
      // fond = couleur la plus fréquente parmi les pixels éloignés de la couleur du texte ; si presque tout le cadre a la
      // couleur du texte, le texte se confond avec son fond (un texte ne couvre jamais 90 % de sa boîte)
      const comptes = new Map(); let n = 0, proches = 0;
      for (let i = 0; i < d.length; i += 4) { n++; if (Math.abs(d[i] - t.c[0]) + Math.abs(d[i + 1] - t.c[1]) + Math.abs(d[i + 2] - t.c[2]) < 48) { proches++; continue; } const q = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4); comptes.set(q, (comptes.get(q) || 0) + 1); }
      let c; if (proches / n > 0.9) c = 1; else { const [top] = [...comptes.entries()].sort((a, b) => b[1] - a[1]); if (!top) continue; c = ratio(t.c, top[0].split(',').map((v) => v * 16 + 8)); } if (c < 3) out.push(`texte illisible (mesuré à l'écran) : « ${t.n} » (contraste ${c.toFixed(1)})`);
    }
    return [...new Set(out)].slice(0, 3);
  }, { png, cibles, iw });
}

function controlePage(large) {
  const { vis, contraste, aTexte, nom } = window.__r; const pb = [];
  // 3. En-tête et fil d'Ariane lisibles
  // un défaut par zone : un menu illisible ne doit pas masquer un fil d'Ariane illisible (canadanetpay)
  for (const [zone, sel] of [['l\'en-tête', 'header *'], ['le fil d\'Ariane', 'nav[aria-label*="riane" i] *, nav[aria-label*="readcrumb" i] *, [class*="breadcrumb" i] *']]) {
    for (const e of document.querySelectorAll(sel)) {
      if (!vis(e) || !aTexte(e) || (zone !== 'l\'en-tête' && e.closest('header'))) continue;
      const c = contraste(e); if (c < 3) { e.setAttribute('data-cr', pb.length); pb.push(`texte illisible dans ${zone} : « ${nom(e)} » (contraste ${c.toFixed(1)})`); break; }
    }
  }
  // 4. Graphique vide : barre (flex, 6 à 60 px de haut) dont tous les segments sont à largeur nulle
  for (const c of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(c); const r = c.getBoundingClientRect();
    if (!cs.display.includes('flex') || cs.flexDirection.startsWith('column') || r.width < 100 || r.height < 6 || r.height > 60 || !vis(c)) continue;
    const kids = [...c.children]; if (kids.length < 1) continue;
    const segs = kids.filter((k) => k.getAttribute('role') === 'img' || /segment|bar/i.test(k.className) || k.style.backgroundColor);
    if (segs.length && segs.length === kids.length && segs.every((k) => k.getBoundingClientRect().width < 2)) { pb.push(`graphique vide : ${segs.length} segment(s) de largeur nulle (« ${nom(segs[0]) || c.className.slice(0, 30)} »)`); break; }
  }
  // 5. Résultat vide
  for (const e of document.querySelectorAll('main *, body > div *')) {
    if (!vis(e) || !aTexte(e)) continue;
    const t = e.textContent.trim();
    if (/^(–|—|-|NaN|undefined|Infinity|\$?NaN|NaN ?€)$/.test(t) && parseFloat(getComputedStyle(e).fontSize) >= 20) { pb.push(`résultat vide : « ${t} » en gros à la place d'un chiffre`); break; }
  }
  // 6. Grand vide sous une colonne du simulateur (bureau)
  if (large) {
    for (const c of document.querySelectorAll('body *')) {
      if (!c.querySelector('input:not([type=hidden]), select')) continue;
      const cs = getComputedStyle(c); if (!(cs.display.includes('grid') || (cs.display.includes('flex') && !cs.flexDirection.startsWith('column')))) continue;
      const cols = [...c.children].filter(vis).filter((k) => k.getBoundingClientRect().width > 200);
      if (cols.length < 2) continue;
      const t0 = Math.round(cols[0].getBoundingClientRect().top);
      const rangee = cols.filter((k) => Math.abs(k.getBoundingClientRect().top - t0) < 12); if (rangee.length < 2) continue;
      const fin = (k) => { let m = k.getBoundingClientRect().top; for (const d of k.querySelectorAll('*')) { if (!vis(d)) continue; const r = d.getBoundingClientRect(); if (r.height < k.getBoundingClientRect().height - 2) m = Math.max(m, r.bottom); } return m; };
      // Collant pour de vrai : un ancêtre en overflow hidden/auto/scroll (avant la page) empêche sticky de coller (netindependant, 2026-11-28).
      const colle = (d) => { if (getComputedStyle(d).position !== 'sticky') return false; for (let x = d.parentElement; x && x !== document.body; x = x.parentElement) { if (/(hidden|auto|scroll)/.test(getComputedStyle(x).overflowY + getComputedStyle(x).overflowX)) return false; } return true; };
      const collant = (k) => [k, ...k.querySelectorAll('*')].some(colle);
      const fins = rangee.map(fin); const max = Math.max(...fins);
      const i = fins.findIndex((f, j) => max - f >= 250 && !collant(rangee[j]));
      if (i >= 0) { pb.push(`grand vide de ${Math.round(max - fins[i])} px sous une colonne du simulateur (l'autre colonne est bien plus haute)`); break; }
    }
    // 6 ter. Long texte à côté d'un grand vide (costoflivingusa, salaryafter, 2026-11-28) : paragraphe centré ou calé à
    // gauche, bien plus étroit que les cartes et le simulateur de la page, avec 200 px ou plus de vide à côté ; l'aligner sur
    // cette largeur (encadré sur deux colonnes, guide avec sommaire à droite). Écrans de 1 280 et 1 440 px.
    if (innerWidth <= 1500) {
      const zone = document.querySelector('main') || document.body;
      const larges = [...zone.querySelectorAll('*')].filter((e) => { if (!vis(e)) return false; const r = e.getBoundingClientRect(); return r.width > 400 && r.width < innerWidth * 0.9; });
      if (larges.length) {
        const g = Math.min(...larges.map((e) => e.getBoundingClientRect().left)), d = Math.max(...larges.map((e) => e.getBoundingClientRect().right));
        for (const t of zone.querySelectorAll('p, li')) {
          if (!vis(t) || t.textContent.trim().length < 250 || t.closest('footer, header, nav, aside, table')) continue;
          let r = t.getBoundingClientRect(); if (r.width >= 0.8 * (d - g) || r.width >= 900) continue;
          const cote = d - r.right >= 200 ? 'droite' : r.left - g >= 200 ? 'gauche' : null; if (!cote) continue;
          t.scrollIntoView({ block: 'center' }); r = t.getBoundingClientRect();
          const xs = cote === 'droite' ? [r.right + 60, (r.right + d) / 2, d - 30] : [g + 30, (g + r.left) / 2, r.left - 60];
          const vide = [r.top + 8, r.top + r.height / 2, r.bottom - 8].every((y) => xs.every((x) => { const e = document.elementFromPoint(x, y); return !e || e.contains(t) || e === document.body || e === document.documentElement; }));
          window.scrollTo(0, 0);
          if (vide) { t.setAttribute('data-cr', pb.length); pb.push(`long texte à côté d'un grand vide à ${cote} : ${Math.round(r.width)} px de large pour ${Math.round(d - g)} px de contenu (« ${t.textContent.trim().slice(0, 40)}… ») : l'aligner sur la largeur des blocs voisins`); break; }
        }
      }
    }
    // 6 bis. Colonne collante plus haute que l'écran (calcolalordonetto, 2026-11-28) : son bas (plus de 40 px) reste hors de vue tant que l'autre colonne défile
    for (const d of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(d); if (cs.position !== 'sticky' || !vis(d) || !d.parentElement) continue;
      let bloque = false; for (let x = d.parentElement; x && x !== document.body; x = x.parentElement) if (/(hidden|auto|scroll)/.test(getComputedStyle(x).overflowY + getComputedStyle(x).overflowX)) bloque = true;
      const h = d.getBoundingClientRect().height; const top = parseFloat(cs.top) || 0;
      if (!bloque && d.parentElement.getBoundingClientRect().height > h + 100 && h > innerHeight - top + 40) { pb.push(`colonne collante plus haute que l'écran (${Math.round(h)} px pour ${innerHeight} px) : n'activer sticky qu'au-delà d'une hauteur d'écran suffisante (min-height)`); break; }
    }
  }
  const zoneM = document.querySelector('main') || document.body;
  const feuilles = [...zoneM.querySelectorAll('*')].filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1) && !e.closest('header, footer, nav, [aria-hidden=true]'));
  const fondDe = (x) => { const b = getComputedStyle(x).backgroundColor; return b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent' ? b : null; };
  const derriere = (c) => { for (let x = c.parentElement; x; x = x.parentElement) { const f = fondDe(x); if (f) return f; } return 'rgb(255, 255, 255)'; };
  const opaque = (b) => b && !/rgba\([^)]*,\s*0?\.\d+\)|\/\s*0?\.\d+\)/.test(b);
  const encadre = (c) => { const cs = getComputedStyle(c); const rc = c.getBoundingClientRect(); const W = document.documentElement.clientWidth;
    if (rc.left <= 8 || rc.right >= W - 8 || rc.width < 160 || rc.height < 50) return false;
    { const m = cs.boxShadow.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px/); if (m && +m[4] >= 100) return false; }
    return (cs.borderLeftStyle !== 'none' && cs.borderLeftWidth !== '0px' && cs.borderRightStyle !== 'none' && cs.borderRightWidth !== '0px') || cs.boxShadow !== 'none' || (!!fondDe(c) && fondDe(c) !== derriere(c)); };
  const dansCarte = (e) => { for (let c = e.parentElement; c && c !== zoneM && c !== document.body; c = c.parentElement) if (encadre(c)) return true; return false; };
  const boiteT = (e) => { const rg = document.createRange(); rg.selectNodeContents(e); const r = rg.getBoundingClientRect(); return r.width ? r : null; };
  // 13. Texte quasi invisible dans le contenu (2026-11-28, tempodemain : jours « Blanc » blanc sur blanc) : contraste < 1,5
  for (const e of feuilles) { if (e.closest('button:disabled, [disabled], option') || parseFloat(getComputedStyle(e).opacity) === 0) continue;
    { let mel = false; for (let x = e; x && x !== document.body; x = x.parentElement) { const cx = getComputedStyle(x); if (cx.mixBlendMode !== 'normal' || cx.backgroundImage !== 'none') mel = true; if (opaque(fondDe(x))) break; } if (mel) continue; } /* texte inversé (mix-blend) : contraste réel non mesurable */
    const c = contraste(e); if (c < 1.5) { e.setAttribute('data-cr', pb.length); pb.push(`texte quasi invisible : « ${nom(e)} » (contraste ${c.toFixed(1)})`); break; } }
  // 14. Contenu collé au bord d'une carte (2026-11-28, tempodemain /historique-tempo/) : texte à moins de 4 px du bord
  // gauche ou droit d'un bloc encadré ou coloré
  { const fond = (x) => { const b = getComputedStyle(x).backgroundColor; return b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent' ? b : null; };
    let vu = !large; // ordinateur seulement : sur mobile, les blocs pleine largeur faussent la mesure
    for (const e of feuilles) {
      if (vu || e.closest('button, a, label, input, select, td, th, li, [role=img], svg')) continue;
      const r = boiteT(e); if (!r || r.width < 30) continue;
      for (let c = e.parentElement; c && c !== zoneM; c = c.parentElement) {
        if (!encadre(c)) continue; const rc = c.getBoundingClientRect();
        if (r.left - rc.left < 4 || rc.right - r.right < 4 && r.right - r.left > rc.width * 0.5) { e.setAttribute('data-cr', pb.length); pb.push(`contenu collé au bord d'un bloc encadré : « ${nom(e)} » (marge intérieure manquante)`); vu = true; }
        break;
      }
    }
  }
  // 15. Bords décalés (2026-11-28, globalfinancepro /fr/comparatif-banques/, calendarionit) : titre, intertitres et
  // grille du contenu calés à 8-80 px du bord du logo ou de la fin du menu (même grille attendue)
  if (large) {
    const hd = document.querySelector('header'); const marque = hd && [...hd.querySelectorAll('a, img, svg')].find((x) => vis(x) && x.getBoundingClientRect().width > 20);
    const menu = hd && [...hd.querySelectorAll('a, button')].filter((x) => vis(x) && x.getBoundingClientRect().width > 10).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
    if (marque) {
      const G = marque.getBoundingClientRect().left, D = menu ? menu.getBoundingClientRect().right : null;
      const centre = (r) => Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 30;
      const blocs = [...zoneM.querySelectorAll('h1, h2')].filter(vis).map((h) => ({ e: h, r: boiteT(h), b: h.getBoundingClientRect() })).filter((x) => x.r && !centre(x.r) && !x.e.closest('aside, li, td') && !dansCarte(x.e));
      const larges = [...zoneM.querySelectorAll('*')].filter((x) => { if (!vis(x)) return false; const r = x.getBoundingClientRect(); return r.width > 400 && r.width < innerWidth * 0.9; });
      const g = larges.length ? Math.min(...larges.map((x) => x.getBoundingClientRect().left)) : null, d = larges.length ? Math.max(...larges.map((x) => x.getBoundingClientRect().right)) : null;
      const ecart = (a, b) => { const v = Math.abs(a - b); return v >= 12 && v <= 80; };
      const h = blocs.find((x) => ecart(x.b.left, G) && (g === null || ecart(x.b.left, g)));
      const gauche = g !== null && ecart(g, G) && !larges.some((x) => Math.abs(x.getBoundingClientRect().left - G) < 4);
      const droite = D && d !== null && ecart(d, D) && !larges.some((x) => Math.abs(x.getBoundingClientRect().right - D) < 4);
      if (h) { h.e.setAttribute('data-cr', pb.length); pb.push(`bord gauche décalé : « ${nom(h.e)} » à ${Math.round(h.b.left - G)} px du bord du logo (même grille attendue)`); }
      else if (gauche) { larges.find((x) => x.getBoundingClientRect().left === g).setAttribute('data-cr', pb.length); pb.push(`contenu décalé : grille à ${Math.round(g - G)} px du bord du logo`); }
      else if (droite) { larges.find((x) => x.getBoundingClientRect().right === d).setAttribute('data-cr', pb.length); pb.push(`contenu décalé à droite : grille à ${Math.round(d - D)} px de la fin du menu`); }
    }
  }
  // 16. Outil trop bas sur mobile (2026-11-28, costoflivingusa : premier champ à 1 157 px) : le simulateur commence
  // dans le premier écran et demi
  if (!large && innerWidth < 500) {
    const ctl = [...zoneM.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, [role=combobox]')].filter(vis);
    const y = (x) => x.getBoundingClientRect().top + scrollY;
    const premier = ctl.find((c, i) => ctl.some((k, j) => j !== i && Math.abs(y(k) - y(c)) < 500) && !c.closest('form[role=search], [role=search]') && c.type !== 'search');
    if (premier && y(premier) > innerHeight * 1.3) premier.setAttribute('data-cr', pb.length); if (premier && y(premier) > innerHeight * 1.3) pb.push(`simulateur trop bas sur mobile : premier champ à ${Math.round(y(premier))} px (écran de ${innerHeight} px) ; l'intro passe après l'outil`);
  }
  // 12. Texte décalé dans le bandeau du titre (salaryafter, 2026-11-28 : « Updated 31 October 2026 » ni centré comme le
  // titre ni calé sur un bord). Blocs posés autour du titre, dans sa colonne (frères du titre et de ses ancêtres jusqu'au
  // bandeau ; cartes, formulaires et code exclus) : centrés sur l'axe du titre ou calés sur un bord du titre ou du contenu.
  {
    const h1b = [...document.querySelectorAll('h1')].find(vis);
    const boite = (e) => { const rg = document.createRange(); rg.selectNodeContents(e); const r = rg.getBoundingClientRect(); return r.width ? r : null; };
    const t1 = h1b && boite(h1b);
    const zone = document.querySelector('main') || document.body;
    const ls = [...zone.querySelectorAll('*')].filter((e) => { if (!vis(e)) return false; const r = e.getBoundingClientRect(); return r.width > 400 && r.width < innerWidth * 0.9; });
    if (t1 && ls.length) {
      const g = Math.min(...ls.map((e) => e.getBoundingClientRect().left)), d = Math.max(...ls.map((e) => e.getBoundingClientRect().right));
      const cx = (t1.left + t1.right) / 2; const bords = [t1.left, t1.right, g, d];
      // bords de la grille du site : logo et fin du menu dans l'en-tête
      for (const e of document.querySelectorAll('header *')) { if (!vis(e) || !aTexte(e) && !e.querySelector('img, svg')) continue; const r = e.getBoundingClientRect(); if (r.width > 20) bords.push(r.left, r.right); }
      const carte = (e) => { for (const x of [e, ...e.querySelectorAll('*')]) { const cs = getComputedStyle(x); if (cs.borderTopWidth !== '0px' && cs.borderTopStyle !== 'none' && x.getBoundingClientRect().height > 30) return true; if (cs.boxShadow !== 'none' && x.getBoundingClientRect().height > 30) return true; } return !!e.querySelector('input, select, textarea, button, pre, code, table, img, svg, canvas, iframe'); };
      const blocs = []; let x = h1b;
      while (x.parentElement && x.parentElement !== document.body) {
        for (const f of x.parentElement.children) if (f !== x && vis(f) && f.tagName !== 'NAV' && !f.matches('header, footer, nav, ol, ul, [aria-label*="readcrumb" i], [aria-label*="riane" i]')) blocs.push(f);
        x = x.parentElement; if (x.getBoundingClientRect().width >= innerWidth * 0.9 || x.matches('header, main, section, [data-bandeau], .bandeau')) break;
      }
      for (const f of blocs) {
        if (carte(f) || !f.textContent.trim() || f.querySelector('h1')) continue;
        const r = boite(f); if (!r || r.width < 40 || r.top > t1.bottom + 260) continue;
        if (r.right < t1.left - 20 || r.left > t1.right + 20) continue; // autre colonne du bandeau
        const centre = Math.abs((r.left + r.right) / 2 - cx) < 14;
        const cale = bords.some((b) => Math.abs(r.left - b) < 14 || Math.abs(r.right - b) < 14);
        if (!centre && !cale) { f.setAttribute('data-cr', pb.length); pb.push(`texte décalé dans le bandeau : « ${f.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)} » ni centré comme le titre ni calé sur un bord`); break; }
      }
    }
  }
  // 8. Bandeau : H1 sur fond sombre ? (comparé à l'accueil côté Node) ; fil d'Ariane posé hors du bandeau (ruban clair)
  const h1 = [...document.querySelectorAll('h1')].find(vis);
  const h1Sombre = h1 ? window.__r.sombre(h1) : null;
  // le nom du fil d'Ariane suit la langue du site (« Brødsmulesti », « Brotkrümel »…) : on prend aussi tout <nav> hors en-tête à liste ordonnée
  const fil = [...document.querySelectorAll('nav[aria-label*="riane" i], nav[aria-label*="readcrumb" i], [class*="breadcrumb" i], nav:has(> ol)')].find((e) => vis(e) && !e.closest('header > nav, footer'));
  if (h1 && fil && h1Sombre === true && window.__r.sombre(fil) === false && fil.getBoundingClientRect().bottom <= h1.getBoundingClientRect().top + 2)
    pb.push('fil d\'Ariane hors du bandeau : ruban clair entre l\'en-tête et le bandeau du titre');
  // 9. Couture (un écart de quelques px laisse aussi un trait visible, testcentrepassrates) : deux blocs du bandeau peints jusqu'aux bords (box-shadow d'étalement) collés l'un sous l'autre
  { const etales = [...document.querySelectorAll('body *')].filter((e) => { const cs = getComputedStyle(e); if (cs.boxShadow === 'none' || !vis(e)) return false; const m = cs.boxShadow.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px/); return m && +m[4] >= 100 && window.__r.sombre(e) === true; });
    for (const a of etales) for (const b of etales) { if (a === b || a.contains(b) || b.contains(a)) continue; const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      if (Math.abs(ra.bottom - rb.top) <= 8 && Math.abs(ra.left - rb.left) < 4) { pb.push('couture dans le bandeau : deux blocs peints jusqu\'aux bords collés l\'un sous l\'autre (un seul conteneur pour tout le bandeau)'); break; } } }
  // 10. Tableau coupé sur mobile sans indice de défilement
  if (!large) for (const t of document.querySelectorAll('table')) { if (!vis(t)) continue; const c = t.parentElement; if (t.scrollWidth > c.clientWidth + 8 && /(auto|scroll)/.test(getComputedStyle(c).overflowX) && !c.closest('[data-indice-defilement]') && !c.parentElement.querySelector('[data-indice-defilement]')) { pb.push('tableau plus large que l\'écran sans indice de défilement (« → faites glisser ») : ' + nom(t.querySelector('th,td') || t)); break; } }
  // 11. Liste native <datalist> sur une saisie libre (2026-11-28) : combobox maison attendu
  { const dl = [...document.querySelectorAll('input[list]')].find(vis); if (dl) pb.push('liste <datalist> native sur « ' + nom(dl) + ' » : remplacer par une liste de choix maison sous le champ'); }
  // 7. Choix ou valeur coupés
  const cv = document.createElement('canvas').getContext('2d');
  for (const s of document.querySelectorAll('select')) {
    if (!vis(s) || s.multiple || s.size > 1) continue;
    // toutes les options, pas seulement celle par défaut : une fois choisie, une option longue s'affiche coupée (2026-11-28)
    const cs = getComputedStyle(s); cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const utile = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (cs.appearance === 'none' ? 0 : 20);
    const o = [...s.options].find((x) => x.text.trim() && cv.measureText(x.text.trim().replace(/\s+/g, ' ')).width > utile + 1);
    if (o) { pb.push(`choix coupé dans une liste${o.index === s.selectedIndex ? '' : ' (une fois choisi)'} : « ${o.text.trim().slice(0, 40)} »`); break; }
  }
  for (const i of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=range]):not([type=date])')) {
    if (!vis(i) || !(i.value || '').trim()) continue;
    if (i.scrollWidth > i.clientWidth + 1) { pb.push(`valeur coupée dans un champ : « ${i.value.slice(0, 20)} »`); break; }
  }
  return { pb, h1Sombre };
}

// 2. Menus ouverts : chaque déclencheur de l'en-tête, survolé puis cliqué ; les liens apparus doivent être lisibles.
async function controleMenus(page, mobile) {
  const pb = [];
  const declencheurs = mobile
    ? await page.$$('header button[aria-controls], header button[aria-label*="menu" i], header summary, header details > summary')
    : await page.$$('header nav button, header nav summary, header nav [aria-haspopup], header nav .group > a, header nav .group > span');
  for (const d of declencheurs.slice(0, 8)) {
    if (!(await d.isVisible().catch(() => false))) continue;
    const avant = await page.evaluate(() => [...document.querySelectorAll('header a, [role=menu] a, #mobile-menu a')].filter(window.__r.vis).length);
    const lib = (await d.textContent().catch(() => '') || '').trim().slice(0, 30) || '☰';
    if (!mobile) await d.hover().catch(() => {});
    await page.waitForTimeout(250);
    let ouvert = await page.evaluate((n) => [...document.querySelectorAll('header a, [role=menu] a, #mobile-menu a')].filter(window.__r.vis).length > n, avant);
    if (!ouvert || mobile) { await d.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300); }
    const mauvais = await page.evaluate(() => {
      for (const a of document.querySelectorAll('header a, [role=menu] a, #mobile-menu a, header [role=menuitem]')) { if (a.closest('footer')) continue;
        if (!window.__r.vis(a)) continue;
        for (const e of [a, ...a.querySelectorAll('*')]) {
          if (!window.__r.aTexte(e)) continue;
          const c = window.__r.contraste(e); if (c < 3) return `« ${window.__r.nom(e)} » (contraste ${c.toFixed(1)})`;
        }
      }
      return null;
    });
    if (mauvais) { pb.push(`menu « ${lib} » ouvert illisible : ${mauvais}`); break; }
    const souci = await d.evaluate((el) => {
      for (const e of [el, ...el.querySelectorAll('*')]) if (window.__r.vis(e) && window.__r.aTexte(e)) { const c = window.__r.contraste(e); if (c < 3) return `bouton du menu ouvert illisible (contraste ${c.toFixed(1)})`; }
      const liens = [...document.querySelectorAll('header a, [role=menu] a, #mobile-menu a')].filter(window.__r.vis);
      const bas = liens.filter((a) => a.getBoundingClientRect().bottom > Math.min(innerHeight, 720) + 2); // un portable affiche ≈ 720 px sous les barres du navigateur
      if (bas.length) { let x = bas[0].parentElement, defile = false; for (; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflowY; if ((o === 'auto' || o === 'scroll') && x.scrollHeight > x.clientHeight) { defile = true; break; } } if (!defile) return `menu plus haut que 720 px (écran de portable) : ${bas.length} lien(s) hors de vue (« ${window.__r.nom(bas[0])} »), ni défilement ni colonnes`; }
      return null;
    });
    if (souci) { pb.push(`menu « ${lib} » : ${souci}`); break; }
    await page.keyboard.press('Escape').catch(() => {}); await page.mouse.move(5, 600); await page.waitForTimeout(150);
    if (mobile) break;
  }
  return pb;
}

const live = /^https?:\/\//.test(arg);
let base, server;
if (live) base = arg.replace(/\/$/, ''); else ({ base, server } = await serve(arg));
const toutes = await sitemapUrls(base);
if (!toutes.length) { console.error('check-rendu : sitemap vide ou introuvable — un contrôle sans page a échoué'); process.exit(2); }

const fautes = [];
// Source (dossier local) : entité HTML dans une chaîne JS, affichée en clair même dans un bloc qui n'apparaît qu'après saisie
if (!arg.startsWith('http') && existsSync(join(resolve(arg), 'src'))) {
  const { readdirSync, readFileSync } = await import('node:fs');
  const tour = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name === 'node_modules' ? [] : e.isDirectory() ? tour(join(d, e.name)) : /\.(tsx|jsx|ts|js)$/.test(e.name) ? [join(d, e.name)] : []);
  for (const f of tour(join(resolve(arg), 'src'))) readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    if (/innerHTML|set:html|dangerouslySetInnerHTML/.test(l)) return;
    const m = l.match(/(?<=(?:[(,?:\[{+]|=>|return|\s=)\s*)(['"`])(?:(?!\1).)*?&(?:lt|gt|le|ge|nbsp|euro|times|ndash|mdash|hellip|rarr|larr|laquo|raquo|[a-z](?:acute|grave|circ|uml));(?:(?!\1).)*?\1/);
    if (m && !/<[a-zA-Z\/]/.test(m[0]) && !/^.&[a-z]+;.$/.test(m[0]) && !/generated/.test(f)) fautes.push(`${f.replace(resolve(arg) + '/', '')}:${i + 1} : entité HTML dans une chaîne JS, affichée en clair (« ${m[0].slice(0, 50)} ») : écrire le caractère`);
  });
}
const langueSite = langue(await (await fetch(base + '/').catch(() => null))?.text?.() || '');
// 1. Mots internes, langue des simulateurs, entités : toutes les pages
for (const u of toutes) {
  const r = await fetch(u).catch(() => null); if (!r || !r.ok) continue;
  const html = await r.text(); const p = u.replace(base, '') || '/';
  const t = texteVisible(html); const m = t.match(INTERNE) || t.match(INTERNE_CASSE);
  if (m) fautes.push(`${p} : mot interne visible « ${m[0]} »`);
  const tsc = texteVisible(html.replace(/<(code|pre|kbd|samp)[\s\S]*?<\/\1>/gi, ' '));
  const pl = tsc.match(PLURIEL_1); if (pl) fautes.push(`${p} : singulier oublié « ${pl[0]} » (le gabarit doit traiter 1 à part)`);
  for (const m of tsc.matchAll(new RegExp(TECHNIQUE.source, 'gu'))) if (!MARQUES.test(m[0])) { fautes.push(`${p} : nom technique visible « ${m[0]} » (libellé lisible attendu)`); break; }
  const e = t.match(ENTITE); if (e) fautes.push(`${p} : entité HTML affichée en clair « ${e[0].replace('&amp;', '&')} » (écrire le caractère dans la chaîne)`);
  if (langueSite && langueSite !== 'en' && langue(html) === 'en') {
    const il = ilots(html); const n = (il.match(MOTS[langueSite] || /$^/g) || []).length;
    if (n >= 6) fautes.push(`${p} : simulateur de la page anglaise resté en « ${langueSite} » (${n} mots, ex. « ${il.match(MOTS[langueSite])[0]} ») : passer lang au composant et traduire ses libellés`);
    const f = il.match(FORMAT_LOCAL); if (f) fautes.push(`${p} : nombre au format local sur la page anglaise « ${f[0]} » (formateurs liés à la langue de la page)`);
  }
}
// Accueil + une page par rubrique
// Par rubrique (premier segment, ou deux si le premier est une langue) : sa page d'entrée, puis une page de détail
// (salaryafter, 2026-11-28 : 12 pages /hourly/<montant>/ regardées, jamais /salary/).
const choix = [base + '/']; const parRub = new Map();
for (const u of toutes) {
  const segs = u.replace(base, '').split('/').filter(Boolean); if (!segs.length) continue;
  const n = /^[a-z]{2}$/.test(segs[0]) && segs.length > 1 ? 2 : 1; const cle = segs.slice(0, n).join('/');
  if (!parRub.has(cle)) parRub.set(cle, []); parRub.get(cle).push({ u, prof: segs.length - n });
}
const entrees = [], details = [];
for (const l of parRub.values()) { l.sort((a, b) => a.prof - b.prof || a.u.length - b.u.length); entrees.push(l[0].u); const dt = l.find((x) => x.prof > 0 && x.u !== l[0].u); if (dt) details.push(dt.u); }
for (const u of [...entrees, ...details]) { if (choix.length >= NB + 1) break; if (!choix.includes(u)) choix.push(u); }
{ const ap = toutes.find((u) => /\/(about|a-propos|uber-uns|ueber-uns|om-oss|om-os|chi-siamo|sobre|over-ons|o-nas|quienes-somos)\/?$/i.test(u));
  if (ap && !choix.includes(ap)) choix.push(ap); }
const browser = await chromium.launch();
const accueilSombre = {};
for (const [w, h] of [[390, 844], [1280, 900], [1440, 900], [1920, 1080]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, colorScheme: 'light' });
  const page = await ctx.newPage(); let errJs = []; const analyse = await ctx.newPage();
  page.on('pageerror', (e) => errJs.push(String(e.message || e).slice(0, 100)));
  for (const [n, u] of choix.entries()) {
    errJs = [];
    try {
      await page.goto(u, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(500);
      await page.evaluate(outils);
      const { pb, h1Sombre } = await page.evaluate(controlePage, w >= 1280);
      pb.push(...await controlePixels(page, analyse));
      if (n === 0) accueilSombre[w] = h1Sombre;
      else if (accueilSombre[w] === true && h1Sombre === false) pb.push('page intérieure sans le bandeau de l\'accueil : titre sur fond clair (la charte ne vise que l\'accueil)');
      if (n === 0 && (w === 390 || w === 1440)) pb.push(...await controleMenus(page, w === 390));
      if (errJs.length) pb.push(`erreur JavaScript à l'ouverture : ${errJs[0]}`);
      for (const p of pb) fautes.push(`${u.replace(base, '') || '/'} à ${w} px : ${p}`);
      // CR_CAPTURE=<dossier> : photo de chaque élément fautif, encadré en rouge, pour juger à l'œil
      if (process.env.CR_CAPTURE && pb.length) for (const el of await page.$$('[data-cr]')) {
        const i = await el.getAttribute('data-cr'); await el.evaluate((x) => { x.style.outline = '3px solid red'; x.scrollIntoView({ block: 'center' }); });
        const bb = await el.boundingBox(); if (!bb) continue; const vp = page.viewportSize();
        const clip = { x: 0, y: Math.max(0, bb.y - 200), width: vp.width, height: Math.min(vp.height, bb.height + 400) };
        const nomf = (u.replace(base, '') || '/').replace(/[^a-z0-9]+/gi, '_');
        await page.screenshot({ path: `${process.env.CR_CAPTURE}/${nomf}-${w}-${i}.png`, clip }).catch(() => {});
      }
    } catch (e) { fautes.push(`${u.replace(base, '') || '/'} à ${w} px : page non chargée (${String(e).slice(0, 80)})`); }
  }
  await ctx.close();
}
await browser.close(); server?.close();
const uniques = [...new Set(fautes)];
console.log(`check-rendu : ${toutes.length} page(s) lues pour les mots internes, ${choix.length} page(s) × 4 largeurs regardées, ${uniques.length} défaut(s)`);
for (const f of uniques) console.log('  - ' + f);
process.exit(uniques.length ? 1 : 0);
