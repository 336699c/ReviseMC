/* ReviseMC · ui/import-flow.js — 貼上 / 選檔 → 匯入 → 結果報告 */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  var SAMPLE = [
    '{"type":"header","lecture":"5","topics":["Deadlock","Banker Algorithm"]}',
    '{"tag":"5a","q":"以下哪項是 deadlock 的必要條件？","options":["Mutual exclusion","Paging","Thrashing","Fragmentation"],"explanations":["四必要條件之一","這是記憶體管理","這是排程問題","這是記憶體碎片"],"answer":0}'
  ].join('\n');

  function quarantineRows(items) {
    return items.map(function (item) {
      return h('tr', null, [
        h('td', { class: 'mono tiny', text: String(item.lineNo) }),
        h('td', { class: 'small', text: item.reason }),
        h('td', { class: 'mono tiny dim', style: { wordBreak: 'break-all', maxWidth: '280px' }, text: item.raw })
      ]);
    });
  }

  function showReport(out, course) {
    var summary = out.parsed.summary;
    var body = [
      h('p', { class: 'small muted', text: '課程：' + course.name }),
      h('div', { class: 'stat-grid' }, [
        dom.statCard('入庫題目', out.written),
        dom.statCard('新增 Topic', summary.newTopics),
        dom.statCard('隔離行', summary.quarantine),
        dom.statCard('Header', summary.headers),
        dom.statCard('自動修復', summary.repaired || 0)
      ])
    ];

    if (summary.repaired) {
      body.push(h('p', {
        class: 'small',
        style: { marginTop: '8px', color: 'var(--warn)' },
        text: '其中 ' + summary.repaired + ' 個物件的格式有問題（例如字串內真正的換行、尾隨逗號），已自動修復後入庫。'
      }));
    }

    if (out.parsed.newTopics.length) {
      body.push(h('div', { class: 'field' }, [
        h('label', { text: '新增 / 沿用的 Topic' }),
        h('div', { class: 'row' }, out.parsed.newTopics.map(function (topic) {
          return h('span', { class: 'badge badge-accent', text: topic.lectureTopicId + ' · ' + topic.displayName });
        }))
      ]));
    }

    if (out.parsed.quarantine.length) {
      body.push(h('div', { class: 'field' }, [
        h('label', { text: '隔離區（未入庫）' }),
        h('table', { class: 'table' }, [
          h('thead', null, h('tr', null, [
            h('th', { text: '行號' }),
            h('th', { text: '原因' }),
            h('th', { text: '原始內容' })
          ])),
          h('tbody', null, quarantineRows(out.parsed.quarantine))
        ])
      ]));
    }

    dom.modal({
      title: '匯入結果',
      body: body,
      actions: [{ label: '完成', variant: 'primary' }]
    });
  }

  function open(ctx) {
    if (!ctx.state.course) {
      dom.modal({
        title: '先建立課程',
        body: [h('p', { class: 'muted', text: '題庫需要掛在某個 Course 之下。先建立一個，再匯入 JSONL。' })],
        actions: [{
          label: '建立 Course',
          variant: 'primary',
          onClick: function () {
            setTimeout(function () { ctx.app.openCreateCourse(); }, 0);
          }
        }]
      });
      return;
    }

    var course = ctx.state.course;
    var textarea = h('textarea', { class: 'textarea', spellcheck: 'false', placeholder: SAMPLE });
    var fileInput = h('input', {
      type: 'file', accept: '.jsonl,.json,.txt', style: { display: 'none' }
    });
    var status = h('p', { class: 'small muted', text: '貼上 JSONL，或選擇檔案；壞行只會被隔離，不影響其他行。' });

    var handle = dom.modal({
      title: '匯入 JSONL · ' + course.name,
      body: [
        h('div', { class: 'row' }, [
          h('button', {
            type: 'button', class: 'btn btn-ghost btn-sm', text: '選擇檔案…',
            onclick: function () { fileInput.click(); }
          }),
          h('button', {
            type: 'button', class: 'btn btn-sm', text: '複製 LLM 出題 Prompt',
            onclick: function () {
              if (!MC.llmPrompt) {
                dom.toast('Prompt 模組尚未載入', 'bad');
                return;
              }
              MC.llmPrompt.copy().then(function (ok) {
                if (ok) dom.toast('已複製出題 Prompt，貼給 LLM 即可', 'ok');
                else MC.llmPrompt.showManual();
              });
            }
          }),
          h('span', { class: 'tiny dim', text: '支援 .jsonl / .json / .txt' })
        ]),
        status,
        textarea,
        h('p', {
          class: 'tiny dim',
          text: 'Prompt 會要求 LLM 輸出 header + MC / Short 題目行；格式說明見 docs/import-format.md。'
        }),
        fileInput
      ],
      actions: [
        { label: '取消' },
        { label: '開始匯入', variant: 'primary', close: false, onClick: function () { run(); return false; } }
      ]
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        textarea.value = String(reader.result || '');
        status.textContent = '已載入 ' + file.name + '（' + textarea.value.length + ' 字元）';
      };
      reader.onerror = function () { dom.toast('讀取檔案失敗', 'bad'); };
      reader.readAsText(file);
    });

    function run() {
      var text = textarea.value;
      if (!text.trim()) {
        dom.toast('請先貼上 JSONL 內容', 'bad');
        return;
      }
      status.textContent = '解析並寫入中…';

      MC.importer.importText(course.courseId, text).then(function (out) {
        handle.close();
        return ctx.app.reloadCourses().then(function () {
          ctx.refresh();
          showReport(out, course);
        });
      }).catch(function (err) {
        console.error('[ReviseMC] 匯入失敗', err);
        status.textContent = '匯入失敗：' + (err.message || err);
        dom.toast('匯入失敗：' + (err.message || err), 'bad');
      });
    }
  }

  MC.importFlow = { open: open };
})(typeof window !== 'undefined' ? window : this);
