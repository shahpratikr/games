/**
 * word-forest.js — Word Forest game module
 * Implements the platform Module Interface: init(profileId, difficultyTier, container) + onExit(callback)
 * Reuses the tile-path question/answer/results mechanic from Number Quest / Sequence Sprint
 * (shared `gr-*` CSS classes and the same session/render/progress flow), themed as a forest.
 */

const WordForestGame = (function () {
  'use strict';

  const SESSION_LENGTH = 20;

  // ── Internal state ─────────────────────────────────────────────────────────
  let _profileId = null;
  let _tier = null;
  let _container = null;
  let _exitCallback = null;
  let _contentPool = [];
  let _sessionItems = [];
  let _answers = [];      // [{ chosen, isCorrect }] or null per question
  let _index = 0;
  let _confirmSubmit = false;
  let _submitted = false;
  let _listeners = [];

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // ── Module Interface ───────────────────────────────────────────────────────

  function onExit(callback) {
    _exitCallback = callback;
  }

  async function init(profileId, difficultyTier, container) {
    _profileId = profileId;
    _tier = difficultyTier;
    _container = container;

    _container.innerHTML = '<div class="nq-loading">🌳 Loading the forest...</div>';

    try {
      const raw = await apiFetch(`/api/games/word-forest/content/${_tier}`);
      _contentPool = [...raw];
    } catch (e) {
      _container.innerHTML = `<div class="nq-loading" style="color:#f55">Failed to load content: ${e.message}</div>`;
      return;
    }

    startSession();
  }

  function startSession() {
    _index = 0;
    _confirmSubmit = false;
    _submitted = false;
    const count = Math.min(SESSION_LENGTH, _contentPool.length);
    _sessionItems = shuffle([..._contentPool]).slice(0, count);
    _answers = new Array(_sessionItems.length).fill(null);
    render();
  }

  // ── Rendering ──────────────────────────────────────────────────────────────

  function render() {
    cleanup();
    _container.innerHTML = '';

    if (_submitted) {
      showResults();
      return;
    }

    if (_confirmSubmit) {
      showConfirmSubmit();
      return;
    }

    const currentItem = _sessionItems[_index];

    const wrapper = document.createElement('div');
    wrapper.className = 'wf-wrapper';

    wrapper.appendChild(buildTopbar());

    const stats = document.createElement('div');
    stats.className = 'ss-stats';

    const prevBtn = document.createElement('button');
    prevBtn.className = 'gr-nav-btn';
    prevBtn.textContent = '← Previous';
    prevBtn.disabled = _index === 0;
    addListener(prevBtn, 'click', navPrevious);

    const counter = document.createElement('span');
    counter.className = 'ss-counter';
    counter.textContent = `Question ${_index + 1} / ${_sessionItems.length}`;

    const nextBtn = document.createElement('button');
    nextBtn.className = 'gr-nav-btn';
    nextBtn.textContent = 'Next →';
    nextBtn.disabled = _index === _sessionItems.length - 1 || !_answers[_index];
    addListener(nextBtn, 'click', navNext);

    stats.appendChild(prevBtn);
    stats.appendChild(counter);
    stats.appendChild(nextBtn);
    wrapper.appendChild(stats);

    wrapper.appendChild(buildQuestionPanel(currentItem, _answers[_index], chosen => handleAnswer(chosen)));

    _container.appendChild(wrapper);
  }

  function navPrevious() {
    if (_index > 0) {
      _index--;
      render();
    }
  }

  function navNext() {
    if (_index < _sessionItems.length - 1 && _answers[_index]) {
      _index++;
      render();
    }
  }

  function buildTopbar() {
    const topbar = document.createElement('div');
    topbar.className = 'nq-topbar';

    const title = document.createElement('div');
    title.className = 'nq-title';
    title.textContent = '🌳 Word Forest';

    const backBtn = document.createElement('button');
    backBtn.className = 'btn-back-hub';
    backBtn.textContent = '← Hub';
    addListener(backBtn, 'click', handleExit);

    topbar.appendChild(title);
    topbar.appendChild(backBtn);
    return topbar;
  }

  function buildQuestionPanel(q, currentAnswer, onChoose) {
    const panel = document.createElement('div');
    panel.className = 'nq-question-panel wf-panel';

    const prompt = document.createElement('div');
    prompt.className = 'nq-question-prompt';
    prompt.textContent = q.prompt;
    panel.appendChild(prompt);

    if (q.visual) {
      const visual = document.createElement('div');
      visual.className = 'nq-question-visual';
      visual.textContent = q.visual;
      panel.appendChild(visual);
    }

    const optionsWrap = document.createElement('div');
    optionsWrap.className = 'nq-answer-options';

    const shuffledOptions = shuffle([...q.answerOptions]);
    shuffledOptions.forEach(option => {
      const btn = document.createElement('button');
      btn.className = 'nq-answer-btn wf-answer-btn';
      if (currentAnswer && currentAnswer.chosen === option) {
        btn.classList.add('gr-selected');
      }
      btn.textContent = String(option);
      addListener(btn, 'click', () => onChoose(option));
      optionsWrap.appendChild(btn);
    });

    panel.appendChild(optionsWrap);

    return panel;
  }

  // ── Answer Logic ───────────────────────────────────────────────────────────

  function handleAnswer(chosen) {
    const q = _sessionItems[_index];
    const isCorrect = chosen === q.correct;
    _answers[_index] = { chosen, isCorrect };

    if (_index === _sessionItems.length - 1) {
      _confirmSubmit = true;
    } else {
      _index++;
    }
    render();
  }

  // ── Progress API ───────────────────────────────────────────────────────────

  async function syncProgress() {
    const total = _sessionItems.length;
    const correct = _answers.filter(a => a && a.isCorrect).length;
    try {
      await apiFetch('/api/progress/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: _profileId,
          game_id: 'word-forest',
          correct: correct,
          total: total,
          level_reached: correct
        })
      });
    } catch (e) {
      console.warn('Progress sync failed:', e.message);
    }
  }

  // ── Confirm Submit Screen ──────────────────────────────────────────────────

  function showConfirmSubmit() {
    const answeredCount = _answers.filter(a => a).length;

    const wrapper = document.createElement('div');
    wrapper.className = 'wf-wrapper';
    wrapper.appendChild(buildTopbar());

    const confirm = document.createElement('div');
    confirm.className = 'gr-confirm';
    confirm.innerHTML = `
      <h2>Ready to Submit? 🌲</h2>
      <p>You've answered ${answeredCount} / ${_sessionItems.length} questions. Once submitted, you'll see your results.</p>
    `;

    const btns = document.createElement('div');
    btns.className = 'gr-complete-buttons';

    const submitBtn = document.createElement('button');
    submitBtn.className = 'btn-complete primary';
    submitBtn.textContent = '✅ Submit';
    addListener(submitBtn, 'click', () => {
      _confirmSubmit = false;
      _submitted = true;
      render();
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn-complete secondary';
    cancelBtn.textContent = '↩ Review Answers';
    addListener(cancelBtn, 'click', () => {
      _confirmSubmit = false;
      render();
    });

    btns.appendChild(submitBtn);
    btns.appendChild(cancelBtn);
    confirm.appendChild(btns);
    wrapper.appendChild(confirm);
    _container.appendChild(wrapper);
  }

  // ── Results Screen ─────────────────────────────────────────────────────────

  function showResults() {
    syncProgress();

    const total = _sessionItems.length;
    const correctCount = _answers.filter(a => a && a.isCorrect).length;

    const wrapper = document.createElement('div');
    wrapper.className = 'wf-wrapper';
    wrapper.appendChild(buildTopbar());

    const complete = document.createElement('div');
    complete.className = 'gr-complete';

    const header = document.createElement('div');
    header.className = 'gr-complete-header';
    header.innerHTML = `<h2>Forest Cleared! 🌳🎉</h2>`;
    const tally = document.createElement('div');
    tally.className = 'gr-tally';
    tally.textContent = `${correctCount} / ${total} correct`;
    header.appendChild(tally);
    complete.appendChild(header);

    complete.appendChild(buildResultsTable());

    const btns = document.createElement('div');
    btns.className = 'gr-complete-buttons';

    const playAgainBtn = document.createElement('button');
    playAgainBtn.className = 'btn-complete primary';
    playAgainBtn.textContent = '▶ Play Again';
    addListener(playAgainBtn, 'click', () => {
      startSession();
    });

    const hubBtn = document.createElement('button');
    hubBtn.className = 'btn-complete secondary';
    hubBtn.textContent = '🏠 Back to Hub';
    addListener(hubBtn, 'click', handleExit);

    btns.appendChild(playAgainBtn);
    btns.appendChild(hubBtn);
    complete.appendChild(btns);
    wrapper.appendChild(complete);
    _container.appendChild(wrapper);
  }

  function buildResultsTable() {
    const wrap = document.createElement('div');
    wrap.className = 'gr-table-wrap';
    const table = document.createElement('table');
    table.className = 'gr-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>#</th>
          <th>Your Answer</th>
          <th>Correct Answer</th>
          <th>Result</th>
        </tr>
      </thead>
    `;
    const tbody = document.createElement('tbody');

    _sessionItems.forEach((q, i) => {
      const ans = _answers[i];
      const row = document.createElement('tr');
      row.className = ans && ans.isCorrect ? '' : 'gr-row-wrong';

      const icon = ans ? (ans.isCorrect ? '<span class="gr-result-icon correct">✅</span>' : '<span class="gr-result-icon wrong">❌</span>') : '—';
      row.innerHTML = `
        <td>${i + 1}</td>
        <td>${ans ? String(ans.chosen) : '—'}</td>
        <td>${String(q.correct)}</td>
        <td>${icon}</td>
      `;

      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  // ── Exit ───────────────────────────────────────────────────────────────────

  function handleExit() {
    cleanup();
    _container.innerHTML = '';
    if (typeof _exitCallback === 'function') {
      _exitCallback();
    }
  }

  // ── Cleanup ────────────────────────────────────────────────────────────────

  function cleanup() {
    _listeners.forEach(({ el, type, fn }) => {
      el.removeEventListener(type, fn);
    });
    _listeners = [];
  }

  function addListener(el, type, fn) {
    el.addEventListener(type, fn);
    _listeners.push({ el, type, fn });
  }

  // ── Fetch helper ───────────────────────────────────────────────────────────

  async function apiFetch(url, opts) {
    const res = await fetch(url, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || res.statusText);
    }
    return res.json();
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  return { init, onExit };
})();
