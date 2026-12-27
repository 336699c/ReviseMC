/* ReviseMC · ui/views/quiz.js — 練習頁（P0：範圍與答題卡佔位） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  MC.views = MC.views || {};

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

      var naCount = ctx.state.questions.filter(function (q) { return (q.appear | 0) === 0; }).length;

      host.appendChild(h('div', { class: 'stack' }, [
        h('div', { class: 'stat-grid' }, [
          dom.statCard('題目總數', ctx.state.questions.length),
          dom.statCard('未作答 (N/A)', naCount),
          dom.statCard('已作答', ctx.state.questions.length - naCount)
        ]),
        ctx.state.questions.length === 0
          ? dom.emptyState({
            title: '這個 Course 還沒有題目',
            desc: '貼入 LLM 產生的 JSONL 題庫即可開始練習。',
            actions: [h('button', {
              type: 'button', class: 'btn btn-primary', text: '匯入 JSONL',
              onclick: function () { ctx.app.openImport(); }
            })]
          })
          : null,
        dom.placeholderPanel({
          id: 'scope-picker',
          phase: 'P3a',
          title: '練習範圍選擇',
          desc: '勾選 Lecture / Topic / 個別題目，並顯示範圍內的 N/A 數與加權池大小。',
          items: [
            'Lecture 全選 / 取消',
            'Topic 層級勾選（含 no tag）',
            '個別題目勾選',
            '範圍摘要：總題數 / 未作答 / 已封存'
          ]
        }),
        dom.placeholderPanel({
          id: 'question-card',
          phase: 'P3b',
          title: '答題卡（MC / Short）',
          desc: '點選選項即時紅綠標示，並展開該選項與正確答案的解釋。',
          items: [
            'MC 選項回饋與逐項解釋',
            'Short 題自評 O / X（P4）',
            '作答後寫回 appear / correct / streak / mastery',
            '本輪 session 摘要'
          ]
        })
      ]));
    }
  };
})(typeof window !== 'undefined' ? window : this);
