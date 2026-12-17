const $ = id => document.getElementById(id);
const textEl = $('text'), issuesEl = $('issues'), statusEl = $('status');
let issues = [];
let dictPromise = null;

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

// ---------- Vietinis žodynas (be interneto) ----------
function loadDict() {
  if (!dictPromise) {
    dictPromise = (async () => {
      const get = async name => {
        const r = await fetch(name);
        if (!r.ok) throw new Error('Nerastas failas ' + name);
        return r.arrayBuffer();
      };
      const [affBuf, dicBuf] = await Promise.all([get('lt.aff'), get('lt.dic')]);
      const head = new TextDecoder('latin1').decode(affBuf.slice(0, 2000));
      const m = head.match(/^\s*SET\s+(\S+)/m);
      let dec;
      try { dec = new TextDecoder(m ? m[1] : 'utf-8'); }
      catch (e) { dec = new TextDecoder('utf-8'); }
      return new Typo('lt_LT', dec.decode(affBuf), dec.decode(dicBuf), { platform: 'any' });
    })();
    dictPromise.catch(() => { dictPromise = null; });
  }
  return dictPromise;
}

async function localCheck(text) {
  const d = await loadDict();
  const out = [];
  const re = /\p{L}+(?:[-'’]\p{L}+)*/gu;
  let m, n = 0;
  while ((m = re.exec(text))) {
    const w = m[0];
    if (w.length < 2 || d.check(w)) continue;
    let s = [];
    if (n < 15) { try { s = d.suggest(w, 3); } catch (e) {} }
    n++;
    out.push({ offset: m.index, length: w.length, word: w, message: 'Galima rašybos klaida', replacements: s });
  }
  return out;
}

// ---------- LanguageTool (su internetu) ----------
async function ltCheck(text) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ text, language: 'lt' }),
      signal: ctrl.signal
    });
    if (!r.ok) throw new Error('LanguageTool ' + r.status);
    const j = await r.json();
    return j.matches.map(m => ({
      offset: m.offset,
      length: m.length,
      word: text.substr(m.offset, m.length),
      message: m.message,
      replacements: m.replacements.slice(0, 3).map(x => x.value)
    }));
  } finally { clearTimeout(t); }
}

// ---------- Rodymas ir taisymas ----------
function render() {
  issuesEl.innerHTML = '';
  if (!issues.length) {
    const li = document.createElement('li');
    li.textContent = 'Klaidų nerasta.';
    issuesEl.appendChild(li);
    return;
  }
  issues.forEach((is, i) => {
    const li = document.createElement('li');
    const w = document.createElement('span');
    w.className = 'w';
    w.textContent = is.word;
    const m = document.createElement('span');
    m.className = 'm';
    m.textContent = is.message;
    li.append(w, m);
    if (is.replacements.length) {
      is.replacements.forEach(rep => {
        const b = document.createElement('button');
        b.textContent = rep;
        b.onclick = () => apply(i, rep);
        li.appendChild(b);
      });
    } else {
      const s = document.createElement('span');
      s.className = 'm';
      s.textContent = 'Pasiūlymų nėra.';
      li.appendChild(s);
    }
    issuesEl.appendChild(li);
  });
}

function apply(idx, rep) {
  const is = issues[idx];
  const t = textEl.value;
  textEl.value = t.slice(0, is.offset) + rep + t.slice(is.offset + is.length);
  const delta = rep.length - is.length;
  issues.splice(idx, 1);
  issues.forEach(x => { if (x.offset > is.offset) x.offset += delta; });
  render();
}

function fixAll() {
  for (let i = issues.length - 1; i >= 0; i--) {
    if (issues[i].replacements.length) apply(i, issues[i].replacements[0]);
  }
}

async function run() {
  const text = textEl.value;
  if (!text.trim()) return;
  statusEl.textContent = 'Tikrinama...';
  try {
    issues = await ltCheck(text);
    statusEl.textContent = 'Patikrinta internetu (LanguageTool).';
  } catch (e) {
    statusEl.textContent = 'Internetas nepasiekiamas. Kraunamas žodynas (gali užtrukti)...';
    try {
      issues = await localCheck(text);
      statusEl.textContent = 'Patikrinta vietiniu žodynu (tik rašyba).';
    } catch (e2) {
      statusEl.textContent = 'Klaida: ' + e2.message;
      return;
    }
  }
  render();
}

$('check').onclick = run;
$('fixall').onclick = fixAll;
