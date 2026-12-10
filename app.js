const conj = 'kad|nes|bet|tačiau|kadangi|nors|jeigu|jei|kuris|kuri|kurį|kurio|kuriam|kurie|kurios|kuriuos|kuriuose';

function fixText(t) {
  const log = [];
  const rx = (re, f, why) => {
    t = t.replace(re, (...a) => {
      const r = f(...a);
      if (r !== a[0]) log.push([a[0], r, typeof why === 'function' ? why(...a) : why]);
      return r;
    });
  };
  rx(/[ \t]{2,}/g, () => ' ', 'Dvigubas tarpas');
  rx(/[ \t]+([,.;:!?])/g, (m, p) => p, 'Tarpas prieš skyrybos ženklą');
  rx(/([,;:!?])(?=\p{L})/gu, (m, p) => p + ' ', 'Trūksta tarpo po ženklo');
  rx(/(\.)(?=\p{Lu}\p{Ll})/gu, () => '. ', 'Trūksta tarpo po taško');
  rx(new RegExp(`(?<=\\p{L}) (${conj})(?!\\p{L})`, 'gu'),
     (m, w) => ', ' + w, (m, w) => `Kablelis prieš „${w}“`);
  rx(/([.!?]\s+)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase(), 'Sakinys turi prasidėti didžiąja');
  rx(/"([^"\n]+)"/g, (m, s) => `„${s}“`, 'Lietuviškos kabutės');
  rx(/ - /g, () => ' – ', 'Brūkšnys vietoj defiso');

  t = t.trim().replace(/\n{3,}/g, '\n\n').replace(/^[-*] /gm, '• ');
  if (t) t = t[0].toUpperCase() + t.slice(1);
  return { text: t, log };
}

let typo = null;
const $ = id => document.getElementById(id);

async function init() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  const [aff, dic] = await Promise.all([
    fetch('lt_LT.aff').then(r => r.text()),
    fetch('lt_LT.dic').then(r => r.text()),
  ]);
  typo = new Typo('lt_LT', aff, dic, { platform: 'any' });
  $('go').disabled = false;
  $('go').textContent = 'Taisyti ir išdėstyti';
}

$('go').onclick = () => {
  const { text, log } = fixText($('in').value);
  $('out').textContent = text;
  const ul = $('log'); ul.innerHTML = '';
  const add = s => { const li = document.createElement('li'); li.textContent = s; ul.appendChild(li); };
  log.forEach(([a, b, why]) => add(`${a.trim()} → ${b.trim()} (${why})`));
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const w = m[0];
    if (w.length > 2 && !typo.check(w)) {
      const s = typo.suggest(w, 3);
      add(`Galima klaida: ${w} → ${s.length ? s.join(', ') : 'pasiūlymų nėra'}`);
    }
  }
};

init().catch(e => { $('go').textContent = 'Klaida: ' + e.message; });
