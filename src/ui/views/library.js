/* ReviseMC · ui/views/library.js — 題庫頁（P0：佔位） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  MC.views = MC.views || {};

  MC.views.library = {
    render: function (host, ctx) {
      dom.clear(host);

      host.appendChild(dom.pageHead({
        title: '題庫',
        desc: '匯入後的題目清單，依 Lecture / Topic 分組檢視。',
        actions: [
          h('button', {
            type: 'button', class: 'btn btn-ghost', text: '匯入 JSONL',
            onclick: function () { ctx.app.openImport(); }
          })
        ]
      }));

      if (!ctx.state.courses.length) {
        host.appendChild(dom.emptyState({
          title: '還沒有任何 Course',
          desc: '建立 Course 後再匯入題庫。',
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
          id: 'library-table',
          phase: 'P2',
          title: '題目列表',
          desc: '匯入成功後，這裡會按 Lecture → Topic → questionId 排序顯示題目與完成度。',
          items: [
            '搜尋（題目文字 / tag / questionId）',
            'Lecture / Topic 篩選',
            '每題顯示 mastery、appear、correct、streak',
            '點擊展開選項與解釋'
          ]
        }),
        dom.placeholderPanel({
          id: 'library-edit',
          phase: 'P5',
          title: '編輯與分類維護',
          desc: '修改題目內容、合併 Topic、清除完成度。',
          items: ['編輯題目（保留 appear / correct）', '手動合併 Topic', 'Scoped reset']
        })
      ]));
    }
  };
})(typeof window !== 'undefined' ? window : this);
