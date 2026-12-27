/* ReviseMC · ui/views/settings.js — 設定頁（P1：儲存層與課程管理） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  MC.views = MC.views || {};

  function formatBytes(bytes) {
    if (bytes === null || bytes === undefined || isNaN(bytes)) return '—';
    var units = ['B', 'KB', 'MB', 'GB', 'TB'];
    var value = Number(bytes);
    var i = 0;
    while (value >= 1024 && i < units.length - 1) { value /= 1024; i += 1; }
    return (i === 0 ? String(value) : value.toFixed(1)) + ' ' + units[i];
  }

  function storagePanel(ctx) {
    var state = ctx.state;
    var isIdb = state.backend === 'indexeddb';

    var badge = h('span', {
      class: 'badge ' + (isIdb ? 'badge-accent' : 'badge-warn'),
      text: isIdb ? 'IndexedDB' : '記憶體模式'
    });

    var usage = h('p', { class: 'small muted', text: '用量：讀取中…' });
    var persisted = h('p', { class: 'small muted', text: '持久化：—' });

    var info = MC.db.storageInfo();

    if (info.estimated) {
      info.estimated.then(function (est) {
        usage.textContent = est
          ? '用量：' + formatBytes(est.usage) + ' / 配額 ' + formatBytes(est.quota)
          : '用量：無法取得';
      });
    } else {
      usage.textContent = '用量：此瀏覽器不支援 storage.estimate()';
    }

    if (info.persisted) {
      info.persisted.then(function (ok) {
        persisted.textContent = '持久化：' + (ok ? '已授權（瀏覽器不會自動清除）' : '未授權（可能被瀏覽器回收）');
      });
    }

    return h('section', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [
        h('h3', { text: '儲存層' }),
        badge
      ]),
      h('div', { class: 'stack', style: { gap: '6px' } }, [
        h('p', { class: 'small muted', text: '資料庫：' + MC.db.DB_NAME + ' · schema v' + MC.db.DB_VERSION }),
        usage,
        persisted,
        isIdb ? null : h('p', {
          class: 'small',
          style: { color: 'var(--warn)' },
          text: '目前為記憶體模式，資料不會跨重新載入保存。建議用本機靜態伺服器（例如 python -m http.server）開啟。'
        }),
        h('div', { class: 'row' }, [
          h('button', {
            type: 'button', class: 'btn btn-ghost btn-sm', text: '要求持久化儲存',
            onclick: function () {
              MC.db.requestPersist().then(function (ok) {
                dom.toast(ok ? '已取得持久化授權' : '瀏覽器未授予持久化', ok ? 'ok' : null);
                ctx.refresh();
              });
            }
          })
        ])
      ])
    ]);
  }

  function coursesPanel(ctx) {
    var state = ctx.state;

    var head = h('div', { class: 'panel-head' }, [
      h('h3', { text: '課程管理' }),
      h('button', {
        type: 'button', class: 'btn btn-primary btn-sm', text: '＋ 新課程',
        onclick: function () { ctx.app.openCreateCourse(); }
      })
    ]);

    if (!state.courses.length) {
      return h('section', { class: 'panel' }, [head, dom.emptyState({
        title: '還沒有任何 Course',
        desc: 'Course 是題庫與完成度的隔離單位。先建立一個再匯入題目。'
      })]);
    }

    var rows = state.courses.map(function (course) {
      var isCurrent = course.courseId === state.currentCourseId;
      return h('tr', null, [
        h('td', null, [
          h('div', { class: 'row', style: { gap: '8px' } }, [
            h('span', { text: course.name }),
            isCurrent ? h('span', { class: 'badge badge-accent', text: '目前' }) : null
          ])
        ]),
        h('td', { class: 'tiny dim mono', text: MC.util.formatDateTime(course.createdAt) }),
        h('td', { style: { textAlign: 'right', whiteSpace: 'nowrap' } }, [
          h('button', {
            type: 'button', class: 'btn btn-sm btn-ghost', text: '改名',
            onclick: function () { ctx.app.openRenameCourse(course); }
          }),
          h('button', {
            type: 'button', class: 'btn btn-sm btn-danger', text: '刪除',
            style: { marginLeft: '6px' },
            onclick: function () { ctx.app.confirmDeleteCourse(course); }
          })
        ])
      ]);
    });

    return h('section', { class: 'panel' }, [
      head,
      h('table', { class: 'table' }, [
        h('thead', null, h('tr', null, [
          h('th', { text: '名稱' }),
          h('th', { text: '建立時間' }),
          h('th', { text: '', style: { textAlign: 'right' } })
        ])),
        h('tbody', null, rows)
      ])
    ]);
  }

  function courseDataPanel(ctx) {
    var s = ctx.state;
    if (!s.course) return null;

    return h('section', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [
        h('h3', { text: '目前課程資料' }),
        h('span', { class: 'hint', text: s.course.name })
      ]),
      h('div', { class: 'stat-grid' }, [
        dom.statCard('Topics', s.topics.length),
        dom.statCard('題目', s.questions.length),
        dom.statCard('隔離行', s.quarantine.length)
      ])
    ]);
  }

  MC.views.settings = {
    render: function (host, ctx) {
      dom.clear(host);

      host.appendChild(dom.pageHead({
        title: '設定',
        desc: '課程管理、儲存狀態與資料維護。'
      }));

      var stack = h('div', { class: 'stack' }, [
        storagePanel(ctx),
        coursesPanel(ctx),
        courseDataPanel(ctx),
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
          desc: 'Topic 合併、Scoped reset（保留 appear / correct）。',
          items: ['手動合併 Topic', '按 Lecture / Topic 重置完成度']
        })
      ]);

      host.appendChild(stack);
    }
  };
})(typeof window !== 'undefined' ? window : this);
