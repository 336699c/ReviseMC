/* ReviseMC · ui/question-editor.js — 編輯題目（P5）
 *
 * 規則：
 *   - 保留 appear / correct；只有勾選「同時重設完成度」才會動 streak / hasEverCorrect / mastery
 *   - 改 tag 時用 normKey 重新比對 topic；唯一命中才歸屬，否則落到該 lecture 的 no tag
 */
(function (root) {
  'use strict';
  var MC = root.MC;
  var dom = MC.dom;
  var h = dom.h;
  var util = MC.util;
  var mastery = MC.mastery;

  function option(value, label) {
    return h('option', { value: value, text: label });
  }

  function resolveTopic(ctx, tag, lecture) {
    var topics = ctx.state.topics || [];
    var text = util.trimStr(tag);

    var direct = topics.filter(function (t) {
      return String(t.lectureTopicId || '').toLowerCase() === text.toLowerCase();
    })[0];
    if (direct) return Promise.resolve(direct);

    var key = util.normKey(text);
    var matches = topics.filter(function (t) {
      return (t.normKey || util.normKey(t.displayName)) === key;
    });
    if (key && matches.length === 1) return Promise.resolve(matches[0]);

    var lectureTarget = util.trimStr(lecture) || (matches[0] && matches[0].lecture) || 'unassigned';
    var noTag = topics.filter(function (t) {
      return t.lecture === lectureTarget && t.normKey === 'notag';
    })[0];
    if (noTag) return Promise.resolve(noTag);

    var used = topics.map(function (t) { return t.lectureTopicId; });
    var courseId = ctx.state.currentCourseId;
    var record = {
      id: MC.db.makeTopicId(courseId, lectureTarget, 'notag'),
      courseId: courseId,
      lecture: lectureTarget,
      lectureTopicId: util.nextTopicId(lectureTarget, used),
      normKey: 'notag',
      displayName: 'no tag',
      createdAt: Date.now()
    };

    return MC.db.saveTopics([record]).then(function () {
      ctx.state.topics.push(record);
      return record;
    });
  }

  function open(ctx, question) {
    var q = question;
    var draft = {
      options: (q.options && q.options.length ? q.options.slice() : ['', '', '', '']),
      explanations: (q.explanations && q.explanations.length ? q.explanations.slice() : ['', '', '', '']),
      answer: typeof q.answer === 'number' ? q.answer : 0
    };
    while (draft.explanations.length < draft.options.length) draft.explanations.push('');

    var promptInput = h('textarea', { class: 'input', rows: '3' });
    promptInput.value = q.prompt || '';

    var tagInput = h('input', {
      class: 'input', type: 'text', placeholder: '例如 5a 或 Deadlock'
    });
    tagInput.value = q.tag || '';

    var typeSelect = h('select', { class: 'select', style: { maxWidth: '180px' } }, [
      option('mc', 'MC（選擇題）'),
      option('short', 'Short（自評題）')
    ]);
    typeSelect.value = q.type === 'short' ? 'short' : 'mc';

    var optionsHost = h('div', { class: 'editor-options' });
    var shortHost = h('div', { class: 'stack', style: { gap: '10px' } });
    var errorLine = h('p', { class: 'small', style: { color: 'var(--bad)' } });

    var keysInput = h('textarea', { class: 'input', rows: '4', placeholder: '一行一個要點' });
    keysInput.value = (q.keys || []).join('\n');

    var rubricInput = h('textarea', { class: 'input', rows: '2', placeholder: '評分時要看什麼' });
    rubricInput.value = q.rubric || '';

    shortHost.appendChild(h('div', { class: 'field' }, [
      h('label', { text: '參考要點（一行一個）' }), keysInput
    ]));
    shortHost.appendChild(h('div', { class: 'field' }, [
      h('label', { text: '評分參考（rubric）' }), rubricInput
    ]));

    function renderOptions() {
      dom.clear(optionsHost);

      draft.options.forEach(function (text, index) {
        var radio = h('input', { type: 'radio', name: 'revise-answer', value: String(index) });
        radio.checked = draft.answer === index;
        radio.addEventListener('change', function () { draft.answer = index; });

        var optInput = h('input', { class: 'input', type: 'text', value: text, placeholder: '選項內容' });
        optInput.addEventListener('input', function () { draft.options[index] = optInput.value; });

        var expInput = h('input', {
          class: 'input', type: 'text',
          value: draft.explanations[index] || '',
          placeholder: '此選項的解釋'
        });
        expInput.addEventListener('input', function () { draft.explanations[index] = expInput.value; });

        optionsHost.appendChild(h('div', { class: 'opt-edit' }, [radio, optInput, expInput]));
      });

      var toggleBtn;
      if (draft.options.length < 5) {
        toggleBtn = h('button', {
          type: 'button', class: 'btn btn-sm btn-ghost', text: '＋ 增加第 5 個選項',
          onclick: function () {
            draft.options.push('');
            draft.explanations.push('');
            renderOptions();
          }
        });
      } else {
        toggleBtn = h('button', {
          type: 'button', class: 'btn btn-sm btn-ghost', text: '－ 移除第 5 個選項',
          onclick: function () {
            draft.options.pop();
            draft.explanations.pop();
            if (draft.answer > draft.options.length - 1) draft.answer = 0;
            renderOptions();
          }
        });
      }

      optionsHost.appendChild(h('div', { class: 'row', style: { marginTop: '8px' } }, [
        h('span', { class: 'tiny dim', text: '左欄 radio 選正確答案，右欄是該選項的解釋。' }),
        h('span', { class: 'spacer' }),
        toggleBtn
      ]));
    }

    function syncType() {
      var isMc = typeSelect.value === 'mc';
      optionsHost.hidden = !isMc;
      shortHost.hidden = isMc;
    }
    typeSelect.addEventListener('change', syncType);

    var resetBox = h('input', { type: 'checkbox' });
    var resetRow = h('label', { class: 'row', style: { gap: '8px' } }, [
      resetBox,
      h('span', {
        class: 'small',
        text: '同時重設完成度（清 streak / hasEverCorrect / mastery，保留 appear 與 correct）'
      })
    ]);

    var handle = dom.modal({
      title: '編輯題目 · ' + q.questionId,
      body: [
        h('div', { class: 'field' }, [h('label', { text: '題目內容' }), promptInput]),
        h('div', { class: 'row' }, [
          h('div', { class: 'field', style: { flex: '0 0 190px' } }, [
            h('label', { text: '題型' }), typeSelect
          ]),
          h('div', { class: 'field', style: { flex: '1 1 180px' } }, [
            h('label', { text: 'Tag（lecture-id 或 topic 名）' }), tagInput
          ])
        ]),
        optionsHost,
        shortHost,
        resetRow,
        errorLine
      ],
      actions: [
        { label: '取消' },
        { label: '儲存', variant: 'primary', close: false, onClick: function () { save(); return false; } }
      ]
    });

    function save() {
      var prompt = promptInput.value.trim();
      if (!prompt) {
        errorLine.textContent = '題目內容不可為空';
        return;
      }

      var fields = {
        type: typeSelect.value,
        prompt: prompt,
        tag: tagInput.value.trim()
      };

      if (fields.type === 'mc') {
        var options = draft.options.map(function (v) { return String(v).trim(); });
        if (options.length !== 4 && options.length !== 5) {
          errorLine.textContent = 'MC 需要 4 或 5 個選項';
          return;
        }
        if (options.some(function (v) { return !v; })) {
          errorLine.textContent = '每個選項都要有內容';
          return;
        }
        if (draft.answer < 0 || draft.answer > options.length - 1) {
          errorLine.textContent = '請選擇正確答案（radio）';
          return;
        }
        fields.options = options;
        fields.explanations = draft.explanations.slice(0, options.length).map(function (v) {
          return String(v).trim();
        });
        fields.answer = draft.answer;
        fields.keys = [];
        fields.rubric = '';
      } else {
        fields.options = null;
        fields.explanations = null;
        fields.answer = null;
        fields.keys = keysInput.value.split(/\n/).map(function (v) { return v.trim(); })
          .filter(function (v) { return v !== ''; });
        fields.rubric = rubricInput.value.trim();
      }

      errorLine.textContent = '';

      resolveTopic(ctx, fields.tag, q.lecture).then(function (topic) {
        var updated = Object.assign({}, q, fields, {
          lecture: topic.lecture,
          topicId: topic.id,
          topicLectureId: topic.lectureTopicId,
          topicName: topic.displayName,
          updatedAt: Date.now()
        });

        if (resetBox.checked) Object.assign(updated, mastery.resetProgress(q));

        return MC.db.saveQuestion(updated).then(function () {
          handle.close();
          dom.toast('已更新 ' + q.questionId, 'ok');
          return ctx.app.reloadCourses();
        }).then(function () {
          ctx.refresh();
        });
      }).catch(function (err) {
        console.error('[ReviseMC] 更新題目失敗', err);
        errorLine.textContent = '儲存失敗：' + (err.message || err);
      });
    }

    renderOptions();
    syncType();
  }

  MC.questionEditor = { open: open };
})(typeof window !== 'undefined' ? window : this);
