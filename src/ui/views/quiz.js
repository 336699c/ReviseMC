/* ReviseMC · ui/views/quiz.js — 練習頁（P3a：範圍選擇 + 抽題摘要） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;
  var util = MC.util;
  var mastery = MC.mastery;
  var scheduler = MC.scheduler;

  MC.views = MC.views || {};

  /* 範圍選擇只存在記憶體中（切換 course 會重設） */
  var scopeState = { courseId: null, selected: null };

  function ensureScope(courseId, questions) {
    if (scopeState.courseId !== courseId || !scopeState.selected) {
      scopeState.courseId = courseId;
      scopeState.selected = {};
      questions.forEach(function (q) { scopeState.selected[q.uid] = true; });
      return scopeState.selected;
    }

    var next = {};
    questions.forEach(function (q) {
      next[q.uid] = scopeState.selected[q.uid] === undefined ? true : scopeState.selected[q.uid];
    });
    scopeState.selected = next;
    return next;
  }

  function masteryBadgeClass(value) {
    if (value === '1.0') return 'badge badge-accent';
    if (value === '0') return 'badge badge-bad';
    if (value === 'NA' || value === undefined || value === null) return 'badge';
    return 'badge badge-warn';
  }

  function buildScopePanel(ctx, selected) {
    var questions = ctx.state.questions;
    var groups = MC.group.byLecture(questions);

    var lectureRows = [];
    var topicRows = [];
    var questionBoxes = [];

    var summaryEl = h('span', { class: 'hint' });
    var startBtn = h('button', { type: 'button', class: 'btn btn-primary', text: '開始練習' });

    function selectedQuestions() {
      return questions.filter(function (q) { return !!selected[q.uid]; });
    }

    function sync() {
      lectureRows.forEach(function (row) {
        var count = 0;
        row.uids.forEach(function (uid) { if (selected[uid]) count += 1; });
        row.el.checked = row.uids.length > 0 && count === row.uids.length;
        row.el.indeterminate = count > 0 && count < row.uids.length;
      });

      topicRows.forEach(function (row) {
        var count = 0;
        row.uids.forEach(function (uid) { if (selected[uid]) count += 1; });
        row.el.checked = row.uids.length > 0 && count === row.uids.length;
        row.el.indeterminate = count > 0 && count < row.uids.length;
      });

      questionBoxes.forEach(function (box) { box.el.checked = !!selected[box.uid]; });

      var info = scheduler.describe(selectedQuestions());
      summaryEl.textContent = '已選 ' + info.total + ' 題 · 未作答 ' + info.notStarted +
        ' · 加權池 ' + info.poolSize + ' · 已封存 ' + info.mastered;
      startBtn.disabled = info.total === 0;
      return info;
    }

    function setAll(value) {
      questions.forEach(function (q) { selected[q.uid] = value; });
      sync();
    }

    var tree = h('div', { class: 'scope-tree' });

    groups.forEach(function (group) {
      var lectureUids = [];
      group.topicList.forEach(function (topic) {
        topic.items.forEach(function (q) { lectureUids.push(q.uid); });
      });

      var lectureCb = h('input', { type: 'checkbox', 'aria-label': 'Lecture ' + group.lecture });
      lectureRows.push({ el: lectureCb, uids: lectureUids });
      lectureCb.addEventListener('click', function (ev) { ev.stopPropagation(); });
      lectureCb.addEventListener('change', function () {
        lectureUids.forEach(function (uid) { selected[uid] = lectureCb.checked; });
        sync();
      });

      var details = h('details', { class: 'scope-lecture' }, [
        h('summary', null, [
          lectureCb,
          h('span', { text: 'Lecture ' + group.lecture }),
          h('span', { class: 'badge', text: group.count + ' 題' })
        ])
      ]);

      group.topicList.forEach(function (topic) {
        var topicUids = topic.items.map(function (q) { return q.uid; });
        var topicCb = h('input', { type: 'checkbox', 'aria-label': 'Topic ' + topic.label });
        topicRows.push({ el: topicCb, uids: topicUids });
        topicCb.addEventListener('click', function (ev) { ev.stopPropagation(); });
        topicCb.addEventListener('change', function () {
          topicUids.forEach(function (uid) { selected[uid] = topicCb.checked; });
          sync();
        });

        var qList = h('div', { class: 'scope-qlist' }, topic.items.map(function (q) {
          var box = h('input', { type: 'checkbox' });
          questionBoxes.push({ el: box, uid: q.uid });
          box.addEventListener('change', function () {
            selected[q.uid] = box.checked;
            sync();
          });

          return h('label', { class: 'scope-q' }, [
            box,
            h('span', { class: 'mono tiny dim', text: q.questionId }),
            h('span', { class: 'scope-q-text', text: q.prompt }),
            h('span', { class: masteryBadgeClass(q.mastery), text: mastery.label(q.mastery) })
          ]);
        }));

        details.appendChild(h('details', { class: 'scope-topic' }, [
          h('summary', null, [
            topicCb,
            h('span', { class: 'badge badge-accent', text: topic.label }),
            h('span', { text: topic.name }),
            h('span', { class: 'hint', style: { marginLeft: 'auto' }, text: topic.items.length + ' 題' })
          ]),
          qList
        ]));
      });

      tree.appendChild(details);
    });

    startBtn.addEventListener('click', function () {
      if (typeof ctx.app.startPractice === 'function') {
        ctx.app.startPractice(selectedQuestions());
      } else {
        dom.toast('答題介面會在 Phase 3b 開放');
      }
    });

    var panel = h('section', { class: 'panel scope-panel' }, [
      h('div', { class: 'panel-head' }, [
        h('h3', { text: '練習範圍' }),
        h('div', { class: 'row' }, [
          h('button', {
            type: 'button', class: 'btn btn-sm btn-ghost', text: '全選',
            onclick: function () { setAll(true); }
          }),
          h('button', {
            type: 'button', class: 'btn btn-sm btn-ghost', text: '全不選',
            onclick: function () { setAll(false); }
          })
        ])
      ]),
      groups.length ? tree : h('p', { class: 'small muted', text: '沒有可選題目。' }),
      h('div', { class: 'scope-foot' }, [
        summaryEl,
        h('span', { class: 'spacer' }),
        h('span', { class: 'tiny dim', text: '開始後進入 focus mode' }),
        startBtn
      ])
    ]);

    sync();
    return panel;
  }

  MC.views.quiz = {
    render: function (host, ctx) {
      dom.clear(host);

      host.appendChild(dom.pageHead({
        title: '練習',
        desc: '先清 N/A，再按完成度加權抽題；範圍外的題目永不抽取。',
        actions: [
          h('button', {
            type: 'button', class: 'btn btn-primary', text: '匯入 JSONL',
            onclick: function () { ctx.app.openImport(); }
          })
        ]
      }));

      if (!ctx.state.courses.length) {
        host.appendChild(dom.emptyState({
          title: '先建立一個 Course',
          desc: '題庫、完成度與統計都以 Course 為單位隔離。',
          actions: [
            h('button', {
              type: 'button', class: 'btn btn-primary', text: '建立 Course',
              onclick: function () { ctx.app.openCreateCourse(); }
            })
          ]
        }));
        return;
      }

      var questions = ctx.state.questions;

      if (!questions.length) {
        host.appendChild(dom.emptyState({
          title: '這個 Course 還沒有題目',
          desc: '貼入 LLM 產生的 JSONL 題庫即可開始練習。',
          actions: [
            h('button', {
              type: 'button', class: 'btn btn-primary', text: '匯入 JSONL',
              onclick: function () { ctx.app.openImport(); }
            })
          ]
        }));
        return;
      }

      var summary = mastery.summarize(questions);
      var selected = ensureScope(ctx.state.currentCourseId, questions);

      host.appendChild(h('div', { class: 'stack' }, [
        h('div', { class: 'stat-grid' }, [
          dom.statCard('題目總數', summary.total),
          dom.statCard('未作答 (N/A)', summary.notStarted),
          dom.statCard('已封存', summary.mastered),
          dom.statCard('平均完成度', util.formatPct(summary.avg))
        ]),
        buildScopePanel(ctx, selected),
        h('section', { class: 'panel' }, [
          h('div', { class: 'panel-head' }, [h('h3', { text: '練習方式' })]),
          h('ul', { class: 'key-list' }, [
            h('li', { text: '按「開始練習」進入 focus mode：頂部 bar 隱藏，左側只保留 sidebar。' }),
            h('li', { text: 'sidebar 顯示每個 Lecture 的進度；點擊 Lecture 才展開各 Tag 進度（每次開合都會重新收合）。' }),
            h('li', { text: 'MC 題點選項即時紅綠標示並展開逐項解釋；Short 題自行對照要點自評 O / X。' }),
            h('li', { text: '按「離開」回到 dashboard；作答結果會即時寫入 IndexedDB。' })
          ])
        ])
      ]));
    }
  };
})(typeof window !== 'undefined' ? window : this);
