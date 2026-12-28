/* ReviseMC · ui/backup.js — 匯出 JSONL / JSON bundle、匯入 bundle（P6） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = h('a', { href: url, download: filename });
    document.body.appendChild(link);
    link.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      if (link.parentNode) link.parentNode.removeChild(link);
    }, 0);
  }

  function safeName(name) {
    return String(name || 'reviseMC').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || 'reviseMC';
  }

  function isQuotaError(err) {
    var text = String((err && err.name) || '') + ' ' + String((err && err.message) || '');
    return /quota/i.test(text);
  }

  function exportJsonl(ctx) {
    if (!ctx.state.questions.length) {
      dom.toast('這個課程沒有題目可匯出', 'bad');
      return;
    }
    download(
      safeName(ctx.state.course.name) + '.jsonl',
      MC.exporter.toJsonl(ctx.state.topics, ctx.state.questions),
      'application/jsonl;charset=utf-8'
    );
    dom.toast('已下載題庫 JSONL', 'ok');
  }

  function exportBundle(ctx) {
    if (!ctx.state.questions.length) {
      dom.toast('這個課程沒有題目可匯出', 'bad');
      return;
    }
    var bundle = MC.exporter.toBundle(ctx.state.course, ctx.state.topics, ctx.state.questions);
    download(
      safeName(ctx.state.course.name) + '.bundle.json',
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
    dom.toast('已下載 JSON bundle（含完成度）', 'ok');
  }

  /* 把 bundle 寫成一個全新的 course：重新配 id，統計沿用，mastery 由計數器重算 */
  function writeBundle(course, parsed) {
    var records = MC.exporter.toImportRecords(course.courseId, parsed);
    return MC.db.writeImport({
      topics: records.topics,
      questions: records.questions,
      quarantine: []
    });
  }

  function importBundle(ctx, text) {
    var parsed;
    try {
      parsed = MC.exporter.parseBundle(text);
    } catch (err) {
      dom.toast('匯入失敗：' + err.message, 'bad');
      return;
    }

    dom.confirmDialog({
      title: '匯入 JSON bundle',
      message: '會建立新課程「' + parsed.courseName + '（還原）」，包含 ' +
        parsed.questions.length + ' 題與 ' + parsed.topics.length + ' 個 Topic（完成度一併還原）。',
      confirmLabel: '匯入'
    }).then(function (ok) {
      if (!ok) return null;

      return MC.db.createCourse(parsed.courseName + '（還原）').then(function (course) {
        return writeBundle(course, parsed).then(function () { return course; });
      }).then(function (course) {
        MC.db.writeLastCourseId(course.courseId);
        dom.toast('已匯入 ' + parsed.questions.length + ' 題', 'ok');
        return ctx.app.reloadCourses();
      }).then(function () {
        ctx.refresh();
      }).catch(function (err) {
        console.error('[ReviseMC] bundle 匯入失敗', err);
        dom.toast('匯入失敗：' + (err.message || err), 'bad');
        if (isQuotaError(err)) {
          ctx.app.showBanner(
            '瀏覽器儲存空間不足（QuotaExceeded）。請先匯出備份，再到「設定 → 課程管理」刪除不需要的課程後重試。',
            'danger'
          );
        }
      });
    });
  }

  function panel(ctx) {
    var head = h('div', { class: 'panel-head' }, [
      h('h3', { text: '備份與匯出' }),
      h('span', { class: 'hint', text: ctx.state.course ? ctx.state.course.name : '尚未選擇課程' })
    ]);

    if (!ctx.state.course) {
      return h('section', { class: 'panel' }, [
        head,
        h('p', { class: 'small muted', text: '建立或選擇一個 Course 後，才能匯出備份。' })
      ]);
    }

    var fileInput = h('input', {
      type: 'file', accept: '.json,application/json', style: { display: 'none' }
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { importBundle(ctx, String(reader.result || '')); };
      reader.onerror = function () { dom.toast('讀取檔案失敗', 'bad'); };
      reader.readAsText(file);
      fileInput.value = '';
    });

    return h('section', { class: 'panel' }, [
      head,
      h('div', { class: 'row' }, [
        h('button', {
          type: 'button', class: 'btn btn-ghost btn-sm', text: '下載題庫 JSONL',
          onclick: function () { exportJsonl(ctx); }
        }),
        h('button', {
          type: 'button', class: 'btn btn-ghost btn-sm', text: '下載 JSON bundle（含完成度）',
          onclick: function () { exportBundle(ctx); }
        }),
        h('button', {
          type: 'button', class: 'btn btn-sm', text: '匯入 bundle…',
          onclick: function () { fileInput.click(); }
        }),
        fileInput
      ]),
      h('ul', { class: 'key-list', style: { marginTop: '10px' } }, [
        h('li', { text: 'JSONL：只有題庫，可再貼回「匯入 JSONL」；不含完成度。' }),
        h('li', { text: 'JSON bundle：題庫 + appear / correct / streak，匯入時會建立新課程並還原完成度。' }),
        h('li', { text: '資料只存在這個瀏覽器；換裝置或清除網站資料前，請先下載 bundle。' })
      ])
    ]);
  }

  MC.backup = {
    panel: panel,
    exportJsonl: exportJsonl,
    exportBundle: exportBundle,
    importBundle: importBundle
  };
})(typeof window !== 'undefined' ? window : this);
