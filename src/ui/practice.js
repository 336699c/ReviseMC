/* ReviseMC · ui/practice.js — Focus mode 練習流程（P3b）
 *
 * 版面：頂部 app header 隱藏，只留左側 sidebar（離開 + Lecture/Tag 進度）與右側答題卡。
 * sidebar 規則：預設全部 Lecture 收合；每次收合／展開 sidebar 都重設為全收合。
 */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;
  var util = MC.util;
  var mastery = MC.mastery;
  var scheduler = MC.scheduler;

  var session = null;
  var asideEl = null;
  var sidebarBodyEl = null;
  var mainHost = null;
  var statsEl = null;

  /* ---------------- helpers ---------------- */

  function scopeQuestions() {
    var questions = session.ctx.state.questions;
    return questions.filter(function (q) { return !!session.uids[q.uid]; });
  }

  function lectureItems(group) {
    var items = [];
    group.topicList.forEach(function (topic) {
      topic.items.forEach(function (q) { items.push(q); });
    });
    return items;
  }

  function updateStats() {
    if (!statsEl || !session) return;
    statsEl.textContent = '答對 ' + session.correct + ' · 答錯 ' + session.wrong +
      ' · 已答 ' + session.answered;
  }

  /* ---------------- sidebar ---------------- */

  function buildSidebar() {
    sidebarBodyEl = h('div', { class: 'sidebar-body' });

    return h('aside', {
      class: 'focus-sidebar' + (session.sidebarOpen ? '' : ' is-collapsed')
    }, [
      h('div', { class: 'sidebar-head' }, [
        h('button', {
          type: 'button', class: 'btn btn-sm btn-ghost', text: '← 離開',
          onclick: stop
        }),
        h('button', {
          type: 'button', class: 'modal-close', title: '收合 sidebar', text: '✕',
          onclick: toggleSidebar
        })
      ]),
      h('div', { class: 'sidebar-title', text: '進度' }),
      sidebarBodyEl
    ]);
  }

  function renderSidebarBody() {
    if (!sidebarBodyEl || !session) return;
    dom.clear(sidebarBodyEl);

    var groups = MC.group.byLecture(scopeQuestions());
    if (!groups.length) {
      sidebarBodyEl.appendChild(h('p', { class: 'small dim', text: '範圍內沒有題目。' }));
      return;
    }

    groups.forEach(function (group) {
      var items = lectureItems(group);
      var sum = mastery.summarize(items);
      var pct = Math.round(sum.avg * 100);
      var open = !!session.expanded[group.lecture];

      var btn = h('button', {
        type: 'button', class: 'lecture-btn',
        'aria-expanded': open ? 'true' : 'false'
      }, [
        h('span', { class: 'chev', text: open ? '▾' : '▸' }),
        h('span', { class: 'lecture-name', text: 'Lecture ' + group.lecture }),
        h('span', { class: 'lecture-meta', text: sum.mastered + '/' + sum.total + ' · ' + pct + '%' })
      ]);

      btn.addEventListener('click', function () {
        session.expanded[group.lecture] = !session.expanded[group.lecture];
        renderSidebarBody();
      });

      var tags = h('div', { class: 'tag-list', hidden: !open }, group.topicList.map(function (topic) {
        var tSum = mastery.summarize(topic.items);
        return h('div', { class: 'tag-item' }, [
          h('span', { class: 'tag-name', text: topic.label + ' · ' + topic.name }),
          h('span', { class: 'tag-meta', text: tSum.mastered + '/' + tSum.total })
        ]);
      }));

      sidebarBodyEl.appendChild(h('div', { class: 'lecture-item' }, [
        btn,
        h('div', { class: 'lecture-bar' }, h('span', { style: { width: pct + '%' } })),
        tags
      ]));
    });
  }

  function toggleSidebar() {
    if (!session) return;
    session.sidebarOpen = !session.sidebarOpen;
    /* 每次收合或展開，所有 Lecture 回到收合狀態 */
    session.expanded = {};
    if (asideEl) asideEl.classList.toggle('is-collapsed', !session.sidebarOpen);
    renderSidebarBody();
  }

  /* ---------------- 題目卡 ---------------- */

  function metaRow(q) {
    return h('div', { class: 'q-meta' }, [
      h('span', { class: 'badge', text: 'Lecture ' + q.lecture }),
      h('span', { class: 'badge badge-accent', text: (q.topicLectureId || '—') + ' · ' + (q.topicName || '') }),
      h('span', { class: 'badge mono', text: q.questionId }),
      h('span', { class: 'badge', text: mastery.label(q.mastery) }),
      h('span', { class: 'hint tiny', text: session.mode === 'queue' ? 'N/A 隊列（順序優先）' : '加權隨機' })
    ]);
  }

  function buildShortCard(q) {
    var oBtn = h('button', { type: 'button', class: 'btn btn-primary', text: 'O · 我答對了' });
    var xBtn = h('button', { type: 'button', class: 'btn btn-ghost', text: 'X · 我答錯了' });
    var verdict = h('p', { class: 'q-verdict', hidden: true });
    var nextBtn = h('button', {
      type: 'button', class: 'btn btn-ghost', text: '下一題', hidden: true,
      onclick: advance
    });

    function grade(isCorrect) {
      if (session.answeredThis) return;
      session.answeredThis = true;

      oBtn.disabled = true;
      xBtn.disabled = true;
      verdict.hidden = false;
      verdict.className = 'q-verdict ' + (isCorrect ? 'is-ok' : 'is-bad');
      verdict.textContent = isCorrect ? '已記錄：答對（O）' : '已記錄：答錯（X）';
      nextBtn.hidden = false;

      commitAnswer(q, isCorrect);
    }

    oBtn.addEventListener('click', function () { grade(true); });
    xBtn.addEventListener('click', function () { grade(false); });

    return h('section', { class: 'panel question-card' }, [
      metaRow(q),
      h('h2', { class: 'q-prompt', text: q.prompt }),
      h('p', { class: 'small dim', text: '先在心裡（或紙上）講一次，再對照下方要點自評。' }),
      q.keys && q.keys.length
        ? h('div', { class: 'field', style: { marginTop: '12px' } }, [
          h('label', { text: '參考要點' }),
          h('ul', { class: 'key-list' }, q.keys.map(function (key) { return h('li', { text: key }); }))
        ])
        : null,
      q.rubric
        ? h('div', { class: 'field', style: { marginTop: '12px' } }, [
          h('label', { text: '評分參考' }),
          h('p', { class: 'small muted', text: q.rubric })
        ])
        : null,
      verdict,
      h('div', { class: 'q-foot' }, [xBtn, oBtn, nextBtn])
    ]);
  }

  /* 每次呈現題目都重新洗牌；只影響顯示順序，不改動存檔的選項與 answer */
  function shuffleOptions(q) {
    return util.shuffleIndices((q.options || []).length);
  }

  function buildMcCard(q) {
    var order = shuffleOptions(q);
    var feedback = h('div', { class: 'q-feedback', hidden: true });
    var nextBtn = h('button', {
      type: 'button', class: 'btn btn-primary', text: '下一題', hidden: true,
      onclick: advance
    });

    var buttons = order.map(function (originalIndex, position) {
      var btn = h('button', { type: 'button', class: 'opt' }, [
        h('span', { class: 'opt-key', text: String.fromCharCode(65 + position) }),
        h('span', { class: 'opt-text', text: q.options[originalIndex] })
      ]);
      btn.addEventListener('click', function () {
        choose(originalIndex, order, buttons, feedback, nextBtn);
      });
      return btn;
    });

    return h('section', { class: 'panel question-card' }, [
      metaRow(q),
      h('h2', { class: 'q-prompt', text: q.prompt }),
      h('div', { class: 'q-options' }, buttons),
      feedback,
      h('div', { class: 'q-foot' }, [nextBtn])
    ]);
  }

  /* 作答寫回：MC 與 Short 共用同一套狀態機與持久化 */
  function commitAnswer(q, isCorrect) {
    var next = mastery.applyAnswer(q, isCorrect);
    Object.assign(q, next);
    q.updatedAt = Date.now();

    session.answered += 1;
    if (isCorrect) session.correct += 1;
    else session.wrong += 1;

    MC.db.saveQuestion(q).catch(function (err) {
      dom.toast('儲存失敗：' + (err.message || err), 'bad');
    });

    updateStats();
    renderSidebarBody();
  }

  function choose(originalIndex, order, buttons, feedback, nextBtn) {
    var q = session.current;
    if (!q || session.answeredThis) return;
    session.answeredThis = true;

    var isCorrect = originalIndex === q.answer;
    var answerPosition = order.indexOf(q.answer);

    buttons.forEach(function (btn, position) {
      var original = order[position];
      btn.disabled = true;
      if (original === q.answer) btn.classList.add('is-correct');
      if (original === originalIndex && !isCorrect) btn.classList.add('is-wrong');
    });

    dom.clear(feedback);
    feedback.hidden = false;
    feedback.appendChild(h('p', {
      class: 'q-verdict ' + (isCorrect ? 'is-ok' : 'is-bad'),
      text: isCorrect
        ? '答對了'
        : '答錯了，正確答案是 ' + String.fromCharCode(65 + answerPosition)
    }));

    feedback.appendChild(h('div', { class: 'exp-list' }, order.map(function (original, position) {
      var cls = 'exp-item';
      if (original === q.answer) cls += ' is-correct';
      else if (original === originalIndex) cls += ' is-wrong';

      return h('div', { class: cls }, [
        h('div', { class: 'exp-head' }, [
          h('span', { class: 'opt-key', text: String.fromCharCode(65 + position) }),
          h('span', { text: q.options[original] })
        ]),
        h('p', {
          class: 'exp-text',
          text: q.explanations && q.explanations[original] ? q.explanations[original] : '（沒有提供解釋）'
        })
      ]);
    })));

    nextBtn.hidden = false;
    commitAnswer(q, isCorrect);
  }

  /* ---------------- 流程 ---------------- */

  function renderQuestion() {
    if (!session || !mainHost) return;
    session.answeredThis = false;
    dom.clear(mainHost);

    if (session.current.type === 'short') {
      mainHost.appendChild(buildShortCard(session.current));
      return;
    }
    mainHost.appendChild(buildMcCard(session.current));
  }

  function advance() {
    if (!session) return;

    var questions = scopeQuestions();
    var next = scheduler.nextQuestion(questions);

    /* 加權模式下避免連續抽中同一題（仍有其他候選時） */
    if (next && next.mode === 'weighted' && session.current && questions.length > 1) {
      var pool = scheduler.buildWeightedPool(questions).filter(function (q) {
        return q.uid !== session.current.uid;
      });
      if (pool.length) {
        next = { question: scheduler.pickWeighted(pool), mode: 'weighted', poolSize: pool.length };
      }
    }

    if (!next) {
      renderFinished();
      return;
    }
    session.current = next.question;
    session.mode = next.mode;
    renderQuestion();
  }

  function renderFinished() {
    var total = session.answered;
    var acc = total ? session.correct / total : null;
    session.current = null;
    dom.clear(mainHost);

    mainHost.appendChild(h('section', { class: 'panel question-card finished-card' }, [
      h('h2', { text: '這個範圍已完成' }),
      h('p', {
        class: 'muted small',
        text: '範圍內已無 N/A 題目，且加權池已清空（所有題目都達到 100%）。'
      }),
      h('div', { class: 'stat-grid', style: { marginTop: '16px' } }, [
        dom.statCard('本輪作答', total),
        dom.statCard('答對', session.correct),
        dom.statCard('答錯', session.wrong),
        dom.statCard('正確率', acc === null ? '—' : util.formatPct(acc))
      ]),
      h('div', { class: 'q-foot' }, [
        h('button', { type: 'button', class: 'btn btn-ghost', text: '再練一次', onclick: restart }),
        h('button', { type: 'button', class: 'btn btn-primary', text: '回到範圍選擇', onclick: stop })
      ])
    ]));
  }

  function restart() {
    session.answered = 0;
    session.correct = 0;
    session.wrong = 0;
    session.expanded = {};
    updateStats();
    renderSidebarBody();
    advance();
  }

  function renderShell() {
    var host = document.getElementById('view-root');
    dom.clear(host);

    asideEl = buildSidebar();
    mainHost = h('div', { class: 'focus-card-host' });
    statsEl = h('span', { class: 'focus-stats' });

    var topbar = h('div', { class: 'focus-topbar' }, [
      h('button', {
        type: 'button', class: 'btn btn-sm btn-ghost', text: '☰ 進度',
        onclick: toggleSidebar
      }),
      statsEl,
      h('span', { class: 'spacer' }),
      h('span', { class: 'tiny dim', text: 'Focus mode' })
    ]);

    host.appendChild(h('div', { class: 'focus-shell' }, [
      asideEl,
      h('div', { class: 'focus-main' }, [topbar, mainHost])
    ]));

    updateStats();
    renderSidebarBody();
  }

  function start(ctx, questions) {
    if (!questions || !questions.length) {
      dom.toast('請先勾選至少一題', 'bad');
      return;
    }

    session = {
      ctx: ctx,
      uids: {},
      current: null,
      mode: 'queue',
      answered: 0,
      correct: 0,
      wrong: 0,
      answeredThis: false,
      sidebarOpen: true,
      expanded: {}
    };
    questions.forEach(function (q) { session.uids[q.uid] = true; });

    document.body.classList.add('focus-mode');
    if (window.location.hash !== '#/quiz') MC.router.navigate('/quiz');

    renderShell();

    var next = scheduler.nextQuestion(scopeQuestions());
    if (!next) {
      renderFinished();
      return;
    }
    session.current = next.question;
    session.mode = next.mode;
    renderQuestion();
  }

  function stop() {
    var ctx = session ? session.ctx : null;
    document.body.classList.remove('focus-mode');
    session = null;
    asideEl = null;
    sidebarBodyEl = null;
    mainHost = null;
    statsEl = null;

    if (ctx) ctx.refresh();
    else MC.router.render();
  }

  MC.practice = {
    start: start,
    stop: stop,
    isActive: function () { return !!session; }
  };
})(typeof window !== 'undefined' ? window : this);
