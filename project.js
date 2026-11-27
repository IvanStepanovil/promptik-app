/* «Мой продукт»: проверка и запись карточки проекта, вех и недельных метрик. Один код для сервера (POST /api/project) и демо.
   apply(prev, body, { milestoneIds, now, clean }) → { error: 'invalid', field, message } | { project }
   Сначала проверяется всё, потом собирается новый объект: при ошибке прежний проект не меняется. */
(function (root) {
  'use strict';
  var LIM = { name: 60, pain: 200, audience: 120, weeks: 52, count: 100000, revenue: 100000000 };
  var DAY = 864e5;
  var cleanStr = function (v) { return String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); };
  function mondayOf(ts) { var d = new Date(ts); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); }
  var isObj = function (o) { return !!o && typeof o === 'object' && !Array.isArray(o); };
  function apply(prev, b, opt) {
    opt = opt || {}; var now = opt.now || Date.now(), ids = opt.milestoneIds || [];
    var bad = function (field, message) { return { error: 'invalid', field: field, message: message }; };
    if (!isObj(b)) return bad('project', 'Ожидался объект');
    var P = prev ? JSON.parse(JSON.stringify(prev)) : { name: '', pain: '', audience: '', idea: null, milestones: {}, weeks: [], createdAt: now };
    var fields = ['name', 'pain', 'audience'];
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i]; if (b[f] === undefined) continue;
      if (typeof b[f] !== 'string') return bad(f, 'Нужен текст');
      var v = cleanStr(b[f]);
      if (v.length > LIM[f]) return bad(f, 'Не длиннее ' + LIM[f] + ' символов');
      if (f === 'name' && !v) return bad(f, 'Название не может быть пустым');
      P[f] = v;
    }
    if (b.idea !== undefined) {
      var it = b.idea === null ? null : (opt.clean ? opt.clean([b.idea, b.idea, b.idea]) : null);
      if (b.idea !== null && !it) return bad('idea', 'Идея в неверном формате');
      if (it) { P.idea = it[0]; delete P.idea.id; } else P.idea = null;
    }
    if (b.milestones !== undefined) {
      var m = b.milestones;
      if (!Array.isArray(m) || m.length > ids.length || !m.every(function (id) { return typeof id === 'string' && ids.indexOf(id) >= 0; })) return bad('milestones', 'Неизвестная веха');
      var next = {}; m.forEach(function (id) { next[id] = (P.milestones && Object.prototype.hasOwnProperty.call(P.milestones, id) && P.milestones[id]) || now; });
      P.milestones = next;
    }
    if (b.week !== undefined) {
      var w = b.week;
      if (!isObj(w)) return bad('week', 'Ожидался объект недели');
      var t = typeof w.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.week) ? Date.parse(w.week + 'T00:00:00Z') : NaN;
      if (!isFinite(t) || mondayOf(t) !== w.week) return bad('week', 'Неделя — дата понедельника ГГГГ-ММ-ДД');
      if (t > now + 7 * DAY || t < now - 366 * DAY) return bad('week', 'Неделя вне последнего года');
      var row = { week: w.week }, keys = [['wants', LIM.count], ['paying', LIM.count], ['revenue', LIM.revenue]];
      for (var k = 0; k < keys.length; k++) {
        var x = w[keys[k][0]];
        if (typeof x !== 'number' || !isFinite(x) || Math.floor(x) !== x || x < 0 || x > keys[k][1]) return bad(keys[k][0], 'Целое число от 0 до ' + keys[k][1]);
        row[keys[k][0]] = x;
      }
      P.weeks = (P.weeks || []).filter(function (r) { return r.week !== row.week; }).concat([row]).sort(function (a, c) { return a.week < c.week ? -1 : 1; }).slice(-LIM.weeks);
    }
    if (!P.name) return bad('name', 'Сначала назови проект');
    P.updatedAt = now;
    return { project: P };
  }
  var api = { apply: apply, LIMITS: LIM, mondayOf: mondayOf };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Project = api;
})(typeof self !== 'undefined' ? self : this);
