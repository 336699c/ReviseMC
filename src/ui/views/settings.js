/* ReviseMC · ui/views/settings.js — 設定頁（P0：佔位） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  MC.views = MC.views || {};

  MC.views.settings = {
    render: function (host, ctx) {
      dom.clear(host);

      host.appendChild(dom.pageHead({
        title: '設定',
        desc: '課程管理、儲存狀態與資料維護。',
        actions: []
      }));

      host.appendChild(h('div', { class: 'stack' }, [
        dom.placeholderPanel({
          id: 'settings-courses',
          phase: 'P1',
          title: '課程管理',
          desc: '建立 / 改名 / 刪除 Course，並顯示儲存後端與用量。',
          items: ['Course 清單', 'IndexedDB 後端狀態', 'navigator.storage.estimate()']
        }),
        dom.placeholderPanel({
          id: 'settings-quarantine',
          phase: 'P2',
          title: '匯入隔離區（Quarantine）',
          desc: '匯入時被隔離的壞行會連同行號與原因保存在這裡。',
          items: ['壞行清單（行號 / 原因 / 原始內容）', '清除隔離紀錄']
        }),
        dom.placeholderPanel({
          id: 'settings-maintenance',
          phase: 'P5',
          title: '分類維護與重置',
          desc: 'Topic 合併、Scoped reset。',
          items: ['合併 Topic', '按 Lecture / Topic 重置完成度']
        })
      ]));
    }
  };
})(typeof window !== 'undefined' ? window : this);
