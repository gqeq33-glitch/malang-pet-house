'use strict';
// 나라 요약(방 주인이 보내 손님에게 전달) 검사: 필드마다 정한 규칙만 받는 재귀 허용 목록.
// 게임의 nationSnapshot()이 만드는 모양과 같다: { v, name, flag:{c,e}, residents[], rooms[], placed[[종류, 섬, x, z, 방향]] }
const { LIMITS } = require('./protocol');

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ITEMS = ['tile', 'path', 'brick', 'fence', 'tree', 'bush', 'flower', 'lamp', 'hut'];
const int = (lo, hi) => ({ int: [lo, hi] });
const str = (re, max) => ({ str: re, max });
const arr = (of, max) => ({ arr: of, max });
const tup = (...items) => ({ tup: items });
const obj = fields => ({ obj: fields });
const oneOf = list => ({ oneOf: list });

const SCHEMA = obj({
  v: int(1, 1),
  name: int(0, 7),
  flag: obj({ c: int(0, 5), e: int(0, 5) }),
  residents: arr(str(/^[a-z]{2,12}$/, 12), 8),
  rooms: arr(oneOf(['yard', 'room', 'floor2']), 3),
  placed: arr(tup(oneOf(ITEMS), oneOf(['home']), int(0, 63), int(0, 63), int(0, 3)), 500)
});
const MAX_DEPTH = 4;

function check(v, rule, depth) {
  if (depth > MAX_DEPTH) return false;
  if (rule.int) return Number.isInteger(v) && v >= rule.int[0] && v <= rule.int[1];
  if (rule.str) return typeof v === 'string' && v.length <= rule.max && rule.str.test(v);
  if (rule.oneOf) return typeof v === 'string' && rule.oneOf.includes(v);
  if (rule.arr) return Array.isArray(v) && v.length <= rule.max && v.every(x => check(x, rule.arr, depth + 1));
  if (rule.tup) return Array.isArray(v) && v.length === rule.tup.length && v.every((x, i) => check(x, rule.tup[i], depth + 1));
  if (rule.obj) {
    if (!v || typeof v !== 'object' || Array.isArray(v) || Object.getPrototypeOf(v) !== Object.prototype) return false;
    const keys = Object.keys(v);
    if (keys.some(k => BAD_KEYS.has(k) || !Object.prototype.hasOwnProperty.call(rule.obj, k))) return false;   // 모르는 필드·위험 키 거부
    return Object.keys(rule.obj).every(k => k in v && check(v[k], rule.obj[k], depth + 1));   // 모든 필드가 있어야 한다
  }
  return false;
}
// 이유를 돌려준다 ('' = 통과)
function checkSnapshot(snap, raw) {
  let size; try { size = Buffer.byteLength(raw !== undefined ? raw : JSON.stringify(snap)); } catch (e) { return 'json'; }
  if (size > LIMITS.snapshotBytes) return 'size';
  if (typeof raw === 'string' && /"(__proto__|constructor|prototype)"\s*:/.test(raw)) return 'key';
  return check(snap, SCHEMA, 0) ? '' : 'shape';
}
module.exports = { checkSnapshot, SCHEMA, MAX_DEPTH };
