/* ReviseMC · app.js — 啟動、儲存層初始化、課程狀態、頁首與 view 掛載 */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  var App = {
    phase: 'P6',
    phaseLabel: 'backup & resilience',

    state: {
      ready: false,
      backend: 'none',
      backendLabel: '未連接儲存層',
      courses: [],
      currentCourseId: null,
      course: null,
      topics: [],
      questions: [],
      quarantine: []
    },

    ctx: null,

    /* ---------------- boot ---------------- */

    init: function () {
      var self = this;

      this.ctx = {
        app: this,
        state: this.state,
        navigate: function (path) { MC.router.navigate(path); },
        refresh: function () { return self.refresh(); }
      };

      this.bindHeader();
      this.setupCrossTab();
      this.renderFooter();

      this.boot().catch(function (err) {
        console.error('[ReviseMC] 啟動失敗', err);
        self.showBanner('啟動失敗：' + (err && err.message ? err.message : err), 'danger');
      });
    },

    boot: function () {
      var self = this;

      return MC.db.init().then(function (info) {
        self.state.backend = info.kind;
        self.state.backendLabel = info.kind === 'indexeddb' ? 'IndexedDB' : '記憶體（不保存）';

        if (info.kind !== 'indexeddb') {
          self.showBanner(
            '此環境無法使用 IndexedDB（' + (info.error || '未知原因') +
            '）。目前改用記憶體模式：功能可用，但重新載入頁面後資料會消失。',
            'warn'
          );
        }

        return self.reloadCourses();
      }).then(function () {
        MC.router.start({
          '/quiz': function (host) { self.renderView('quiz', host); },
          '/library': function (host) { self.renderView('library', host); },
          '/progress': function (host) { self.renderView('progress', host); },
          '/settings': function (host) { self.renderView('settings', host); }
        }, '/quiz');
        self.state.ready = true;
      });
    },

    showBanner: function (message, kind) {
      var banner = document.getElementById('env-banner');
      if (!banner) return;
      if (!message) { banner.hidden = true; banner.textContent = ''; return; }
      banner.hidden = false;
      banner.className = 'env-banner' + (kind === 'danger' ? ' is-danger' : '');
      banner.textContent = message;
    },

    /* ---------------- 多分頁同步 ---------------- */

    setupCrossTab: function () {
      var self = this;
      if (typeof BroadcastChannel === 'undefined') return;

      var channel;
      try {
        channel = new BroadcastChannel('reviseMC');
      } catch (err) {
        return;
      }

      channel.onmessage = function (ev) {
        if (!ev.data || ev.data.type !== 'data-changed') return;
        self.showBanner(
          '另一個分頁更新了資料（課程 / 題庫 / 分類）。請按 F5 重新載入，避免兩邊狀態不一致。',
          'warn'
        );
      };

      MC.db.setChangeListener(function () {
        channel.postMessage({ type: 'data-changed', at: Date.now() });
      });
    },

    /* ---------------- header ---------------- */

    bindHeader: function () {
      var self = this;

      var select = document.getElementById('course-select');
      if (select) {
        select.addEventListener('change', function () { self.setCourse(select.value); });
      }

      var newBtn = document.getElementById('btn-new-course');
      if (newBtn) newBtn.addEventListener('click', function () { self.openCreateCourse(); });

      var importBtn = document.getElementById('btn-import');
      if (importBtn) importBtn.addEventListener('click', function () { self.openImport(); });
    },

    syncHeader: function () {
      var select = document.getElementById('course-select');
      if (!select) return;

      dom.clear(select);

      if (!this.state.courses.length) {
        select.appendChild(h('option', { value: '', text: '（尚未建立課程）' }));
        select.value = '';
        select.disabled = true;
        return;
      }

      this.state.courses.forEach(function (course) {
        select.appendChild(h('option', { value: course.courseId, text: course.name }));
      });
      select.disabled = false;
      select.value = this.state.currentCourseId || this.state.courses[0].courseId;
    },

    renderFooter: function () {
      var status = document.getElementById('footer-status');
      var phase = document.getElementById('footer-phase');
      var s = this.state;
      var parts = [];

      if (!s.courses.length) parts.push('尚未建立課程');
      else {
        parts.push(s.courses.length + ' 個課程');
        parts.push(s.questions.length + ' 題');
        parts.push(s.backendLabel);
      }
      if (status) status.textContent = parts.join(' · ');
      if (phase) phase.textContent = this.phase + ' · ' + this.phaseLabel;
    },

    /* ---------------- course data ---------------- */

    reloadCourses: function () {
      var self = this;

      return MC.db.listCourses().then(function (courses) {
        self.state.courses = courses;

        var saved = MC.db.readLastCourseId();
        var current = null;

        if (saved) {
          current = courses.filter(function (c) { return c.courseId === saved; })[0] || null;
        }
        if (!current) current = courses[0] || null;

        self.state.currentCourseId = current ? current.courseId : null;
        self.state.course = current;

        if (!current) {
          self.state.topics = [];
          self.state.questions = [];
          self.state.quarantine = [];
          return null;
        }

        MC.db.writeLastCourseId(current.courseId);
        return self.loadCourseData(current.courseId);
      });
    },

    loadCourseData: function (courseId) {
      var self = this;
      return MC.db.loadCourse(courseId).then(function (data) {
        if (self.state.currentCourseId !== courseId) return;
        self.state.topics = data.topics;
        self.state.questions = data.questions;
        self.state.quarantine = data.quarantine;
      });
    },

    setCourse: function (courseId) {
      var self = this;
      if (!courseId) return;

      this.state.currentCourseId = courseId;
      this.state.course = this.state.courses.filter(function (c) {
        return c.courseId === courseId;
      })[0] || null;
      MC.db.writeLastCourseId(courseId);

      this.loadCourseData(courseId).then(function () {
        self.refresh();
      }).catch(function (err) {
        dom.toast('載入課程失敗：' + (err.message || err), 'bad');
      });
    },

    /* ---------------- view ---------------- */

    renderView: function (name, host) {
      var view = MC.views && MC.views[name];
      if (!view) {
        host.textContent = '找不到頁面：' + name;
        return;
      }
      try {
        view.render(host, this.ctx);
      } catch (err) {
        console.error('[ReviseMC] view "' + name + '" 渲染失敗', err);
        dom.clear(host);
        host.appendChild(h('div', { class: 'panel' }, [
          h('h3', { text: '這個頁面暫時無法顯示' }),
          h('p', { class: 'muted small', text: String(err && err.message ? err.message : err) })
        ]));
      }
    },

    refresh: function () {
      this.syncHeader();
      this.renderFooter();
      var current = MC.router.current || '/quiz';
      var host = document.getElementById('view-root');
      if (host) this.renderView(current.replace(/^\//, ''), host);
    },

    /* ---------------- course actions ---------------- */

    openCreateCourse: function () {
      var self = this;
      var input = h('input', {
        type: 'text', class: 'input', maxlength: '80',
        placeholder: '例如：CS 作業系統 · Lecture 5'
      });
      var errorLine = h('p', { class: 'small', style: { color: 'var(--bad)' } });

      function submit() {
        var name = input.value.trim();
        if (!name) {
          errorLine.textContent = '請輸入課程名稱';
          input.focus();
          return;
        }
        errorLine.textContent = '';
        MC.db.createCourse(name).then(function (course) {
          handle.close();
          MC.db.writeLastCourseId(course.courseId);
          dom.toast('已建立課程「' + course.name + '」', 'ok');
          return self.reloadCourses();
        }).then(function () {
          self.refresh();
        }).catch(function (err) {
          errorLine.textContent = String(err.message || err);
        });
      }

      var handle = dom.modal({
        title: '建立 Course',
        body: [
          h('div', { class: 'field' }, [
            h('label', { text: '課程名稱' }),
            input,
            h('span', { class: 'help', text: '題庫、完成度與統計都以 Course 為單位隔離。' })
          ]),
          errorLine
        ],
        actions: [
          { label: '取消' },
          { label: '建立', variant: 'primary', close: false, onClick: function () { submit(); return false; } }
        ]
      });

      input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') submit();
      });
    },

    openRenameCourse: function (course) {
      var self = this;
      var input = h('input', { type: 'text', class: 'input', maxlength: '80', value: course.name });
      var errorLine = h('p', { class: 'small', style: { color: 'var(--bad)' } });

      function submit() {
        var name = input.value.trim();
        if (!name) {
          errorLine.textContent = '請輸入課程名稱';
          return;
        }
        MC.db.renameCourse(course.courseId, name).then(function () {
          handle.close();
          dom.toast('已更新課程名稱', 'ok');
          return self.reloadCourses();
        }).then(function () {
          self.refresh();
        }).catch(function (err) {
          errorLine.textContent = String(err.message || err);
        });
      }

      var handle = dom.modal({
        title: '重新命名課程',
        body: [
          h('div', { class: 'field' }, [h('label', { text: '課程名稱' }), input]),
          errorLine
        ],
        actions: [
          { label: '取消' },
          { label: '儲存', variant: 'primary', close: false, onClick: function () { submit(); return false; } }
        ]
      });

      input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') submit();
      });
      input.select();
    },

    confirmDeleteCourse: function (course) {
      var self = this;

      dom.confirmDialog({
        title: '刪除課程',
        message: '確定刪除「' + course.name + '」？該課程的題目、完成度與隔離紀錄會一併刪除，無法復原。',
        confirmLabel: '刪除',
        danger: true
      }).then(function (ok) {
        if (!ok) return null;
        return MC.db.deleteCourse(course.courseId).then(function () {
          if (MC.db.readLastCourseId() === course.courseId) MC.db.writeLastCourseId(null);
          dom.toast('已刪除「' + course.name + '」');
          return self.reloadCourses();
        }).then(function () {
          self.refresh();
        });
      }).catch(function (err) {
        dom.toast('刪除失敗：' + (err.message || err), 'bad');
      });
    },

    /* ---------------- 練習 ---------------- */

    startPractice: function (questions) {
      MC.practice.start(this.ctx, questions);
    },

    /* ---------------- 尚未實作（佔位） ---------------- */

    openImport: function () {
      if (MC.importFlow) {
        MC.importFlow.open(this.ctx);
        return;
      }
      dom.modal({
        title: '匯入 JSONL',
        body: [h('p', { class: 'muted', text: '匯入模組尚未載入。' })],
        actions: [{ label: '知道了', variant: 'primary' }]
      });
    }
  };

  root.MC = root.MC || {};
  root.MC.app = App;

  /* 未預期錯誤直接顯示在頁首 banner，避免「白畫面但無人知道」 */
  window.addEventListener('error', function (ev) {
    var banner = document.getElementById('env-banner');
    if (!banner) return;
    banner.hidden = false;
    banner.className = 'env-banner is-danger';
    banner.textContent = '頁面發生錯誤：' + (ev.message || 'unknown');
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { App.init(); });
  } else {
    App.init();
  }
})(typeof window !== 'undefined' ? window : this);
