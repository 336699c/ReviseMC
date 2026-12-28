/* ReviseMC · ui/theme.js — 主題切換（P7）
 * 五套主題：neon（預設）/ claude / gemini-dark / gemini-light / swiss
 * 偏好寫在 localStorage['reviseMC.theme']；index.html 的 head 會先套用一次避免閃爍。
 */
(function (root) {
  'use strict';
  var MC = root.MC;
  var KEY = 'reviseMC.theme';

  var THEMES = [
    {
      id: 'neon',
      name: 'Neon（預設）',
      desc: '深藍底 + teal / indigo 漸層，原本的樣式。',
      swatch: ['#080d18', '#5eead4', '#8b9dff']
    },
    {
      id: 'claude',
      name: 'Claude',
      desc: '暖白編輯風：襯線標題、細邊框、低陰影。',
      swatch: ['#faf9f5', '#d97757', '#1f1e1d']
    },
    {
      id: 'gemini-dark',
      name: 'Gemini Dark',
      desc: 'Material 3 深色，圓角與漸層只用在重點。',
      swatch: ['#131314', '#9b72cb', '#d96570']
    },
    {
      id: 'gemini-light',
      name: 'Gemini Light',
      desc: '明亮通透的 Google 風格。',
      swatch: ['#ffffff', '#1a73e8', '#9b72cb']
    },
    {
      id: 'swiss',
      name: 'Swiss',
      desc: 'Helvetica、網格、黑與紅，零圓角零陰影。',
      swatch: ['#f7f5f0', '#111111', '#da291c']
    }
  ];

  function byId(id) {
    for (var i = 0; i < THEMES.length; i += 1) {
      if (THEMES[i].id === id) return THEMES[i];
    }
    return null;
  }

  function readSaved() {
    try {
      return localStorage.getItem(KEY);
    } catch (err) {
      return null;
    }
  }

  function current() {
    var id = document.documentElement.getAttribute('data-theme');
    return byId(id) ? id : 'neon';
  }

  function apply(id) {
    var target = byId(id) ? id : 'neon';
    document.documentElement.setAttribute('data-theme', target);
    return target;
  }

  function set(id) {
    var target = apply(id);
    try {
      localStorage.setItem(KEY, target);
    } catch (err) {
      /* 私密模式 / 停用 storage：只影響記憶，不影響切換 */
    }
    return target;
  }

  function init() {
    apply(readSaved() || 'neon');
  }

  MC.theme = {
    THEMES: THEMES,
    byId: byId,
    current: current,
    apply: apply,
    set: set,
    init: init
  };
})(typeof window !== 'undefined' ? window : this);
