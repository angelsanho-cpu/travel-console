/* 시각 고정·흔들기 — node -r 로 미리 불러 쓴다(test_all.js가 자동으로 붙임).
   TC_NOW=ISO 시각이면 Node와 브라우저의 "지금"을 그 시각으로 옮긴다(시계는 그대로 흐른다).
   TC_SHIFT_DAYS=N 이면 거기서 N일 더 뒤로 옮긴다.
   목적: "오늘 날짜" 때문에 언젠가 저절로 깨질 테스트를 미리 찾는다.
   TZ는 test_all.js가 환경변수(TZ)와 브라우저 timezoneId 둘 다에 넣는다. */
'use strict';
const days = Number(process.env.TC_SHIFT_DAYS || 0);
const tz = process.env.TC_TZ || '';
const pin = process.env.TC_NOW ? Date.parse(process.env.TC_NOW) : NaN;
if (process.env.TC_NOW && isNaN(pin)) throw new Error('TC_NOW를 읽을 수 없습니다: ' + process.env.TC_NOW);
if (!days && !tz && isNaN(pin)) return;
const OFF = (isNaN(pin) ? 0 : pin - Date.now()) + days * 864e5;

if (OFF) {
  const RealDate = Date;
  class ShiftDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(RealDate.now() + OFF); else super(...a); }
    static now() { return RealDate.now() + OFF; }
  }
  global.Date = ShiftDate;
}

const INIT = OFF ? `(() => { const OFF = ${OFF}; const R = Date;
  function D(...a) { if (!new.target) return new R(R.now() + OFF).toString(); return a.length ? new R(...a) : new R(R.now() + OFF); }
  D.prototype = R.prototype; D.now = () => R.now() + OFF; D.parse = R.parse; D.UTC = R.UTC;
  Object.defineProperty(D.prototype, 'constructor', { value: D });
  globalThis.Date = D; })();` : '';

function patchBrowser(b) {
  const orig = b.newContext.bind(b);
  b.newContext = async (opts = {}) => {
    const o = Object.assign({}, opts);
    if (tz) o.timezoneId = tz;
    const c = await orig(o);
    if (INIT) await c.addInitScript(INIT);
    return c;
  };
  b.newPage = async (opts) => { const c = await b.newContext(opts); const p = await c.newPage(); return p; };
  return b;
}

const Module = require('module');
const origLoad = Module._load;
Module._load = function (req, ...rest) {
  const m = origLoad.call(this, req, ...rest);
  if ((req === 'playwright' || req === 'playwright-core') && m && m.chromium && !m.__tcShift) {
    m.__tcShift = true;
    for (const k of ['chromium', 'firefox', 'webkit']) {
      const t = m[k]; if (!t) continue;
      const L = t.launch.bind(t);
      t.launch = async (...a) => patchBrowser(await L(...a));
      if (t.launchPersistentContext) {
        const P = t.launchPersistentContext.bind(t);
        t.launchPersistentContext = async (dir, opts = {}) => {
          const o = Object.assign({}, opts); if (tz) o.timezoneId = tz;
          const c = await P(dir, o); if (INIT) await c.addInitScript(INIT); return c;
        };
      }
    }
  }
  return m;
};
