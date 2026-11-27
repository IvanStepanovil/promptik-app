/* Слияние курса: основной — course.full.js, образцы — course.js.
   Если в полном курсе ещё нет каталога инструментов (tools) или финального модуля saas,
   они берутся из course.js. Финальный модуль saas стоит последним на пути, а за ним — модуль pro «Запуск по шагам» (Promptik Pro), если он есть.
   Используется и в браузере (window.CourseMerge), и на сервере (require). */
(function (root) {
  'use strict';
  function mergeCourse(full, sample) {
    var okF = full && Array.isArray(full.modules), okS = sample && Array.isArray(sample.modules);
    if (!okF && !okS) return { modules: [], tools: [], toolCategories: [], merged: [] };
    if (!okF) full = sample;
    var out = {}, k;
    for (k in full) out[k] = full[k];
    out.modules = full.modules.slice();
    out.merged = [];
    if (okS && full !== sample) {
      if (!Array.isArray(out.tools) || !out.tools.length) { out.tools = sample.tools || []; out.toolCategories = sample.toolCategories || []; out.merged.push('tools'); }
      else if (!Array.isArray(out.toolCategories) || !out.toolCategories.length) { out.toolCategories = sample.toolCategories || []; out.merged.push('toolCategories'); }
      ['saas', 'pro'].forEach(function (id) {
        if (out.modules.some(function (m) { return m.id === id; })) return;
        var s = sample.modules.filter(function (m) { return m.id === id; })[0];
        if (s) { out.modules.push(s); out.merged.push(id); }
      });
    }
    ['saas', 'pro'].forEach(function (id) { // в конец: сначала финал, за ним pro
      var si = -1; out.modules.forEach(function (m, i) { if (m.id === id) si = i; });
      if (si >= 0) out.modules.push(out.modules.splice(si, 1)[0]);
    });
    if (!Array.isArray(out.tools)) out.tools = [];
    if (!Array.isArray(out.toolCategories)) out.toolCategories = [];
    return out;
  }
  if (typeof module === 'object' && module.exports) module.exports = mergeCourse; else root.CourseMerge = mergeCourse;
})(typeof self !== 'undefined' ? self : this);
