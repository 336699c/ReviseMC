/* ReviseMC · core/util.js — 純工具函式（無 DOM 依賴，可被 Node require） */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.MC = root.MC || {};
  root.MC.util = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* 只保留 [a-zA-Z0-9] 並轉小寫；spec §3.1 的 topic 正規化 */
  function normKey(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  }

  function trimStr(value) {
    return (value === null || value === undefined) ? '' : String(value).trim();
  }

  function isBlank(value) {
    return trimStr(value) === '';
  }

  function padNum(n, width) {
    var s = String(Math.abs(Math.trunc(n)));
    while (s.length < width) s = '0' + s;
    return (n < 0 ? '-' : '') + s;
  }

  /* 把 lecture 拆成 (數字前綴, 其餘)。非數字 lecture 排到最後。 */
  function lectureParts(lecture) {
    var s = trimStr(lecture).toLowerCase();
    var m = s.match(/^(\d+)(.*)$/);
    if (m) return { num: parseInt(m[1], 10), rest: m[2] };
    return { num: Number.POSITIVE_INFINITY, rest: s };
  }

  function cmpStr(a, b) {
    if (a === b) return 0;
    return a < b ? -1 : 1;
  }

  /* lecture 排序：數字優先遞增，非數字按字串 */
  function compareLecture(a, b) {
    var pa = lectureParts(a);
    var pb = lectureParts(b);
    if (pa.num !== pb.num) return pa.num < pb.num ? -1 : 1;
    return cmpStr(pa.rest, pb.rest);
  }

  /* lectureTopicId 排序：5a < 5b < 5aa < 10a */
  function compareTopicId(a, b) {
    return compareLecture(a, b);
  }

  function questionSeq(id) {
    var m = String(id === null || id === undefined ? '' : id).match(/(\d+)\s*$/);
    return m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER;
  }

  function compareQuestionId(a, b) {
    var na = questionSeq(a);
    var nb = questionSeq(b);
    if (na !== nb) return na < nb ? -1 : 1;
    return cmpStr(String(a), String(b));
  }

  /* 0 -> a, 25 -> z, 26 -> aa */
  function letterForIndex(index) {
    var i = Math.max(0, Math.trunc(index)) + 1;
    var out = '';
    while (i > 0) {
      var rem = (i - 1) % 26;
      out = String.fromCharCode(97 + rem) + out;
      i = Math.floor((i - 1) / 26);
    }
    return out;
  }

  function indexForLetter(letters) {
    var s = trimStr(letters).toLowerCase();
    if (!/^[a-z]+$/.test(s)) return -1;
    var n = 0;
    for (var i = 0; i < s.length; i += 1) {
      n = n * 26 + (s.charCodeAt(i) - 96);
    }
    return n - 1;
  }

  /* 由 "5a" + lecture "5" 取回字母序號 */
  function topicLetterIndex(lectureTopicId, lecture) {
    var id = trimStr(lectureTopicId).toLowerCase();
    var prefix = trimStr(lecture).toLowerCase();
    if (prefix && id.indexOf(prefix) === 0) id = id.slice(prefix.length);
    return indexForLetter(id);
  }

  /* 在 lecture 內找最小未使用的字母後綴 */
  function nextTopicId(lecture, usedIds) {
    var used = {};
    (usedIds || []).forEach(function (id) {
      var idx = topicLetterIndex(id, lecture);
      if (idx >= 0) used[idx] = true;
    });
    var i = 0;
    while (used[i]) i += 1;
    return String(lecture) + letterForIndex(i);
  }

  /* q_0001 遞增 */
  function nextQuestionId(existingIds) {
    var max = 0;
    (existingIds || []).forEach(function (id) {
      var m = String(id === null || id === undefined ? '' : id).match(/^q_(\d+)$/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > max) max = n;
      }
    });
    return 'q_' + padNum(max + 1, 4);
  }

  function formatPct(value, digits) {
    if (value === null || value === undefined || isNaN(value)) return '—';
    var d = digits === undefined ? 0 : digits;
    return (value * 100).toFixed(d) + '%';
  }

  function formatDateTime(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '—';
    return d.getFullYear() + '-' + padNum(d.getMonth() + 1, 2) + '-' + padNum(d.getDate(), 2) +
      ' ' + padNum(d.getHours(), 2) + ':' + padNum(d.getMinutes(), 2);
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clampInt(value, min, max, fallback) {
    var n = parseInt(value, 10);
    if (isNaN(n)) return fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  /* 回傳 0..length-1 的隨機排列；random 可注入以便測試 */
  function shuffleIndices(length, random) {
    var rand = typeof random === 'function' ? random : Math.random;
    var order = [];
    for (var i = 0; i < length; i += 1) order.push(i);

    for (var j = order.length - 1; j > 0; j -= 1) {
      var k = Math.floor(rand() * (j + 1));
      var tmp = order[j];
      order[j] = order[k];
      order[k] = tmp;
    }

    /* 洗回原順序時做一次輪換，避免看起來沒打亂 */
    var unchanged = order.every(function (value, index) { return value === index; });
    if (order.length > 1 && unchanged) order.push(order.shift());

    return order;
  }

  return {
    normKey: normKey,
    trimStr: trimStr,
    isBlank: isBlank,
    padNum: padNum,
    lectureParts: lectureParts,
    compareLecture: compareLecture,
    compareTopicId: compareTopicId,
    compareQuestionId: compareQuestionId,
    questionSeq: questionSeq,
    letterForIndex: letterForIndex,
    indexForLetter: indexForLetter,
    topicLetterIndex: topicLetterIndex,
    nextTopicId: nextTopicId,
    nextQuestionId: nextQuestionId,
    formatPct: formatPct,
    formatDateTime: formatDateTime,
    escapeHtml: escapeHtml,
    clampInt: clampInt,
    shuffleIndices: shuffleIndices
  };
});
