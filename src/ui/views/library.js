/* ReviseMC · ui/views/library.js — 題庫瀏覽（P2：唯讀列表 + 搜尋 / 篩選） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;
  var util = MC.util;

  MC.views = MC.views || {};

  function option(value, label) {
    return h('option', { value: value, text: label });
  }

  function masteryLabel(value) {
    if (value === 'NA' || value === undefined || value === null) return 'N/A';
    var num = parseFloat(value);
    return isNaN(num) ? 'N/A' : Math.round(num * 100) + '%';
  }

  function masteryClass(value) {
    if (value === '1.0') return 'badge badge-accent';
    if (value === '0') return 'badge badge-bad';
    if (value === 'NA' || value === undefined || value === null) return 'badge';
    return 'badge badge-warn';
  }

  function groupQuestions(questions) {
    var lectures = {};

    questions.forEach(function (q) {
      var lecture = q.lecture || 'unassigned';
      var topicKey = q.topicId || (lecture + '|' + (q.topicLectureId || 'na'));

      if (!lectures[lecture]) lectures[lecture] = { lecture: lecture, topics: {}, count: 0 };
      var bucket = lectures[lecture];
      bucket.count += 1;

      if (!bucket.topics[topicKey]) {
        bucket.topics[topicKey] = {
          sortKey: q.topicLectureId || '',
          label: q.topicLectureId || '—',
          name: q.topicName || '',
          items: []
        };
      }
      bucket.topics[topicKey].items.push(q);
    });

    return Object.keys(lectures).map(function (key) {
      var bucket = lectures[key];
      bucket.topicList = Object.keys(bucket.topics).map(function (k) { return bucket.topics[k]; })
        .sort(function (a, b) { return util.compareTopicId(a.sortKey, b.sortKey); });
      bucket.topicList.forEach(function (topic) {
        topic.items.sort(function (a, b) { return util.compareQuestionId(a.questionId, b.questionId); });
      });
      return bucket;
    }).sort(function (a, b) { return util.compareLecture(a.lecture, b.lecture); });
  }

  function questionRow(q) {
    return h('tr', null, [
      h('td', { class: 'mono tiny dim', style: { whiteSpace: 'nowrap', verticalAlign: 'top' }, text: q.questionId }),
      h('td', null, [
        h('div', { class: 'small', text: q.prompt }),
        q.type === 'short' ? h('span', { class: 'badge', style: { marginTop: '4px' }, text: 'short' }) : null
      ]),
      h('td', { class: 'num' }, h('span', { class: masteryClass(q.mastery), text: masteryLabel(q.mastery) })),
      h('td', { class: 'num tiny dim', text: (q.correct | 0) + ' / ' + (q.appear | 0) })
    ]);
  }

  function renderLecture(group) {
    var children = [
      h('div', { class: 'lib-lecture-head' }, [
        h('h3', { text: 'Lecture ' + group.lecture }),
        h('span', { class: 'badge', text: group.count + ' 題' })
      ])
    ];

    group.topicList.forEach(function (topic) {
      children.push(h('div', { class: 'topic-head' }, [
        h('span', { class: 'badge badge-accent', text: topic.label }),
        h('span', { text: topic.name }),
        h('span', { class: 'hint', style: { marginLeft: 'auto' }, text: topic.items.length + ' 題' })
      ]));
      children.push(h('table', { class: 'table' }, [
        h('tbody', null, topic.items.map(questionRow))
      ]));
    });

    return h('section', { class: 'panel lib-lecture' }, children);
  }

  MC.views.library = {
    render: function (host, ctx) {
      dom.clear(host);

      host.appendChild(dom.pageHead({
        title: '題庫',
        desc: '依 Lecture → Topic → questionId 排序；可搜尋與篩選。',
        actions: [
          h('button', {
            type: 'button', class: 'btn btn-primary', text: '匯入 JSONL',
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

      if (!ctx.state.questions.length) {
        host.appendChild(dom.emptyState({
          title: '這個課程還沒有題目',
          desc: '貼上 LLM 產生的 JSONL，題目就會出現在這裡。',
          actions: [
            h('button', {
              type: 'button', class: 'btn btn-primary', text: '匯入 JSONL',
              onclick: function () { ctx.app.openImport(); }
            })
          ]
        }));
        if (ctx.state.quarantine.length) {
          host.appendChild(h('section', { class: 'panel', style: { marginTop: '16px' } }, [
            h('p', {
              class: 'small',
              style: { color: 'var(--warn)' },
              text: '上次匯入有 ' + ctx.state.quarantine.length + ' 行被隔離，可在「設定 → 匯入隔離區」查看原因。'
            })
          ]));
        }
        return;
      }

      var search = h('input', {
        type: 'search', class: 'input', placeholder: '搜尋題目、tag、questionId…'
      });
      var filter = h('select', { class: 'select' }, [
        option('all', '全部'),
        option('na', '未作答 (N/A)'),
        option('weak', '待加強（0 / 33%）'),
        option('mastered', '已封存（100%）')
      ]);
      var meta = h('span', { class: 'hint' });
      var listHost = h('div', { class: 'stack' });

      function renderList() {
        var keyword = search.value.trim().toLowerCase();
        var mode = filter.value;

        var items = ctx.state.questions.filter(function (q) {
          if (mode === 'na' && (q.appear | 0) !== 0) return false;
          if (mode === 'weak' && !(q.mastery === '0' || q.mastery === '0.33')) return false;
          if (mode === 'mastered' && q.mastery !== '1.0') return false;
          if (!keyword) return true;
          var haystack = [q.questionId, q.prompt, q.tag, q.topicName, q.topicLectureId].join(' ').toLowerCase();
          return haystack.indexOf(keyword) >= 0;
        });

        meta.textContent = items.length + ' / ' + ctx.state.questions.length + ' 題';
        dom.clear(listHost);

        if (!items.length) {
          listHost.appendChild(dom.emptyState({
            title: '沒有符合條件的題目',
            desc: '試試清空搜尋關鍵字，或切換篩選。'
          }));
          return;
        }

        groupQuestions(items).forEach(function (group) {
          listHost.appendChild(renderLecture(group));
        });
      }

      search.addEventListener('input', renderList);
      filter.addEventListener('change', renderList);

      host.appendChild(h('div', { class: 'stack' }, [
        h('section', { class: 'panel' }, [
          h('div', { class: 'row' }, [
            h('div', { style: { flex: '1 1 220px' } }, search),
            filter,
            meta
          ])
        ]),
        listHost
      ]));

      renderList();
    }
  };
})(typeof window !== 'undefined' ? window : this);
