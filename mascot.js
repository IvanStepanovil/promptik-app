/* Промптик — маскот «Promptik»: облачко-реплика с лицом и искрой-антенной («говорит» с ИИ).
   window.Mascot(state, size) → SVG-строка. Состояния: idle, happy, think, wow, oops, party.
   Группы для CSS-анимаций: .m-body (покачивание), .m-eyes (моргание), .m-spark (мерцание), .m-dots (печатает), .m-conf (конфетти).
   Каждый вызов получает уникальные id градиентов, поэтому на странице может быть сколько угодно маскотов. */
(function (root) {
  'use strict';
  var n = 0;
  var INK = '#2B1D5E', CHEEK = '#FF9E9E', SUN = '#FFC24B', SUN_D = '#F29A16';
  // Тело: скруглённое облачко 14..106 × 24..94, хвостик-реплика снизу слева.
  var BODY = 'M45 24H75C92.7 24 106 37.3 106 55V63C106 80.7 92.7 94 75 94H55L37.5 107.5C36.4 108.3 35 107.2 35.5 105.9L39.6 93.2C24.8 90.2 14 77.8 14 63V55C14 37.3 27.3 24 45 24Z';
  var STAR = function (cx, cy, r, fill) {
    var k = r * 0.32;
    return '<path d="M' + cx + ' ' + (cy - r) + 'Q' + (cx + k) + ' ' + (cy - k) + ' ' + (cx + r) + ' ' + cy + 'Q' + (cx + k) + ' ' + (cy + k) + ' ' + cx + ' ' + (cy + r) +
      'Q' + (cx - k) + ' ' + (cy + k) + ' ' + (cx - r) + ' ' + cy + 'Q' + (cx - k) + ' ' + (cy - k) + ' ' + cx + ' ' + (cy - r) + 'Z" fill="' + fill + '"/>';
  };
  function eyes(state) {
    var L = 46, R = 74, Y = 56;
    var dot = function (x, y, rx, ry, dx, dy) {
      return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + INK + '"/>' +
        '<circle cx="' + (x + (dx || -1.8)) + '" cy="' + (y + (dy || -3)) + '" r="' + (rx * 0.42).toFixed(2) + '" fill="#fff"/>' +
        '<circle cx="' + (x + 2.2) + '" cy="' + (y + 2.6) + '" r="' + (rx * 0.18).toFixed(2) + '" fill="#fff" opacity=".85"/>';
    };
    var arc = function (x) { return '<path d="M' + (x - 7) + ' ' + (Y + 2) + 'Q' + x + ' ' + (Y - 8) + ' ' + (x + 7) + ' ' + (Y + 2) + '" fill="none" stroke="' + INK + '" stroke-width="4.2" stroke-linecap="round"/>'; };
    switch (state) {
      case 'happy': case 'party': return arc(L) + arc(R);
      case 'wow': return dot(L, Y - 1, 7.4, 8.6) + dot(R, Y - 1, 7.4, 8.6);
      case 'think': return dot(L + 1.5, Y - 1, 5.8, 7.2, -0.6, -4) + dot(R + 1.5, Y - 1, 5.8, 7.2, -0.6, -4);
      case 'oops': return dot(L, Y + 1, 5.8, 7) + dot(R, Y + 1, 5.8, 7) +
        '<path d="M' + (L - 7) + ' ' + (Y - 8) + 'Q' + (L - 1) + ' ' + (Y - 10.5) + ' ' + (L + 5) + ' ' + (Y - 14) + '" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M' + (R + 7) + ' ' + (Y - 8) + 'Q' + (R + 1) + ' ' + (Y - 10.5) + ' ' + (R - 5) + ' ' + (Y - 14) + '" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>';
      default: return dot(L, Y, 6, 7.4) + dot(R, Y, 6, 7.4);
    }
  }
  function mouth(state) {
    switch (state) {
      case 'happy': case 'party':
        return '<path d="M51 68Q60 80 69 68Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/><path d="M55.5 73.6Q60 70.8 64.5 73.6Q60 77.6 55.5 73.6Z" fill="#FF7A8A"/>';
      case 'wow': return '<ellipse cx="60" cy="73" rx="4.6" ry="5.6" fill="' + INK + '"/><ellipse cx="60" cy="75" rx="2.6" ry="2" fill="#FF7A8A"/>';
      case 'think': return '<g class="m-dots"><circle cx="51" cy="72" r="2.9" fill="' + INK + '"/><circle cx="60" cy="72" r="2.9" fill="' + INK + '"/><circle cx="69" cy="72" r="2.9" fill="' + INK + '"/></g>';
      case 'oops': return '<path d="M53 73.5Q56.5 70.5 60 72.5T67 71.5" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>';
      default: return '<path d="M53.5 69Q60 75.5 66.5 69" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/>';
    }
  }
  function Mascot(state, size) {
    state = state || 'idle'; size = size || 96;
    var id = 'tolya' + (++n), g = id + 'g', h = id + 'h', s = id + 's';
    var conf = state === 'party'
      ? '<g class="m-conf">' + STAR(10, 30, 5, SUN) + STAR(110, 22, 4.5, '#7EE0B5') + '<circle cx="104" cy="44" r="2.6" fill="#FF9E9E"/><circle cx="16" cy="16" r="2.2" fill="#9C82FF"/>' +
        '<rect x="5" y="52" width="6" height="3" rx="1.5" fill="#7EE0B5" transform="rotate(-30 8 53)"/><rect x="108" y="66" width="6" height="3" rx="1.5" fill="' + SUN + '" transform="rotate(25 111 67)"/>' + STAR(99, 8, 3.5, '#FF9E9E') + '</g>'
      : '';
    var sweat = state === 'oops' ? '<path d="M96 40C96 40 92 45.5 92 48A4 4 0 0 0 100 48C100 45.5 96 40 96 40Z" fill="#9FD8FF" stroke="#5BB5EE" stroke-width="1"/>' : '';
    return '<svg class="mascot m-' + state + '" width="' + size + '" height="' + size + '" viewBox="0 0 120 120" role="img" aria-label="Промптик, маскот" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C7B6FF"/><stop offset="1" stop-color="#9B7BFA"/></linearGradient>' +
      '<radialGradient id="' + h + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE8A3"/><stop offset="1" stop-color="#FFE8A3" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + s + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
      '<ellipse cx="60" cy="114" rx="30" ry="3.6" fill="#3A2A7A" opacity=".12"/>' + conf +
      '<g class="m-body">' +
        '<g class="m-spark"><path d="M60 24.5C58.6 21 61.4 17.5 60 14" fill="none" stroke="#7D5CF0" stroke-width="3" stroke-linecap="round"/>' +
          '<circle cx="60" cy="10" r="9.5" fill="url(#' + h + ')"/>' + STAR(60, 10, 7.8, SUN) + '<circle cx="58.2" cy="8.2" r="1.3" fill="#fff" opacity=".9"/></g>' +
        '<path d="' + BODY + '" fill="url(#' + g + ')" stroke="#7D5CF0" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M30 40C34 32 42 29 50 29" fill="none" stroke="url(#' + s + ')" stroke-width="5" stroke-linecap="round"/>' +
        '<ellipse cx="36" cy="68" rx="6.2" ry="4" fill="' + CHEEK + '" opacity=".75"/><ellipse cx="84" cy="68" rx="6.2" ry="4" fill="' + CHEEK + '" opacity=".75"/>' +
        '<g class="m-eyes">' + eyes(state) + '</g>' + mouth(state) + sweat +
      '</g></svg>';
  }
  Mascot.states = ['idle', 'happy', 'think', 'wow', 'oops', 'party'];
  Mascot.css = '.mascot{display:block;overflow:visible}.mascot .m-body{transform-box:fill-box;transform-origin:50% 100%;animation:m-bob 3.2s ease-in-out infinite}' +
    '.mascot .m-eyes{transform-box:fill-box;transform-origin:center;animation:m-blink 4.6s infinite}.mascot.m-happy .m-eyes,.mascot.m-party .m-eyes{animation:none}' +
    '.mascot .m-spark{transform-box:fill-box;transform-origin:50% 100%;animation:m-spark 2.4s ease-in-out infinite}' +
    '.mascot .m-dots circle{animation:m-dot 1s ease-in-out infinite}.mascot .m-dots circle:nth-child(2){animation-delay:.15s}.mascot .m-dots circle:nth-child(3){animation-delay:.3s}' +
    '.mascot .m-conf{transform-box:fill-box;transform-origin:center;animation:m-conf 1.6s ease-in-out infinite}' +
    '.mascot.m-party .m-body{animation:m-jump .9s cubic-bezier(.3,1.4,.5,1) infinite}' +
    '@keyframes m-bob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-2.5px) rotate(-1.5deg)}}' +
    '@keyframes m-jump{0%,100%{transform:translateY(0)}40%{transform:translateY(-6px)}}' +
    '@keyframes m-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}' +
    '@keyframes m-spark{0%,100%{opacity:1;transform:rotate(0) scale(1)}50%{opacity:.75;transform:rotate(8deg) scale(.9)}}' +
    '@keyframes m-dot{0%,100%{transform:translateY(0);opacity:.45}50%{transform:translateY(-3px);opacity:1}}' +
    '@keyframes m-conf{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.06);opacity:.8}}' +
    '@media (prefers-reduced-motion:reduce){.mascot *{animation:none!important}}';
  if (typeof module === 'object' && module.exports) module.exports = Mascot; else root.Mascot = Mascot;
})(typeof self !== 'undefined' ? self : this);
