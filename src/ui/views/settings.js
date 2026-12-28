/* ReviseMC · ui/views/settings.js — 設定頁（P1：儲存層與課程管理） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;
  var util = MC.util;
  var mastery = MC.mastery;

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
        if (!est) {
          usage.textContent = '用量：無法取得';
          return;
        }
        usage.textContent = '用量：' + formatBytes(est.usage) + ' / 配額 ' + formatBytes(est.quota);
        if (est.quota && est.usage / est.quota >= 0.8) {
          usage.textContent += ' · 剩餘空間偏低，建議先下載備份';
          usage.style.color = 'var(--warn)';
        }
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

  function quarantinePanel(ctx) {
    var state = ctx.state;
    var list = state.quarantine.slice().sort(function (a, b) {
      return (a.lineNo || 0) - (b.lineNo || 0);
    });

    function clearAll() {
      dom.confirmDialog({
        title: '清除隔離紀錄',
        message: '只會刪除隔離區的錯誤紀錄，已入庫的題目不受影響。',
        confirmLabel: '清除',
        danger: true
      }).then(function (ok) {
        if (!ok) return null;
        return MC.db.clearQuarantine(state.currentCourseId).then(function () {
          return ctx.app.reloadCourses();
        }).then(function () {
          dom.toast('已清除隔離紀錄', 'ok');
          ctx.refresh();
        });
      }).catch(function (err) {
        dom.toast('清除失敗：' + (err.message || err), 'bad');
      });
    }

    var head = h('div', { class: 'panel-head' }, [
      h('h3', { text: '匯入隔離區（Quarantine）' }),
      list.length
        ? h('button', {
          type: 'button', class: 'btn btn-sm btn-ghost', text: '清除紀錄',
          onclick: clearAll
        })
        : h('span', { class: 'hint', text: '沒有紀錄' })
    ]);

    if (!list.length) {
      return h('section', { class: 'panel' }, [
        head,
        h('p', { class: 'small muted', text: '目前沒有被隔離的壞行。' })
      ]);
    }

    var shown = list.slice(0, 50);
    var rows = shown.map(function (item) {
      return h('tr', null, [
        h('td', { class: 'mono tiny', text: String(item.lineNo) }),
        h('td', { class: 'small', text: item.reason }),
        h('td', {
          class: 'mono tiny dim',
          style: { wordBreak: 'break-all', maxWidth: '300px' },
          text: item.raw
        })
      ]);
    });

    return h('section', { class: 'panel' }, [
      head,
      h('table', { class: 'table' }, [
        h('thead', null, h('tr', null, [
          h('th', { text: '行號' }),
          h('th', { text: '原因' }),
          h('th', { text: '原始內容' })
        ])),
        h('tbody', null, rows)
      ]),
      list.length > shown.length
        ? h('p', { class: 'tiny dim', text: '只顯示前 50 行，共 ' + list.length + ' 行。' })
        : null
    ]);
  }

  function topicOptions(topics) {
    return topics.map(function (topic) {
      return h('option', {
        value: topic.id,
        text: topic.lectureTopicId + ' · ' + topic.displayName + '（Lecture ' + topic.lecture + '）'
      });
    });
  }

  function mergeSection(ctx) {
    var state = ctx.state;
    var topics = state.topics.slice().sort(function (a, b) {
      var byLecture = util.compareLecture(a.lecture, b.lecture);
      if (byLecture) return byLecture;
      return util.compareTopicId(a.lectureTopicId, b.lectureTopicId);
    });

    if (topics.length < 2) {
      return h('div', { class: 'field' }, [
        h('label', { text: '合併 Topic' }),
        h('p', { class: 'small muted', text: '至少需要兩個 Topic 才能合併（目前 ' + topics.length + ' 個）。' })
      ]);
    }

    var byId = {};
    topics.forEach(function (topic) { byId[topic.id] = topic; });

    var sourceSel = h('select', { class: 'select' }, topicOptions(topics));
    var targetSel = h('select', { class: 'select' }, topicOptions(topics));
    targetSel.value = topics[1].id;

    function run() {
      var source = byId[sourceSel.value];
      var target = byId[targetSel.value];
      if (!source || !target) return;
      if (source.id === target.id) {
        dom.toast('來源與目標不可相同', 'bad');
        return;
      }

      var affected = state.questions.filter(function (q) { return q.topicId === source.id; });

      dom.confirmDialog({
        title: '合併 Topic',
        message: '把「' + source.lectureTopicId + ' · ' + source.displayName + '」的 ' + affected.length +
          ' 題移到「' + target.lectureTopicId + ' · ' + target.displayName + '」，並刪除來源 Topic。',
        confirmLabel: '合併'
      }).then(function (ok) {
        if (!ok) return null;
        var updates = affected.map(function (q) {
          q.topicId = target.id;
          q.topicLectureId = target.lectureTopicId;
          q.topicName = target.displayName;
          q.lecture = target.lecture;
          q.updatedAt = Date.now();
          return q;
        });

        return MC.db.saveQuestions(updates).then(function () {
          return MC.db.deleteTopic(source.id);
        }).then(function () {
          dom.toast('已合併 ' + affected.length + ' 題', 'ok');
          return ctx.app.reloadCourses();
        }).then(function () {
          ctx.refresh();
        });
      }).catch(function (err) {
        dom.toast('合併失敗：' + (err.message || err), 'bad');
      });
    }

    return h('div', { class: 'field' }, [
      h('label', { text: '合併 Topic' }),
      h('div', { class: 'row' }, [
        h('span', { class: 'small muted', text: '來源' }),
        sourceSel,
        h('span', { class: 'small muted', text: '→ 目標' }),
        targetSel,
        h('button', {
          type: 'button', class: 'btn btn-sm btn-primary', text: '合併', onclick: run
        })
      ]),
      h('span', { class: 'help', text: '題目會改歸目標 Topic，來源 Topic 被刪除；完成度與作答紀錄保留。' })
    ]);
  }

  function resetSection(ctx) {
    var state = ctx.state;
    var groups = MC.group.byLecture(state.questions);

    var scopeSel = h('select', { class: 'select' }, [
      h('option', { value: 'all', text: '全部題目（' + state.questions.length + ' 題）' })
    ]);

    groups.forEach(function (group) {
      scopeSel.appendChild(h('option', {
        value: 'lecture:' + group.lecture,
        text: 'Lecture ' + group.lecture + '（' + group.count + ' 題）'
      }));
      group.topicList.forEach(function (topic) {
        var option = h('option', {
          value: 'topic:' + topic.key,
          text: '　└ ' + topic.label + ' · ' + topic.name + '（' + topic.items.length + ' 題）'
        });
        scopeSel.appendChild(option);
      });
    });

    function targets() {
      var value = scopeSel.value;
      if (value === 'all') return state.questions.slice();

      if (value.indexOf('lecture:') === 0) {
        var lecture = value.slice('lecture:'.length);
        return state.questions.filter(function (q) { return String(q.lecture) === lecture; });
      }

      var topicKey = value.slice('topic:'.length);
      return state.questions.filter(function (q) {
        return (q.topicId || (q.lecture + '|' + q.topicLectureId)) === topicKey;
      });
    }

    function run() {
      var list = targets();
      if (!list.length) {
        dom.toast('這個範圍沒有題目', 'bad');
        return;
      }

      dom.confirmDialog({
        title: '重設完成度',
        message: '將 ' + list.length + ' 題的 streak / hasEverCorrect / mastery 重設；appear 與 correct 會保留。',
        confirmLabel: '重設',
        danger: true
      }).then(function (ok) {
        if (!ok) return null;
        var updates = list.map(function (q) {
          Object.assign(q, mastery.resetProgress(q));
          q.updatedAt = Date.now();
          return q;
        });

        return MC.db.saveQuestions(updates).then(function () {
          dom.toast('已重設 ' + updates.length + ' 題', 'ok');
          return ctx.app.reloadCourses();
        }).then(function () {
          ctx.refresh();
        });
      }).catch(function (err) {
        dom.toast('重設失敗：' + (err.message || err), 'bad');
      });
    }

    return h('div', { class: 'field' }, [
      h('label', { text: 'Scoped reset' }),
      h('div', { class: 'row' }, [
        h('span', { class: 'small muted', text: '範圍' }),
        scopeSel,
        h('button', {
          type: 'button', class: 'btn btn-sm btn-danger', text: '重設完成度', onclick: run
        })
      ]),
      h('span', { class: 'help', text: '只影響所選範圍；重設後 mastery 回到 0%（未作答的題目仍是 N/A）。' })
    ]);
  }

  function maintenancePanel(ctx) {
    var head = h('div', { class: 'panel-head' }, [h('h3', { text: '分類維護與重置' })]);

    if (!ctx.state.questions.length) {
      return h('section', { class: 'panel' }, [
        head,
        h('p', { class: 'small muted', text: '匯入題目後，這裡可以合併 Topic 或按範圍重設完成度。' })
      ]);
    }

    return h('section', { class: 'panel' }, [
      head,
      h('div', { class: 'stack', style: { gap: '18px' } }, [mergeSection(ctx), resetSection(ctx)])
    ]);
  }

  function themePanel(ctx) {
    var mod = MC.theme;
    var activeId = mod ? mod.current() : 'neon';
    var themes = mod ? mod.THEMES : [];

    var cards = themes.map(function (theme) {
      var active = theme.id === activeId;

      var card = h('button', {
        type: 'button',
        class: 'theme-card' + (active ? ' is-active' : ''),
        'data-theme-option': theme.id
      }, [
        h('div', { class: 'theme-swatch' }, theme.swatch.map(function (color) {
          return h('span', { style: { background: color } });
        })),
        h('div', { class: 'theme-meta' }, [
          h('div', { class: 'theme-name' }, [
            h('span', { text: theme.name }),
            active ? h('span', { class: 'badge badge-accent', text: '目前' }) : null
          ]),
          h('div', { class: 'theme-desc tiny dim', text: theme.desc })
        ])
      ]);

      card.addEventListener('click', function () {
        if (!mod) return;
        mod.set(theme.id);
        dom.toast('已切換主題：' + theme.name, 'ok');
        ctx.refresh();
      });

      return card;
    });

    return h('section', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [
        h('h3', { text: '主題' }),
        h('span', { class: 'hint', text: '選擇會記在這個瀏覽器（localStorage）' })
      ]),
      h('div', { class: 'theme-grid' }, cards),
      h('p', { class: 'tiny dim', style: { marginTop: '10px' }, text: '五套主題只共用同一組 CSS token；切換不影響資料。' })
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
        quarantinePanel(ctx),
        maintenancePanel(ctx),
        MC.backup ? MC.backup.panel(ctx) : null,
        themePanel(ctx)
      ]);

      host.appendChild(stack);
    }
  };
})(typeof window !== 'undefined' ? window : this);
