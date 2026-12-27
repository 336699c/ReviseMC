/* ReviseMC · app.js — 啟動、課程狀態、頁首與 view 掛載 */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;

  var App = {
    phase: 'P0',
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

    init: function () {
      var self = this;

      this.ctx = {
        app: this,
        state: this.state,
        navigate: function (path) { MC.router.navigate(path); },
        refresh: function () { self.refresh(); }
      };

      this.bindHeader();
      this.syncHeader();
      this.renderFooter();

      MC.router.start({
        '/quiz': function (host) { self.renderView('quiz', host); },
        '/library': function (host) { self.renderView('library', host); },
        '/progress': function (host) { self.renderView('progress', host); },
        '/settings': function (host) { self.renderView('settings', host); }
      }, '/quiz');

      this.state.ready = true;
    },

    /* ---------- header ---------- */

    bindHeader: function () {
      var self = this;

      var select = document.getElementById('course-select');
      if (select) {
        select.addEventListener('change', function () {
          self.setCourse(select.value);
        });
      }

      var newBtn = document.getElementById('btn-new-course');
      if (newBtn) newBtn.addEventListener('click', function () { self.openCreateCourse(); });

      var importBtn = document.getElementById('btn-import');
      if (importBtn) importBtn.addEventListener('click', function () { self.openImport(); });
    },

    syncHeader: function () {
      var self = this;
      var select = document.getElementById('course-select');
      if (!select) return;

      dom.clear(select);

      if (!this.state.courses.length) {
        select.appendChild(h('option', { value: '', text: '（尚未建立課程）' }));
        select.value = '';
        select.disabled = true;
        return;
      }

      select.disabled = false;
      this.state.courses.forEach(function (course) {
        select.appendChild(h('option', { value: course.courseId, text: course.name }));
      });
      select.value = this.state.currentCourseId || this.state.courses[0].courseId;
    },

    renderFooter: function () {
      var status = document.getElementById('footer-status');
      var phase = document.getElementById('footer-phase');
      var s = this.state;

      if (status) {
        var parts = [];
        if (!s.courses.length) parts.push('尚未建立課程');
        else {
          parts.push(s.courses.length + ' 個課程');
          parts.push(s.questions.length + ' 題');
          parts.push(s.backendLabel);
        }
        status.textContent = parts.join(' · ');
      }
      if (phase) phase.textContent = this.phase + ' · ' + (this.phaseLabel || 'scaffold');
    },

    /* ---------- course ---------- */

    setCourse: function (courseId) {
      this.state.currentCourseId = courseId || null;
      this.state.course = this.state.courses.filter(function (c) {
        return c.courseId === courseId;
      })[0] || null;
      this.refresh();
    },

    /* ---------- view ---------- */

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

    /* ---------- 尚未實作的功能（佔位） ---------- */

    openCreateCourse: function () {
      dom.modal({
        title: '新課程',
        body: [h('p', { class: 'muted', text: '課程建立會在 Phase 1（IndexedDB 儲存層）完成後開放。' })],
        actions: [{ label: '知道了', variant: 'primary' }]
      });
    },

    openImport: function () {
      dom.modal({
        title: '匯入 JSONL',
        body: [h('p', { class: 'muted', text: 'JSONL 匯入會在 Phase 2 完成後開放（逐行容錯 + Quarantine）。' })],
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
