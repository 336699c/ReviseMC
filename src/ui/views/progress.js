/* ReviseMC · ui/views/progress.js — 進度儀表板（P4） */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;
  var util = MC.util;
  var mastery = MC.mastery;

  MC.views = MC.views || {};

  var LEVELS = [
    { key: 'NA', label: 'N/A', cls: 'lv-na' },
    { key: '0', label: '0%', cls: 'lv-0' },
    { key: '0.33', label: '33%', cls: 'lv-33' },
    { key: '0.5', label: '50%', cls: 'lv-50' },
    { key: '0.66', label: '66%', cls: 'lv-66' },
    { key: '1.0', label: '100%', cls: 'lv-100' }
  ];

  function meter(ratio) {
    var pct = Math.max(0, Math.min(1, ratio || 0)) * 100;
    return h('div', { class: 'meter' }, h('span', { style: { width: pct.toFixed(1) + '%' } }));
  }

  function sortByPosition(list) {
    return list.slice().sort(function (a, b) {
      var byLecture = util.compareLecture(a.lecture, b.lecture);
      if (byLecture) return byLecture;
      var byTopic = util.compareTopicId(a.topicLectureId || '', b.topicLectureId || '');
      if (byTopic) return byTopic;
      return util.compareQuestionId(a.questionId, b.questionId);
    });
  }

  function distributionPanel(questions) {
    var sum = mastery.summarize(questions);
    var total = sum.total || 1;

    var rows = LEVELS.map(function (level) {
      var count = sum.distribution[level.key] || 0;
      return h('div', { class: 'dist-row' }, [
        h('span', { class: 'dist-label', text: level.label }),
        h('div', { class: 'dist-track' }, [
          h('span', {
            class: 'dist-fill ' + level.cls,
            style: { width: (count / total * 100).toFixed(1) + '%' }
          })
        ]),
        h('span', { class: 'dist-count mono tiny', text: count + ' 題' })
      ]);
    });

    return h('section', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [
        h('h3', { text: 'mastery 分佈' }),
        h('span', { class: 'hint', text: '共 ' + sum.total + ' 題' })
      ]),
      h('div', { class: 'dist-list' }, rows),
      h('p', {
        class: 'tiny dim',
        style: { marginTop: '10px' },
        text: '口徑：平均完成度＝全部題目 mastery 的平均（N/A 視作 0）；已掌握＝mastery 100%；正確率＝歷史 correct / appear。'
      })
    ]);
  }

  function lecturePanels(questions) {
    return MC.group.byLecture(questions).map(function (group) {
      var items = [];
      group.topicList.forEach(function (topic) {
        topic.items.forEach(function (q) { items.push(q); });
      });

      var sum = mastery.summarize(items);

      var rows = group.topicList.map(function (topic) {
        var tSum = mastery.summarize(topic.items);
        return h('tr', null, [
          h('td', null, [
            h('span', { class: 'badge badge-accent', text: topic.label }),
            h('span', { style: { marginLeft: '8px' }, text: topic.name })
          ]),
          h('td', { class: 'num', text: tSum.mastered + ' / ' + tSum.total }),
          h('td', { style: { width: '170px' } }, meter(tSum.avg)),
          h('td', { class: 'num', text: util.formatPct(tSum.avg) }),
          h('td', { class: 'num', text: tSum.accuracy === null ? '—' : util.formatPct(tSum.accuracy) })
        ]);
      });

      return h('section', { class: 'panel progress-lecture' }, [
        h('div', { class: 'lib-lecture-head' }, [
          h('h3', { text: 'Lecture ' + group.lecture }),
          h('span', {
            class: 'hint',
            text: '已掌握 ' + sum.mastered + '/' + sum.total +
              ' · 平均 ' + util.formatPct(sum.avg) +
              ' · 正確率 ' + (sum.accuracy === null ? '—' : util.formatPct(sum.accuracy))
          })
        ]),
        h('table', { class: 'table' }, [
          h('thead', null, h('tr', null, [
            h('th', { text: 'Topic' }),
            h('th', { class: 'num', text: '已掌握' }),
            h('th', { text: '進度' }),
            h('th', { class: 'num', text: '平均' }),
            h('th', { class: 'num', text: '正確率' })
          ])),
          h('tbody', null, rows)
        ])
      ]);
    });
  }

  function miniQuestion(q) {
    var badge = q.mastery === '0' ? 'badge badge-bad' : 'badge badge-warn';
    return h('div', { class: 'mini-q' }, [
      h('span', { class: 'mono tiny dim', text: q.questionId }),
      h('span', { class: 'mini-q-text', text: q.prompt }),
      h('span', { class: badge, text: mastery.label(q.mastery) })
    ]);
  }

  function listPanel(title, hint, items, emptyText) {
    return h('section', { class: 'panel' }, [
      h('div', { class: 'panel-head' }, [
        h('h3', { text: title }),
        h('span', { class: 'hint', text: hint })
      ]),
      items.length
        ? h('div', { class: 'mini-list' }, items.map(miniQuestion))
        : h('p', { class: 'small muted', text: emptyText })
    ]);
  }

  MC.views.progress = {
    render: function (host, ctx) {
      dom.clear(host);

      host.appendChild(dom.pageHead({
        title: '進度',
        desc: '整體完成度、mastery 分佈與每個 Lecture / Topic 的掌握情況。'
      }));

      if (!ctx.state.courses.length) {
        host.appendChild(dom.emptyState({
          title: '還沒有任何 Course',
          desc: '建立 Course 並匯入題庫後，這裡會顯示進度。',
          actions: [
            h('button', {
              type: 'button', class: 'btn btn-primary', text: '建立 Course',
              onclick: function () { ctx.app.openCreateCourse(); }
            })
          ]
        }));
        return;
      }

      var questions = ctx.state.questions;

      if (!questions.length) {
        host.appendChild(dom.emptyState({
          title: '這個課程還沒有題目',
          desc: '匯入 JSONL 並開始練習後，進度會出現在這裡。',
          actions: [
            h('button', {
              type: 'button', class: 'btn btn-primary', text: '匯入 JSONL',
              onclick: function () { ctx.app.openImport(); }
            })
          ]
        }));
        return;
      }

      var sum = mastery.summarize(questions);
      var weak = sortByPosition(questions.filter(function (q) {
        return q.mastery === '0' || q.mastery === '0.33';
      })).slice(0, 8);
      var notStarted = sortByPosition(questions.filter(function (q) {
        return (q.appear | 0) === 0;
      })).slice(0, 8);

      var stack = h('div', { class: 'stack' });

      stack.appendChild(h('div', { class: 'stat-grid' }, [
        dom.statCard('題目總數', sum.total),
        dom.statCard('已作答', sum.started),
        dom.statCard('已封存 (100%)', sum.mastered),
        dom.statCard('平均完成度', util.formatPct(sum.avg)),
        dom.statCard('整體正確率', sum.accuracy === null ? '—' : util.formatPct(sum.accuracy))
      ]));

      stack.appendChild(distributionPanel(questions));

      stack.appendChild(h('div', { class: 'grid-2' }, [
        listPanel('待加強', weak.length + ' 題（0% / 33%，最多顯示 8 題）', weak, '沒有待加強的題目。'),
        listPanel('未作答', notStarted.length + ' 題（最多顯示 8 題）', notStarted, '所有題目都至少作答過一次。')
      ]));

      lecturePanels(questions).forEach(function (panel) { stack.appendChild(panel); });

      host.appendChild(stack);
    }
  };
})(typeof window !== 'undefined' ? window : this);
