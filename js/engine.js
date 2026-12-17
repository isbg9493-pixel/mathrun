// 수학 엔진(wonri-engine) 다리 — 문제는 여기서만 가져온다. 이 앱은 문제를 만들지 않는다.
import { ENGINE_URLS } from './config.js';

let E = null, base = '';

export async function loadEngine() {
  if (E) return E;
  let last = null;
  for (const url of ENGINE_URLS) {
    try {
      const m = await import(url + 'index.js');
      await m.init();
      E = m; base = url;
      for (const css of ['render/q.css']) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url + css; document.head.appendChild(l);
      }
      return E;
    } catch (e) { last = e; console.warn('[engine]', url, e); }
  }
  throw last || new Error('ENGINE');
}
export const engineBase = () => base;

// 학년의 단원 목록 → [{id, title, term, n(드릴 수)}]
export async function units(grade) {
  const g = await E.listUnits(grade);
  const out = [];
  for (const term of Object.keys(g.terms || {})) {
    for (const u of g.terms[term]) {
      if (!u.drill || !(u.drill.types || []).length) continue;
      out.push({ id: u.id, title: u.title, term: +term, tool: u.tool, termName: (g.termNames || {})[term] || term + '학기' });
    }
  }
  return out;
}

// 오늘의 드릴 10문제 — 같은 날·학생·회차면 같은 문제, 다시 달리면 회차가 올라 새 문제
export async function drill(unitId, sid, round) {
  const seed = E.daySeed(unitId, { sid: sid || 'guest', round: round || 0 });
  const qs = await E.drillSet(unitId, { seed });
  return (qs || []).filter((q) => q && Array.isArray(q.options) && q.options.length >= 2);
}

export const check = (q, v) => E.checkAnswer(q, v);
export const pretty = (el) => { try { E.prettyFrac(el); } catch (e) {} };
