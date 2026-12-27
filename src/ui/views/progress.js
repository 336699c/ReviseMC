/* ReviseMC · ui/views/progress.js — 進度頁（P0：佔位） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  MC.views = MC.views || {};

  MC.views.progress = {
    render: function (host, ctx) {
      dom.clear(host);

      host.appendChild(dom.pageHead({
        title: '進度',
        desc: '每個 Lecture / Topic 的完成度與正確率。',
        actions: []
      }));

      if (!ctx.state.courses.length) {
        host.appendChild(dom.emptyState({
          title: '還沒有任何 Course',
          desc: '建立 Course 並匯入題庫後，這裡會顯示進度。',
          actions: [
            h('button', {
              type: 'button', class: 'btn btn-primary', text: '建立 Course',
              onclick: function () { ctx.app.openCreateCourse(); }
            })
          ]
        }));
        return;
      }

      host.appendChild(h('div', { class: 'stack' }, [
        dom.placeholderPanel({
          id: 'progress-overview',
          phase: 'P4',
          title: '整體概況',
          desc: '題目總數、已作答、已封存、平均完成度。',
          items: ['總題數 / 已作答 / 已封存', '平均 mastery', '整體 accuracy']
        }),
        dom.placeholderPanel({
          id: 'progress-by-topic',
          phase: 'P4',
          title: 'Lecture / Topic 進度',
          desc: '以 completedCount / totalCount 與平均 % 呈現，並標明計算口徑。',
          items: ['每個 Topic 的進度條', 'mastery 分佈（NA / 0 / 0.33 / 0.5 / 0.66 / 1.0）', '待加強清單']
        })
      ]));
    }
  };
})(typeof window !== 'undefined' ? window : this);
