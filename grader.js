/* Локальная проверка промпта по рубрике. Общий файл для клиента (демо) и сервера (фолбэк).
   check.kind: includesAny (value: [строки]) | regex (value: 'строка' или {source, flags}) | minLength (value: N символов) | hasLines (value: N непустых строк)
   Сравнение без учёта регистра, ё = е, все тире и дефисы считаются одинаковыми. */
(function (root, factory) {
  var g = factory();
  if (typeof module === 'object' && module.exports) module.exports = g; else root.Grader = g;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PASS = 70;
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[‐-―−]/g, '-').replace(/[«»„“”]/g, '"').replace(/[ \t ]+/g, ' ');
  }
  function toRegex(v) {
    try {
      if (v instanceof RegExp) return v;
      if (v && typeof v === 'object') return new RegExp(v.source, v.flags || 'i');
      return new RegExp(String(v), 'i');
    } catch (e) { return null; }
  }
  function check(prompt, c) {
    var raw = String(prompt == null ? '' : prompt), n = norm(raw);
    if (!c || !c.kind) return false;
    switch (c.kind) {
      case 'includesAny': {
        var vals = Array.isArray(c.value) ? c.value : [c.value];
        for (var i = 0; i < vals.length; i++) { var v = norm(vals[i]); if (v && n.indexOf(v) !== -1) return true; }
        return false;
      }
      case 'regex': { var re = toRegex(c.value); return !!re && (re.test(raw) || re.test(n)); }
      case 'minLength': return raw.trim().length >= Number(c.value || 0);
      case 'hasLines': return raw.split(/\n/).filter(function (l) { return l.trim(); }).length >= Number(c.value || 0);
      default: return false;
    }
  }
  function lowerFirst(s) { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); }
  // Совет, если в рубрике нет своего tip: берём совет универсального пункта с тем же смыслом.
  var TIP_BY_ID = { role: 0, context: 1, facts: 1, audience: 2, goal: 3, format: 4, length: 4, limits: 5, tone: 5, constraints: 5 };
  function fallbackTip(r) {
    var id = String(r.id || '').toLowerCase(), k = TIP_BY_ID[id];
    if (k == null) { var t = norm(r.text); k = /роль/.test(t) ? 0 : /факт|контекст|ситуац|данн/.test(t) ? 1 : /аудитор|для кого|читател/.test(t) ? 2 : /цель/.test(t) ? 3 : /формат|объем|длин|списк|таблиц/.test(t) ? 4 : /тон|огранич/.test(t) ? 5 : null; }
    return k != null ? GENERIC[k].tip : 'Добавь это в промпт и проверь ещё раз';
  }
  function grade(prompt, rubric) {
    rubric = Array.isArray(rubric) ? rubric : [];
    var empty = !String(prompt || '').trim();
    var items = rubric.map(function (r) {
      var pass = !empty && check(prompt, r.check);
      return { id: r.id, text: r.text, pass: pass, tip: pass ? null : (r.tip || fallbackTip(r)) };
    });
    var passed = items.filter(function (x) { return x.pass; }).length;
    var score = items.length ? Math.round(passed / items.length * 100) : 0;
    return { score: score, passed: passed, total: items.length, pass: score >= PASS, items: items };
  }

  // Универсальная рубрика для песочницы и «Улучшить промпт».
  var GENERIC = [
    { id: 'role', label: 'Роль', text: 'Задана роль ИИ', tip: 'Скажи, кем быть ИИ: «Ты — опытный редактор…»',
      check: { kind: 'regex', value: '(^|[\\s.,!?])ты\\s*-\\s*\\S|ты\\s+(опытн|професс|эксперт|старш|ведущ)|выступи\\s+(в\\s+роли|как)|в\\s+роли\\s|представь,?\\s+что\\s+ты|действуй\\s+как' },
      add: 'Ты — опытный [кто: маркетолог, редактор, юрист, преподаватель].' },
    { id: 'context', label: 'Контекст', text: 'Есть контекст ситуации', tip: 'Добавь факты: что за продукт, ситуация, какие данные есть',
      check: { kind: 'regex', value: 'контекст|ситуац|у\\s+нас|\\bмы\\s|\\bнаш|\\bя\\s+(работаю|-|учусь|делаю|веду)|исходн|данные|вот\\s+текст|ниже|\\d{2,}' },
      add: 'Контекст: [что важно знать — продукт, ситуация, цифры].' },
    { id: 'audience', label: 'Аудитория', text: 'Понятно, для кого ответ', tip: 'Назови читателя: «для студентов», «для руководителя»',
      check: { kind: 'regex', value: 'для\\s+(кого|клиент|студент|школьник|руковод|начальн|коллег|покупател|новичк|детей|ребенк|родител|пенсион|подписчик|читател|сотрудник|команды|инвестор|жюри|бабушк|мамы)|аудитори|читател|целев|подписчик' },
      add: 'Для кого: [кто будет читать или пользоваться].' },
    { id: 'goal', label: 'Цель', text: 'Понятна цель результата', tip: 'Объясни, что должно произойти после: купить, понять, ответить',
      check: { kind: 'regex', value: 'цель|чтобы|задача\\s*:|нужно,?\\s+что|хочу,?\\s+что|в\\s+итоге|результат' },
      add: 'Цель: [что должно произойти после — записаться, купить, понять].' },
    { id: 'format', label: 'Формат', text: 'Задан формат ответа', tip: 'Укажи форму: список, таблица, 3 абзаца, пост до 60 слов',
      check: { kind: 'regex', value: 'формат|списк|таблиц|пункт|абзац|заголов|\\d+\\s*(слов|символ|предложен|строк|вариант|пункт|абзац)|коротк|кратк|тезис|структур|план' },
      add: 'Формат: [список / таблица / пост], до [N] слов.' },
    { id: 'limits', label: 'Ограничения', text: 'Есть ограничения и тон', tip: 'Добавь рамки: тон, чего избегать, что точно не писать',
      check: { kind: 'regex', value: 'не\\s+(более|больше|использ|пиши|добав|упомин)|без\\s+\\S|избега|тон|стил|вежлив|дружелюб|официальн|простым\\s+языком|не\\s+длиннее' },
      add: 'Тон: [деловой / дружелюбный]. Без канцелярита и общих фраз.' },
  ];
  var ASK = 'Если данных не хватает — сначала задай мне до 3 уточняющих вопросов.';
  function analyze(prompt) { var g = grade(prompt, GENERIC); g.items.forEach(function (it, i) { it.label = GENERIC[i].label; }); return g; }
  // Шаблонное улучшение: оставляем задачу пользователя и дописываем недостающие приёмы с [плейсхолдерами].
  function improve(prompt) {
    var p = String(prompt || '').trim(); if (!p) return null;
    var a = analyze(p), miss = {}, added = [];
    a.items.forEach(function (it) { if (!it.pass) miss[it.id] = true; });
    var lines = [];
    if (miss.role) { lines.push(GENERIC[0].add); added.push('Роль'); }
    lines.push(/^(задача|напиши|сделай|составь|придумай|объясни|перепиши|сократи|переведи|помоги)/i.test(p) || p.length > 140 ? p : 'Задача: ' + p);
    ['context', 'audience', 'goal', 'format', 'limits'].forEach(function (k) {
      var g = GENERIC.filter(function (x) { return x.id === k; })[0];
      if (miss[k]) { lines.push(g.add); added.push(g.label); }
    });
    if (norm(p).indexOf('уточняющ') === -1) { lines.push(ASK); added.push('Уточняющие вопросы'); }
    var out = lines.join('\n');
    return { prompt: out, added: added, before: a.score, after: analyze(out).score };
  }
  return { PASS: PASS, norm: norm, check: check, grade: grade, GENERIC: GENERIC, analyze: analyze, improve: improve };
});
