/* ReviseMC · ui/dom.js — 建 DOM 與共用元件（toast / modal / 佔位卡） */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.MC = root.MC || {};
  root.MC.dom = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function append(el, children) {
    if (children === null || children === undefined || children === false) return;
    if (Array.isArray(children)) {
      children.forEach(function (child) { append(el, child); });
      return;
    }
    if (typeof Node !== 'undefined' && children instanceof Node) {
      el.appendChild(children);
      return;
    }
    el.appendChild(document.createTextNode(String(children)));
  }

  /* h('div', {class:'x', onclick: fn, dataset:{a:1}}, [子節點]) */
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var val = attrs[key];
        if (val === null || val === undefined || val === false) return;
        if (key === 'class' || key === 'className') { el.className = val; return; }
        if (key === 'text') { el.textContent = val; return; }
        if (key === 'html') { el.innerHTML = val; return; }
        if (key === 'dataset') {
          Object.keys(val).forEach(function (k) { el.dataset[k] = val[k]; });
          return;
        }
        if (key === 'style' && typeof val === 'object') {
          Object.keys(val).forEach(function (k) { el.style[k] = val[k]; });
          return;
        }
        if (key.slice(0, 2) === 'on' && typeof val === 'function') {
          el.addEventListener(key.slice(2).toLowerCase(), val);
          return;
        }
        if (val === true) { el.setAttribute(key, ''); return; }
        el.setAttribute(key, String(val));
      });
    }
    append(el, children);
    return el;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function pageHead(opts) {
    var head = h('div', { class: 'page-head' }, [
      h('div', null, [
        h('h2', { text: opts.title }),
        opts.desc ? h('p', { text: opts.desc }) : null
      ]),
      opts.actions && opts.actions.length ? h('div', { class: 'actions' }, opts.actions) : null
    ]);
    return head;
  }

  /* 未完成功能的預留卡：data-placeholder + phase 標籤 */
  function placeholderPanel(opts) {
    var body = [
      h('span', { class: 'ph-tag', text: 'Phase ' + (opts.phase || '?') + ' · 預留' }),
      h('h3', { text: opts.title || '預留區塊' }),
      opts.desc ? h('p', { text: opts.desc }) : null
    ];
    if (opts.items && opts.items.length) {
      body.push(h('ul', null, opts.items.map(function (item) { return h('li', { text: item }); })));
    }
    return h('section', {
      class: 'panel placeholder',
      dataset: { placeholder: opts.id || opts.title || 'pending', phase: opts.phase || '' }
    }, body);
  }

  function emptyState(opts) {
    return h('div', { class: 'empty' }, [
      h('strong', { text: opts.title || '' }),
      opts.desc ? h('p', { text: opts.desc }) : null,
      opts.actions && opts.actions.length ? h('div', { class: 'row' }, opts.actions) : null
    ]);
  }

  /* 數值卡：statCard('題目', 42) */
  function statCard(label, value) {
    return h('div', { class: 'stat' }, [
      h('div', { class: 'k', text: label }),
      h('div', { class: 'v', text: String(value) })
    ]);
  }

  /* ---------- toast ---------- */

  function toast(message, kind) {
    var host = document.getElementById('toast-root');
    if (!host) return;
    var node = h('div', { class: 'toast' + (kind ? ' is-' + kind : ''), text: message });
    host.appendChild(node);
    setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 3400);
  }

  /* ---------- modal ---------- */

  var modalStack = [];

  function modal(opts) {
    var host = document.getElementById('modal-root') || document.body;
    var lastFocus = document.activeElement;

    var foot = null;
    if (opts.actions && opts.actions.length) {
      foot = h('div', { class: 'modal-foot' }, opts.actions.map(function (action) {
        return h('button', {
          type: 'button',
          class: 'btn ' + (action.variant ? 'btn-' + action.variant : ''),
          text: action.label,
          onclick: function (ev) {
            var keep = false;
            if (typeof action.onClick === 'function') {
              keep = action.onClick(ev, api_handle) === false;
            }
            if (!keep && action.close !== false) api_handle.close();
          }
        });
      }));
    }

    var dialog = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, [
      h('div', { class: 'modal-head' }, [
        h('h3', { text: opts.title || '' }),
        h('button', {
          type: 'button', class: 'modal-close', 'aria-label': '關閉', text: '×',
          onclick: function () { api_handle.close(); }
        })
      ]),
      h('div', { class: 'modal-body' }, opts.body || []),
      foot
    ]);

    var backdrop = h('div', { class: 'modal-backdrop' }, dialog);

    function onKey(ev) {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        api_handle.close();
      }
    }

    function onBackdrop(ev) {
      if (ev.target === backdrop && opts.dismissible !== false) api_handle.close();
    }

    var api_handle = {
      el: dialog,
      close: function () {
        if (!backdrop.parentNode) return;
        backdrop.parentNode.removeChild(backdrop);
        document.removeEventListener('keydown', onKey);
        var idx = modalStack.indexOf(api_handle);
        if (idx >= 0) modalStack.splice(idx, 1);
        if (!modalStack.length) document.body.style.overflow = '';
        if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
        if (typeof opts.onClose === 'function') opts.onClose();
      }
    };

    backdrop.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKey);
    modalStack.push(api_handle);
    document.body.style.overflow = 'hidden';
    host.appendChild(backdrop);

    var focusTarget = dialog.querySelector('input, textarea, select, .btn');
    if (focusTarget) focusTarget.focus();

    return api_handle;
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var settled = false;
      function finish(value) {
        if (settled) return;
        settled = true;
        resolve(value);
      }
      var handle = modal({
        title: opts.title || '確認',
        body: [h('p', { class: 'muted', text: opts.message || '' })],
        actions: [
          { label: opts.cancelLabel || '取消', onClick: function () { finish(false); } },
          {
            label: opts.confirmLabel || '確定',
            variant: opts.danger ? 'danger' : 'primary',
            onClick: function () { finish(true); }
          }
        ],
        onClose: function () { finish(false); }
      });
      return handle;
    });
  }

  return {
    h: h,
    clear: clear,
    append: append,
    pageHead: pageHead,
    placeholderPanel: placeholderPanel,
    emptyState: emptyState,
    statCard: statCard,
    toast: toast,
    modal: modal,
    confirmDialog: confirmDialog
  };
});
