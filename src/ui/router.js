/* ReviseMC · ui/router.js — hash 路由（#/quiz, #/library, #/progress, #/settings） */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.MC = root.MC || {};
  root.MC.router = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var Router = {
    routes: {},
    fallback: '/quiz',
    current: null,

    start: function (routes, fallback) {
      this.routes = routes || {};
      this.fallback = fallback || '/quiz';
      var self = this;
      window.addEventListener('hashchange', function () { self.render(); });
      this.render();
    },

    path: function () {
      var raw = String(window.location.hash || '').replace(/^#/, '');
      if (!raw) return '/';
      if (raw.charAt(0) !== '/') raw = '/' + raw;
      return raw.replace(/\/+$/, '') || '/';
    },

    navigate: function (path) {
      var target = path.charAt(0) === '/' ? path : '/' + path;
      if (window.location.hash === '#' + target) {
        this.render();
        return;
      }
      window.location.hash = target;
    },

    render: function () {
      var path = this.path();
      if (!this.routes[path]) {
        var fallback = this.routes[this.fallback] ? this.fallback : Object.keys(this.routes)[0];
        if (!fallback) return;
        if (this.path() !== fallback) {
          window.location.replace('#' + fallback);
        }
        path = fallback;
      }
      this.current = path;
      var host = document.getElementById('view-root');
      if (host) {
        this.routes[path](host, path);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      this.markActive(path);
    },

    markActive: function (path) {
      var tabs = document.querySelectorAll('#main-nav .tab');
      Array.prototype.forEach.call(tabs, function (tab) {
        var isActive = tab.getAttribute('data-path') === path;
        tab.classList.toggle('is-active', isActive);
        if (isActive) tab.setAttribute('aria-current', 'page');
        else tab.removeAttribute('aria-current');
      });
    }
  };

  return Router;
});
