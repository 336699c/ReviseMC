/* ReviseMC · core/db.js — IndexedDB 存取層（含記憶體 fallback）
 *
 * Schema v1（4 個 object store）
 *   courses    keyPath courseId
 *   topics     keyPath id         index courseId / byCourseLectureNorm[courseId,lecture,normKey]
 *   questions  keyPath uid        index courseId / byCourseQuestionId[courseId,questionId] / topicId
 *   quarantine keyPath id (auto)  index courseId
 *
 * 對外只暴露 repository 方法；backend 只負責「讀寫原語」，IDB 與記憶體共用同一份業務邏輯。
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.MC = root.MC || {};
  root.MC.db = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var DB_NAME = 'reviseMC';
  var DB_VERSION = 1;
  var KEY_PATH = { courses: 'courseId', topics: 'id', questions: 'uid', quarantine: 'id' };
  var LAST_COURSE_KEY = 'reviseMC.lastCourseId';

  var backend = null;
  var backendKind = 'none';
  var backendError = null;
  var changeListener = null;

  function setChangeListener(listener) {
    changeListener = typeof listener === 'function' ? listener : null;
  }

  /* 只通知「結構性變更」（課程 / topic / 匯入 / 批次寫入），逐題作答不通知，避免別的分頁被洗版 */
  function notifyChange() {
    if (!changeListener) return;
    try { changeListener(); } catch (err) { console.error('[ReviseMC] change listener 失敗', err); }
  }

  /* ---------------- helpers ---------------- */

  function makeId(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function reqToPromise(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('request failed')); };
    });
  }

  function withTx(db, storeNames, mode, work) {
    return new Promise(function (resolve, reject) {
      var tx;
      try {
        tx = db.transaction(storeNames, mode);
      } catch (err) {
        reject(err);
        return;
      }
      var out;
      try {
        out = work(tx);
      } catch (err) {
        try { tx.abort(); } catch (ignore) { /* noop */ }
        reject(err);
        return;
      }
      tx.oncomplete = function () { resolve(out); };
      tx.onerror = function () { reject(tx.error || new Error('transaction error')); };
      tx.onabort = function () { reject(tx.error || new Error('transaction aborted')); };
    });
  }

  /* ---------------- IndexedDB backend ---------------- */

  var idb = (function () {
    var dbPromise = null;

    function open() {
      if (!root.indexedDB) return Promise.reject(new Error('此瀏覽器不支援 IndexedDB'));
      if (dbPromise) return dbPromise;

      dbPromise = new Promise(function (resolve, reject) {
        var request;
        try {
          request = root.indexedDB.open(DB_NAME, DB_VERSION);
        } catch (err) {
          reject(err);
          return;
        }

        request.onupgradeneeded = function () {
          var db = request.result;

          if (!db.objectStoreNames.contains('courses')) {
            db.createObjectStore('courses', { keyPath: 'courseId' });
          }

          if (!db.objectStoreNames.contains('topics')) {
            var topics = db.createObjectStore('topics', { keyPath: 'id' });
            topics.createIndex('courseId', 'courseId', { unique: false });
            topics.createIndex('byCourseLectureNorm', ['courseId', 'lecture', 'normKey'], { unique: false });
          }

          if (!db.objectStoreNames.contains('questions')) {
            var questions = db.createObjectStore('questions', { keyPath: 'uid' });
            questions.createIndex('courseId', 'courseId', { unique: false });
            questions.createIndex('byCourseQuestionId', ['courseId', 'questionId'], { unique: true });
            questions.createIndex('topicId', 'topicId', { unique: false });
          }

          if (!db.objectStoreNames.contains('quarantine')) {
            var quarantine = db.createObjectStore('quarantine', { keyPath: 'id', autoIncrement: true });
            quarantine.createIndex('courseId', 'courseId', { unique: false });
          }
        };

        request.onsuccess = function () {
          var db = request.result;
          db.onversionchange = function () {
            db.close();
            dbPromise = null;
            var banner = document.getElementById('env-banner');
            if (banner) {
              banner.hidden = false;
              banner.className = 'env-banner is-danger';
              banner.textContent = '資料庫結構已在其他分頁更新，請重新載入本頁（F5）。';
            }
          };
          resolve(db);
        };

        request.onerror = function () {
          dbPromise = null;
          reject(request.error || new Error('無法開啟 IndexedDB'));
        };

        request.onblocked = function () {
          dbPromise = null;
          reject(new Error('其他分頁佔用資料庫，請關閉後重試'));
        };
      });

      return dbPromise;
    }

    function tx(storeNames, mode, work) {
      return open().then(function (db) { return withTx(db, storeNames, mode, work); });
    }

    function getAll(storeName) {
      return tx([storeName], 'readonly', function (t) {
        return reqToPromise(t.objectStore(storeName).getAll());
      });
    }

    function getAllByCourse(storeName, courseId) {
      return tx([storeName], 'readonly', function (t) {
        return reqToPromise(t.objectStore(storeName).index('courseId').getAll(courseId));
      });
    }

    function get(storeName, key) {
      return tx([storeName], 'readonly', function (t) {
        return reqToPromise(t.objectStore(storeName).get(key));
      });
    }

    function put(storeName, record) {
      return tx([storeName], 'readwrite', function (t) {
        t.objectStore(storeName).put(record);
      });
    }

    function putMany(storeName, records) {
      if (!records || !records.length) return Promise.resolve();
      return tx([storeName], 'readwrite', function (t) {
        var store = t.objectStore(storeName);
        records.forEach(function (record) { store.put(record); });
      });
    }

    function remove(storeName, key) {
      return tx([storeName], 'readwrite', function (t) {
        t.objectStore(storeName).delete(key);
      });
    }

    function deleteByCourse(storeName, courseId) {
      return tx([storeName], 'readwrite', function (t) {
        deleteByCourseInTx(t, storeName, courseId);
      });
    }

    function deleteByCourseInTx(t, storeName, courseId) {
      var store = t.objectStore(storeName);
      var index = store.index('courseId');
      var cursorReq = index.openKeyCursor(IDBKeyRange.only(courseId));
      cursorReq.onsuccess = function (event) {
        var cursor = event.target.result;
        if (!cursor) return;
        store.delete(cursor.primaryKey);
        cursor.continue();
      };
    }

    function deleteCourseCascade(courseId) {
      return tx(['courses', 'topics', 'questions', 'quarantine'], 'readwrite', function (t) {
        t.objectStore('courses').delete(courseId);
        deleteByCourseInTx(t, 'topics', courseId);
        deleteByCourseInTx(t, 'questions', courseId);
        deleteByCourseInTx(t, 'quarantine', courseId);
      });
    }

    function writeImport(payload) {
      return tx(['topics', 'questions', 'quarantine'], 'readwrite', function (t) {
        var topics = t.objectStore('topics');
        var questions = t.objectStore('questions');
        var quarantine = t.objectStore('quarantine');
        (payload.topics || []).forEach(function (record) { topics.put(record); });
        (payload.questions || []).forEach(function (record) { questions.put(record); });
        (payload.quarantine || []).forEach(function (record) { quarantine.put(record); });
      });
    }

    function clearAll() {
      return tx(['courses', 'topics', 'questions', 'quarantine'], 'readwrite', function (t) {
        t.objectStore('courses').clear();
        t.objectStore('topics').clear();
        t.objectStore('questions').clear();
        t.objectStore('quarantine').clear();
      });
    }

    return {
      kind: 'indexeddb',
      init: function () { return open().then(function () { return { kind: 'indexeddb', version: DB_VERSION }; }); },
      getAll: getAll,
      getAllByCourse: getAllByCourse,
      get: get,
      put: put,
      putMany: putMany,
      remove: remove,
      deleteByCourse: deleteByCourse,
      deleteCourseCascade: deleteCourseCascade,
      writeImport: writeImport,
      clearAll: clearAll
    };
  })();

  /* ---------------- 記憶體 backend（同一組原語） ---------------- */

  var memory = (function () {
    var data = { courses: [], topics: [], questions: [], quarantine: [] };
    var seq = 1;

    function byCourse(list, courseId) {
      return list.filter(function (record) { return record.courseId === courseId; });
    }

    return {
      kind: 'memory',
      init: function () { return Promise.resolve({ kind: 'memory', version: DB_VERSION }); },
      getAll: function (storeName) { return Promise.resolve(data[storeName].slice()); },
      getAllByCourse: function (storeName, courseId) {
        return Promise.resolve(byCourse(data[storeName], courseId).slice());
      },
      get: function (storeName, key) {
        var found = data[storeName].filter(function (r) { return r[KEY_PATH[storeName]] === key; })[0];
        return Promise.resolve(found || null);
      },
      put: function (storeName, record) {
        var list = data[storeName];
        var key = record[KEY_PATH[storeName]];
        if (storeName === 'quarantine' && (key === undefined || key === null)) {
          record.id = seq++;
          list.push(record);
          return Promise.resolve();
        }
        for (var i = 0; i < list.length; i += 1) {
          if (list[i][KEY_PATH[storeName]] === key) { list[i] = record; return Promise.resolve(); }
        }
        list.push(record);
        return Promise.resolve();
      },
      putMany: function (storeName, records) {
        var self = this;
        (records || []).forEach(function (record) { self.put(storeName, record); });
        return Promise.resolve();
      },
      remove: function (storeName, key) {
        data[storeName] = data[storeName].filter(function (r) { return r[KEY_PATH[storeName]] !== key; });
        return Promise.resolve();
      },
      deleteByCourse: function (storeName, courseId) {
        data[storeName] = data[storeName].filter(function (r) { return r.courseId !== courseId; });
        return Promise.resolve();
      },
      deleteCourseCascade: function (courseId) {
        data.courses = data.courses.filter(function (r) { return r.courseId !== courseId; });
        data.topics = data.topics.filter(function (r) { return r.courseId !== courseId; });
        data.questions = data.questions.filter(function (r) { return r.courseId !== courseId; });
        data.quarantine = data.quarantine.filter(function (r) { return r.courseId !== courseId; });
        return Promise.resolve();
      },
      writeImport: function (payload) {
        var self = this;
        (payload.topics || []).forEach(function (r) { self.put('topics', r); });
        (payload.questions || []).forEach(function (r) { self.put('questions', r); });
        (payload.quarantine || []).forEach(function (r) { self.put('quarantine', r); });
        return Promise.resolve();
      },
      clearAll: function () {
        data = { courses: [], topics: [], questions: [], quarantine: [] };
        return Promise.resolve();
      }
    };
  })();

  /* ---------------- repository ---------------- */

  function init() {
    return idb.init().then(function (info) {
      backend = idb;
      backendKind = info.kind;
      return info;
    }).catch(function (err) {
      backend = memory;
      backendKind = 'memory';
      backendError = err;
      return { kind: 'memory', version: DB_VERSION, error: String(err && err.message ? err.message : err) };
    });
  }

  function listCourses() {
    return backend.getAll('courses').then(function (list) {
      return list.sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    });
  }

  function createCourse(name) {
    var trimmed = String(name || '').trim();
    if (!trimmed) return Promise.reject(new Error('課程名稱不可為空'));
    var now = Date.now();
    var record = {
      courseId: makeId('c_'),
      name: trimmed,
      createdAt: now,
      updatedAt: now
    };
    return backend.put('courses', record).then(function () {
      notifyChange();
      return record;
    });
  }

  function renameCourse(courseId, name) {
    var trimmed = String(name || '').trim();
    if (!trimmed) return Promise.reject(new Error('課程名稱不可為空'));
    return backend.get('courses', courseId).then(function (course) {
      if (!course) throw new Error('找不到課程');
      course.name = trimmed;
      course.updatedAt = Date.now();
      return backend.put('courses', course).then(function () {
        notifyChange();
        return course;
      });
    });
  }

  function deleteCourse(courseId) {
    return backend.deleteCourseCascade(courseId).then(function () { notifyChange(); });
  }

  function loadCourse(courseId) {
    return Promise.all([
      backend.getAllByCourse('topics', courseId),
      backend.getAllByCourse('questions', courseId),
      backend.getAllByCourse('quarantine', courseId)
    ]).then(function (results) {
      return { topics: results[0], questions: results[1], quarantine: results[2] };
    });
  }

  function getTopics(courseId) { return backend.getAllByCourse('topics', courseId); }
  function getQuestions(courseId) { return backend.getAllByCourse('questions', courseId); }
  function getQuarantine(courseId) { return backend.getAllByCourse('quarantine', courseId); }

  function saveQuestion(question) { return backend.put('questions', question); }
  function saveQuestions(questions) {
    return backend.putMany('questions', questions).then(function () { notifyChange(); });
  }
  function saveTopics(topics) {
    return backend.putMany('topics', topics).then(function () { notifyChange(); });
  }
  function deleteTopic(topicId) {
    return backend.remove('topics', topicId).then(function () { notifyChange(); });
  }
  function clearQuarantine(courseId) {
    return backend.deleteByCourse('quarantine', courseId).then(function () { notifyChange(); });
  }
  function writeImport(payload) {
    return backend.writeImport(payload).then(function () { notifyChange(); });
  }
  function clearAll() {
    return backend.clearAll().then(function () { notifyChange(); });
  }

  function storageInfo() {
    var out = { kind: backendKind, estimated: null, persisted: null };
    if (root.navigator && root.navigator.storage) {
      if (typeof root.navigator.storage.estimate === 'function') {
        out.estimated = root.navigator.storage.estimate().catch(function () { return null; });
      }
      if (typeof root.navigator.storage.persisted === 'function') {
        out.persisted = root.navigator.storage.persisted().catch(function () { return null; });
      }
    }
    return out;
  }

  function requestPersist() {
    if (!(root.navigator && root.navigator.storage && root.navigator.storage.persist)) {
      return Promise.resolve(false);
    }
    return root.navigator.storage.persist().catch(function () { return false; });
  }

  function readLastCourseId() {
    try { return root.localStorage.getItem(LAST_COURSE_KEY); } catch (err) { return null; }
  }

  function writeLastCourseId(courseId) {
    try {
      if (courseId) root.localStorage.setItem(LAST_COURSE_KEY, courseId);
      else root.localStorage.removeItem(LAST_COURSE_KEY);
    } catch (err) { /* 私密模式或 file:// 可能不可用，忽略 */ }
  }

  function makeTopicId(courseId, lecture, normKey) {
    return courseId + '|' + lecture + '|' + normKey;
  }

  function makeQuestionUid(courseId, questionId) {
    return courseId + '|' + questionId;
  }

  return {
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION,
    init: init,
    get backendKind() { return backendKind; },
    get backendError() { return backendError; },
    listCourses: listCourses,
    createCourse: createCourse,
    renameCourse: renameCourse,
    deleteCourse: deleteCourse,
    loadCourse: loadCourse,
    getTopics: getTopics,
    getQuestions: getQuestions,
    getQuarantine: getQuarantine,
    saveQuestion: saveQuestion,
    saveQuestions: saveQuestions,
    saveTopics: saveTopics,
    deleteTopic: deleteTopic,
    clearQuarantine: clearQuarantine,
    writeImport: writeImport,
    clearAll: clearAll,
    storageInfo: storageInfo,
    requestPersist: requestPersist,
    readLastCourseId: readLastCourseId,
    writeLastCourseId: writeLastCourseId,
    makeTopicId: makeTopicId,
    makeQuestionUid: makeQuestionUid,
    setChangeListener: setChangeListener
  };
});
