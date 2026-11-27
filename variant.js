/* Вариант позиционирования — переключатель в одном месте.
   'saas'   — «Запусти свой ИИ-продукт и получи первые деньги»: путь из 5 этапов, навыки ИИ — справочный раздел.
   'tracks' — два трека на выбор в онбординге: «Научиться работать с ИИ» и «Запустить свой продукт».
   Для демо можно переключить из адреса: ?v=saas или ?v=tracks. Сервер читает VARIANT из env (по умолчанию 'tracks'). */
(function (root) {
  var VARIANTS = ['saas', 'tracks'];
  var v = 'tracks'; // ← вариант по умолчанию
  try {
    var m = /[?&]v=(saas|tracks)\b/.exec(root.location ? root.location.search : '');
    if (m) v = m[1];
  } catch (e) {}
  root.VARIANT = VARIANTS.indexOf(v) >= 0 ? v : 'tracks';
})(typeof self !== 'undefined' ? self : this);
