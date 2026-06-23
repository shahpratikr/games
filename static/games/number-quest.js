/**
 * number-quest.js — Number Quest game module
 * Implements the platform Module Interface: init(profileId, difficultyTier, container) + onExit(callback)
 */

const NumberQuestGame = (function () {
  'use strict';

  // ── Internal state ─────────────────────────────────────────────────────────
  let _profileId = null;
  let _tier = null;
  let _container = null;
  let _exitCallback = null;
  let _contentPool = [];
  let _currentTileIndex = 0;
  let _unlockedUpTo = 0;
  let _usedQuestionIds = new Set();
  let _currentQuestion = null;
  let _listeners = [];    // [{el, type, fn}] for cleanup

  const TOTAL_TILES = 12;   // indices 0..11; tile 0 = start, tile 11 = finish
  const MAX_WRONG_BEFORE_SKIP = 3;

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  let _wrongStreak = 0;

  const TILE_EMOJIS = ['🏕️', '🌿', '🍃', '🌺', '🦋', '🐸', '🌴', '🍌', '🐒', '🌟', '⭐', '🏆'];

  // ── Module Interface ───────────────────────────────────────────────────────

  function onExit(callback) {
    _exitCallback = callback;
  }

  async function init(profileId, difficultyTier, container) {
    _profileId = profileId;
    _tier = difficultyTier;
    _container = container;
    _usedQuestionIds = new Set();
    _wrongStreak = 0;
    _currentQuestion = null;

    // Load resume level from server progress
    _unlockedUpTo = 0;
    _currentTileIndex = 0;

    try {
      const progressRows = await apiFetch(`/api/profiles/${profileId}/progress`);
      const nqRow = progressRows.find(r => r.game_id === 'number-quest');
      if (nqRow && nqRow.level_reached > 0) {
        _currentTileIndex = Math.min(nqRow.level_reached, TOTAL_TILES - 1);
        _unlockedUpTo = _currentTileIndex;
      }
    } catch (e) {
      // Non-fatal — start fresh
    }

    // Load content
    _container.innerHTML = '<div class="nq-loading">🌿 Loading your quest...</div>';

    try {
      const raw = await apiFetch(`/api/games/number-quest/content/${_tier}`);
      _contentPool = shuffle([...raw]);
    } catch (e) {
      _container.innerHTML = `<div class="nq-loading" style="color:#f55">Failed to load content: ${e.message}</div>`;
      return;
    }

    render();
  }

  // ── Rendering ──────────────────────────────────────────────────────────────

  function render() {
    cleanup();
    _container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'nq-wrapper';

    // Top bar
    const topbar = document.createElement('div');
    topbar.className = 'nq-topbar';

    const title = document.createElement('div');
    title.className = 'nq-title';
    title.textContent = '🌴 Number Quest';

    const topbarRight = document.createElement('div');
    topbarRight.style.cssText = 'display:flex;gap:10px;align-items:center;';

    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn-reset';
    resetBtn.textContent = '🔄 Reset';
    addListener(resetBtn, 'click', handleReset);

    const backBtn = document.createElement('button');
    backBtn.className = 'btn-back-hub';
    backBtn.textContent = '← Hub';
    addListener(backBtn, 'click', handleExit);

    topbarRight.appendChild(resetBtn);
    topbarRight.appendChild(backBtn);
    topbar.appendChild(title);
    topbar.appendChild(topbarRight);
    wrapper.appendChild(topbar);

    // Progress bar
    const pbWrap = document.createElement('div');
    pbWrap.className = 'nq-progress-bar-wrap';
    const pb = document.createElement('div');
    pb.className = 'nq-progress-bar';
    pb.style.width = `${Math.round((_unlockedUpTo / (TOTAL_TILES - 1)) * 100)}%`;
    pbWrap.appendChild(pb);
    wrapper.appendChild(pbWrap);

    // Map
    wrapper.appendChild(buildMap());

    // Question panel (if not on start tile and not at finish)
    if (_currentTileIndex > 0 && _currentTileIndex < TOTAL_TILES - 1) {
      // Need to answer to advance to next tile (current tile is already unlocked if _currentTileIndex <= _unlockedUpTo)
      // We show a question to advance BEYOND current tile
      if (_currentTileIndex <= _unlockedUpTo) {
        // Standing on an unlocked tile — show question for the NEXT tile
        wrapper.appendChild(buildQuestionPanel());
      } else {
        // Landed on a new tile — show question
        wrapper.appendChild(buildQuestionPanel());
      }
    } else if (_currentTileIndex === 0) {
      // Start tile — show first question to advance
      wrapper.appendChild(buildQuestionPanel());
    }

    _container.appendChild(wrapper);
  }

  function buildMap() {
    const map = document.createElement('div');
    map.className = 'nq-map';

    for (let i = 0; i < TOTAL_TILES; i++) {
      const tile = document.createElement('div');
      tile.className = 'nq-tile';

      if (i === 0) {
        tile.classList.add('start');
      } else if (i === TOTAL_TILES - 1) {
        tile.classList.add('finish');
      }

      if (i <= _unlockedUpTo) {
        tile.classList.add('unlocked');
      } else {
        tile.classList.add('locked');
      }

      if (i === _currentTileIndex) {
        tile.classList.add('current');
      }

      tile.textContent = TILE_EMOJIS[i] || '🌿';
      map.appendChild(tile);

      // Arrow connector (not after last tile)
      if (i < TOTAL_TILES - 1) {
        const arrow = document.createElement('span');
        arrow.style.cssText = 'color:rgba(255,255,255,0.4);font-size:1rem;';
        arrow.textContent = '→';
        map.appendChild(arrow);
      }
    }

    return map;
  }

  function buildQuestionPanel() {
    if (!_currentQuestion) {
      _currentQuestion = pickQuestion();
    }
    if (!_currentQuestion) {
      // Pool exhausted — auto advance
      const panel = document.createElement('div');
      panel.className = 'nq-question-panel';
      panel.innerHTML = '<p style="font-size:1.3rem;color:#555">All questions answered! Keep going! 🎉</p>';
      return panel;
    }

    const q = _currentQuestion;
    const panel = document.createElement('div');
    panel.className = 'nq-question-panel';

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
      btn.className = 'nq-answer-btn';
      btn.textContent = String(option);
      addListener(btn, 'click', () => handleAnswer(option, btn, optionsWrap, feedbackEl));
      optionsWrap.appendChild(btn);
    });

    panel.appendChild(optionsWrap);

    const feedbackEl = document.createElement('div');
    feedbackEl.className = 'nq-feedback';
    panel.appendChild(feedbackEl);

    // Skip hint after too many wrong attempts (shown after first wrong)
    const skipHintEl = document.createElement('div');
    skipHintEl.id = 'nq-skip-hint';
    skipHintEl.style.cssText = 'font-size:0.9rem;color:#888;margin-top:10px;min-height:24px;';
    panel.appendChild(skipHintEl);

    return panel;
  }

  // ── Question Logic ─────────────────────────────────────────────────────────

  function pickQuestion() {
    const available = _contentPool.filter(q => !_usedQuestionIds.has(q.id));
    if (available.length === 0) return null;
    return available[Math.floor(Math.random() * available.length)];
  }

  async function handleAnswer(chosen, btn, optionsWrap, feedbackEl) {
    const q = _currentQuestion;
    const isCorrect = chosen === q.correct;

    // Disable all buttons during feedback
    const allBtns = optionsWrap.querySelectorAll('.nq-answer-btn');
    allBtns.forEach(b => { b.disabled = true; });

    if (isCorrect) {
      btn.classList.add('correct-flash');
      feedbackEl.className = 'nq-feedback correct';
      feedbackEl.textContent = '⭐ Correct!';
      _usedQuestionIds.add(q.id);
      _wrongStreak = 0;

      const newTile = Math.min(_currentTileIndex + 1, TOTAL_TILES - 1);

      // Report progress immediately
      await reportProgress(true, newTile);

      // Advance
      _currentTileIndex = newTile;
      _unlockedUpTo = Math.max(_unlockedUpTo, newTile);
      _currentQuestion = null;

      setTimeout(() => {
        if (_currentTileIndex === TOTAL_TILES - 1) {
          showComplete();
        } else {
          render();
        }
      }, 900);

    } else {
      btn.classList.add('wrong-flash');
      feedbackEl.className = 'nq-feedback wrong';
      feedbackEl.textContent = 'Try again! 🐒';
      _wrongStreak++;

      // Report wrong attempt immediately
      await reportProgress(false, _currentTileIndex);

      setTimeout(() => {
        allBtns.forEach(b => {
          b.disabled = false;
          b.classList.remove('wrong-flash');
        });
        feedbackEl.textContent = '';

        if (_wrongStreak >= MAX_WRONG_BEFORE_SKIP) {
          const skipHint = document.getElementById('nq-skip-hint');
          if (skipHint) {
            skipHint.innerHTML = `<button id="nq-skip-btn" style="background:#c48c3e;color:white;border:none;border-radius:8px;padding:8px 18px;font-size:0.95rem;cursor:pointer;min-height:44px;">Skip this question ➡️</button>`;
            const skipBtn = document.getElementById('nq-skip-btn');
            if (skipBtn) {
              skipBtn.addEventListener('click', handleSkip);
            }
          }
        }
      }, 900);
    }
  }

  function handleSkip() {
    // Mark question used, pick a new one, stay on same tile
    if (_currentQuestion) {
      _usedQuestionIds.add(_currentQuestion.id);
    }
    _currentQuestion = null;
    _wrongStreak = 0;
    render();
  }

  // ── Progress API ───────────────────────────────────────────────────────────

  async function reportProgress(correct, levelReached) {
    try {
      await apiFetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: _profileId,
          game_id: 'number-quest',
          correct: correct,
          level_reached: levelReached
        })
      });
    } catch (e) {
      // Non-fatal — progress will be partially saved
      console.warn('Progress report failed:', e.message);
    }
  }

  // ── Quest Complete ─────────────────────────────────────────────────────────

  function showComplete() {
    cleanup();
    _container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'nq-wrapper';

    // Top bar
    const topbar = document.createElement('div');
    topbar.className = 'nq-topbar';
    const title = document.createElement('div');
    title.className = 'nq-title';
    title.textContent = '🌴 Number Quest';
    const backBtn = document.createElement('button');
    backBtn.className = 'btn-back-hub';
    backBtn.textContent = '← Back to Hub';
    addListener(backBtn, 'click', handleExit);
    topbar.appendChild(title);
    topbar.appendChild(backBtn);
    wrapper.appendChild(topbar);

    const complete = document.createElement('div');
    complete.className = 'nq-complete';

    // Celebration stars animation
    const burst = document.createElement('div');
    burst.className = 'star-burst';
    const starEmojis = ['⭐', '🌟', '✨', '🎉', '🏆', '🌺', '🦋'];
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.textContent = starEmojis[i % starEmojis.length];
      s.style.left = `${Math.random() * 90 + 5}%`;
      s.style.animationDelay = `${(Math.random() * 2).toFixed(2)}s`;
      s.style.animationDuration = `${(1.8 + Math.random() * 1.5).toFixed(2)}s`;
      burst.appendChild(s);
    }
    complete.appendChild(burst);

    complete.innerHTML += `
      <h2>Quest Complete! 🎉</h2>
      <div class="complete-subtitle">Amazing job! You reached the treasure chest! 🏆</div>
    `;

    const btns = document.createElement('div');
    btns.className = 'nq-complete-buttons';

    const playAgainBtn = document.createElement('button');
    playAgainBtn.className = 'btn-complete primary';
    playAgainBtn.textContent = '▶ Play Again';
    addListener(playAgainBtn, 'click', () => {
      _usedQuestionIds = new Set();
      _currentTileIndex = 0;
      _unlockedUpTo = 0;
      _currentQuestion = null;
      _wrongStreak = 0;
      shuffle(_contentPool);
      render();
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

  // ── Reset ──────────────────────────────────────────────────────────────────

  async function handleReset() {
    try {
      await apiFetch('/api/progress/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_id: _profileId, game_id: 'number-quest' })
      });
    } catch (e) {
      console.warn('Reset API failed:', e.message);
    }
    _currentTileIndex = 0;
    _unlockedUpTo = 0;
    _usedQuestionIds = new Set();
    _currentQuestion = null;
    _wrongStreak = 0;
    shuffle(_contentPool);
    render();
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
