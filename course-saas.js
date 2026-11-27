/* Трек «Свой ИИ-продукт»: выбор файла и проверка схемы. Один код для браузера (window.SaasCourse) и сервера (require).
   pick(real, sample): если course.saas.js загрузился и валиден — он, иначе образец course.saas.sample.js.
   valid(C, {strict}): 5 этапов idea → demand → mvp → money → growth, у каждого урока id/title/minutes и карточки
   (или, в публичной версии от сервера, cardCount + locked), вехи [{id, stage, title, hint}]. */
(function (root) {
  'use strict';
  var STAGES = ['idea', 'demand', 'mvp', 'money', 'growth'];
  var TYPES = ['read', 'quiz', 'compare', 'order', 'practice', 'tool', 'mission'];
  var str = function (v) { return typeof v === 'string' && v.trim().length > 0; };
  function problems(C, strict) {
    var E = [];
    if (!C || typeof C !== 'object' || !Array.isArray(C.modules)) return ['нет modules'];
    var ids = C.modules.map(function (m) { return m && m.id; });
    if (ids.join() !== STAGES.join()) E.push('этапы ' + ids.join() + ' (нужно ' + STAGES.join() + ')');
    var seen = {};
    C.modules.forEach(function (m) {
      if (!m || !str(m.title) || !Array.isArray(m.lessons) || !m.lessons.length) { E.push((m && m.id) + ': title/lessons'); return; }
      m.lessons.forEach(function (l) {
        if (!l || !str(l.id) || !str(l.title) || !(l.minutes > 0)) { E.push(m.id + ': урок без id/title/minutes'); return; }
        if (seen[l.id]) E.push('повтор id ' + l.id); seen[l.id] = 1;
        if (Array.isArray(l.cards)) {
          if (!l.cards.length || !l.cards.every(function (c) { return c && TYPES.indexOf(c.type) >= 0; })) E.push(l.id + ': карточки');
        } else if (strict || !(l.cardCount > 0 && l.locked)) E.push(l.id + ': нет карточек');
      });
    });
    if (!Array.isArray(C.milestones) || !C.milestones.length) E.push('нет milestones');
    else {
      var mid = {};
      C.milestones.forEach(function (x, i) {
        if (!x || !str(x.id) || !str(x.title) || STAGES.indexOf(x.stage) < 0) E.push('milestones#' + i + ': id/stage/title');
        else if (mid[x.id]) E.push('повтор вехи ' + x.id);
        if (x && x.hint != null && typeof x.hint !== 'string') E.push('milestones#' + i + ': hint');
        if (x) mid[x.id] = 1;
      });
    }
    return E;
  }
  function pick(real, sample) {
    if (real && !problems(real).length) return { course: real, source: 'course.saas.js' };
    if (sample && !problems(sample).length) return { course: sample, source: 'course.saas.sample.js', fallback: !!real };
    return { course: { modules: [], milestones: [] }, source: null };
  }
  var api = { STAGES: STAGES, problems: problems, valid: function (C, o) { return !problems(C, o && o.strict).length; }, pick: pick };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.SaasCourse = api;
})(typeof self !== 'undefined' ? self : this);
