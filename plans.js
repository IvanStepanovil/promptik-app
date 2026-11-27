/* Тарифы и цены — в одном месте. Сервер берёт PLANS отсюда (server/server.js), клиент получает их в state.plans
   (этот файл в браузере — только запасные значения и цены для демо). Цены поменять — только здесь. */
(function (root) {
  function plans(BRAND) {
    return {
      month: { stars: 399, title: BRAND.plus + ' на месяц', days: 30 },
      year: { stars: 2490, title: BRAND.plus + ' на год', days: 365 },
      pro: { stars: 2990, title: BRAND.name + ' Pro', oneOff: true, plusDays: 90 }, // разовая покупка: шаблон + модуль pro + 90 дней Плюса
    };
  }
  if (typeof module === 'object' && module.exports) module.exports = plans; else root.makePlans = plans;
})(typeof self !== 'undefined' ? self : this);
