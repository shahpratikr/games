/**
 * hub.js — Game Hub logic
 * Manages profile picker, hub screen, and game tile launching.
 */

(function () {
  'use strict';

  // ── State ──────────────────────────────────────────────────────────────────
  let activeProfile = null;
  let progressMap = {};   // game_id -> progress row

  // ── DOM refs (resolved after DOMContentLoaded) ─────────────────────────────
  let profilePickerView, hubView, gameContainerView;
  let profileCardsEl, hubGreetingEl, gameTilesEl;

  // ── Helpers ────────────────────────────────────────────────────────────────
  function showView(viewEl) {
    [profilePickerView, hubView, gameContainerView].forEach(v => {
      if (v) v.classList.remove('active');
    });
    if (viewEl) viewEl.classList.add('active');
  }

  async function apiFetch(url, opts) {
    const res = await fetch(url, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || res.statusText);
    }
    return res.json();
  }

  // ── Profile Picker ─────────────────────────────────────────────────────────
  async function loadProfiles() {
    const profiles = await apiFetch('/api/profiles');
    profileCardsEl.innerHTML = '';

    if (profiles.length === 0) {
      const empty = document.createElement('p');
      empty.style.cssText = 'color:var(--jungle-gold);font-size:1.1rem;margin-bottom:20px;';
      empty.textContent = 'No players yet — add one below! 👇';
      profileCardsEl.appendChild(empty);
    }

    profiles.forEach(profile => {
      const cardWrapper = document.createElement('div');
      cardWrapper.className = 'profile-card-wrapper';
      cardWrapper.style.position = 'relative';
      cardWrapper.style.display = 'inline-block';

      const card = document.createElement('button');
      card.className = 'profile-card';
      card.setAttribute('tabindex', '0');
      card.innerHTML = `
        <div class="avatar">${getAvatarEmoji(profile.name)}</div>
        <div class="profile-name">${escapeHtml(profile.name)}</div>
        <div class="profile-age">Age ${profile.age} · ${profile.difficulty_tier === 'early' ? '⭐ Early' : '🌟 Mid'}</div>
      `;
      card.addEventListener('click', () => handleProfileSelect(profile.id));

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'profile-delete-btn';
      deleteBtn.setAttribute('tabindex', '0');
      deleteBtn.innerHTML = '🗑️';
      deleteBtn.title = 'Delete player';
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleDeleteProfile(profile.id, profile.name);
      });

      cardWrapper.appendChild(card);
      cardWrapper.appendChild(deleteBtn);
      profileCardsEl.appendChild(cardWrapper);
    });

    // Add-player button (always visible at end)
    const addBtn = document.createElement('button');
    addBtn.className = 'profile-card add-player-card';
    addBtn.setAttribute('tabindex', '0');
    addBtn.innerHTML = `<div class="avatar">➕</div><div class="profile-name">Add Player</div>`;
    addBtn.addEventListener('click', showCreateForm);
    profileCardsEl.appendChild(addBtn);

    showView(profilePickerView);
  }

  function showCreateForm() {
    profileCardsEl.innerHTML = '';

    const form = document.createElement('div');
    form.className = 'create-profile-form';
    form.innerHTML = `
      <h3 style="color:var(--jungle-gold);margin-bottom:20px;font-size:1.5rem;">New Player 🌟</h3>
      <label class="form-label">Name
        <input id="new-name" type="text" class="form-input" placeholder="e.g. Alex" maxlength="40" autocomplete="off" />
      </label>
      <label class="form-label">Age
        <input id="new-age" type="number" class="form-input" placeholder="e.g. 6" min="1" max="18" />
      </label>
      <div id="tier-preview" class="tier-preview"></div>
      <div class="form-actions">
        <button id="btn-create-confirm" class="btn btn-create">Create Player ✅</button>
        <button id="btn-create-cancel" class="btn btn-cancel">Cancel ❌</button>
      </div>
      <div id="create-error" class="create-error"></div>
    `;
    profileCardsEl.appendChild(form);

    const nameInput = document.getElementById('new-name');
    const ageInput  = document.getElementById('new-age');
    const tierPreview = document.getElementById('tier-preview');

    function updateTierPreview() {
      const age = parseInt(ageInput.value, 10);
      if (!isNaN(age) && age >= 1 && age <= 18) {
        const tier = age <= 6 ? 'early' : 'mid';
        tierPreview.textContent = tier === 'early'
          ? '⭐ Early tier (counting, shapes)'
          : '🌟 Mid tier (addition, subtraction)';
        tierPreview.style.color = 'var(--jungle-green-pale)';
      } else {
        tierPreview.textContent = '';
      }
    }
    ageInput.addEventListener('input', updateTierPreview);
    nameInput.focus();

    document.getElementById('btn-create-confirm').addEventListener('click', async () => {
      const name = nameInput.value.trim();
      const age  = parseInt(ageInput.value, 10);
      const errorEl = document.getElementById('create-error');
      errorEl.textContent = '';

      if (!name) { errorEl.textContent = 'Please enter a name.'; return; }
      if (isNaN(age) || age < 1 || age > 18) { errorEl.textContent = 'Please enter an age between 1 and 18.'; return; }

      const difficulty_tier = age <= 6 ? 'early' : 'mid';
      try {
        await apiFetch('/api/profiles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, age, difficulty_tier })
        });
        await loadProfiles();
      } catch (e) {
        errorEl.textContent = 'Could not create player: ' + e.message;
      }
    });

    document.getElementById('btn-create-cancel').addEventListener('click', loadProfiles);
  }

  async function handleProfileSelect(profileId) {
    activeProfile = await apiFetch(`/api/profiles/${profileId}/select`, { method: 'POST' });
    await showHub(profileId);
  }

  async function handleDeleteProfile(profileId, profileName) {
    const confirmed = confirm(`Delete "${escapeHtml(profileName)}" and all their game data? This cannot be undone.`);
    if (!confirmed) return;

    try {
      await apiFetch(`/api/profiles/${profileId}`, { method: 'DELETE' });
      await loadProfiles();
    } catch (e) {
      alert('Could not delete player: ' + e.message);
    }
  }

  async function handleResetStats(gameId, gameName) {
    if (!activeProfile) return;
    const confirmed = confirm(`Reset statistics for "${escapeHtml(gameName)}"? This cannot be undone.`);
    if (!confirmed) return;

    try {
      await apiFetch('/api/progress/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_id: activeProfile.id, game_id: gameId })
      });
      await showHub(activeProfile.id);
    } catch (e) {
      alert('Could not reset statistics: ' + e.message);
    }
  }

  function getAvatarEmoji(name) {
    // Simple deterministic avatar based on first letter
    const map = {
      A: '🐸', B: '🦋', C: '🐢', D: '🦜', E: '🌺',
      F: '🍎', G: '🌟', H: '🐝', I: '🦁', J: '🐠',
      K: '🌈', L: '🌴', M: '🐒', N: '🦊', O: '🐘',
      P: '🦚', Q: '🌸', R: '🦋', S: '⭐', T: '🌻',
      U: '🦅', V: '🐬', W: '🌊', X: '🎋', Y: '🌿', Z: '🦓'
    };
    const key = (name || 'A')[0].toUpperCase();
    return map[key] || '🌟';
  }

  // ── Hub ────────────────────────────────────────────────────────────────────
  window.showHub = async function showHub(profileId) {
    if (!activeProfile || activeProfile.id !== profileId) {
      // Re-fetch profile if needed (e.g. returning from game without re-selecting)
      activeProfile = await apiFetch(`/api/profiles/${profileId}/select`, { method: 'POST' });
    }

    hubGreetingEl.textContent = `Hi ${activeProfile.name}! 👋`;

    // Fetch progress for this profile
    const progressRows = await apiFetch(`/api/profiles/${profileId}/progress`);
    progressMap = {};
    progressRows.forEach(row => {
      progressMap[row.game_id] = row;
    });

    renderGameTiles();
    showView(hubView);
  };

  function renderGameTiles() {
    gameTilesEl.innerHTML = '';

    const games = [
      { id: 'number-quest', name: 'Number Quest', icon: '🌴' },
      { id: 'sequence-sprint', name: 'Sequence Sprint', icon: '⚡' },
      { id: 'word-forest', name: 'Word Forest', icon: '🌳' }
    ];

    games.forEach(game => {
      const prog = progressMap[game.id];
      const levelReached = prog ? prog.level_reached : 0;
      const attempts = prog ? prog.attempts : 0;
      const correct = prog ? prog.correct : 0;
      const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : null;

      const tileWrapper = document.createElement('div');
      tileWrapper.className = 'game-tile-wrapper';

      const tile = document.createElement('button');
      tile.className = 'game-tile';
      tile.setAttribute('tabindex', '0');
      tile.innerHTML = `
        <div class="game-icon">${game.icon}</div>
        <div class="game-name">${escapeHtml(game.name)}</div>
        <div class="game-progress">
          ${levelReached > 0
            ? `Level ${levelReached} reached${accuracy !== null ? ` · ${accuracy}% accuracy` : ''}`
            : 'Not started yet'}
        </div>
      `;
      tile.addEventListener('click', () => launchGame(game.id));

      const resetBtn = document.createElement('button');
      resetBtn.className = 'game-reset-btn';
      resetBtn.setAttribute('tabindex', '0');
      resetBtn.innerHTML = '🔄';
      resetBtn.title = 'Reset statistics';
      resetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleResetStats(game.id, game.name);
      });

      tileWrapper.appendChild(tile);
      tileWrapper.appendChild(resetBtn);
      gameTilesEl.appendChild(tileWrapper);
    });
  }

  // ── Game Launcher ──────────────────────────────────────────────────────────
  function launchGame(gameId) {
    showView(gameContainerView);
    gameContainerView.innerHTML = '';

    if (gameId === 'number-quest') {
      if (typeof NumberQuestGame === 'undefined') {
        gameContainerView.innerHTML = '<p style="color:white;padding:40px;text-align:center;">Game script not loaded.</p>';
        return;
      }
      NumberQuestGame.onExit(() => {
        window.showHub(activeProfile.id);
      });
      NumberQuestGame.init(activeProfile.id, activeProfile.difficulty_tier, gameContainerView);
    } else if (gameId === 'sequence-sprint') {
      if (typeof SequenceSprintGame === 'undefined') {
        gameContainerView.innerHTML = '<p style="color:white;padding:40px;text-align:center;">Game script not loaded.</p>';
        return;
      }
      SequenceSprintGame.onExit(() => {
        window.showHub(activeProfile.id);
      });
      SequenceSprintGame.init(activeProfile.id, activeProfile.difficulty_tier, gameContainerView);
    } else if (gameId === 'word-forest') {
      if (typeof WordForestGame === 'undefined') {
        gameContainerView.innerHTML = '<p style="color:white;padding:40px;text-align:center;">Game script not loaded.</p>';
        return;
      }
      WordForestGame.onExit(() => {
        window.showHub(activeProfile.id);
      });
      WordForestGame.init(activeProfile.id, activeProfile.difficulty_tier, gameContainerView);
    }
  }

  // ── Escape helper ──────────────────────────────────────────────────────────
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  // ── Init ───────────────────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    profilePickerView  = document.getElementById('profile-picker');
    hubView            = document.getElementById('hub');
    gameContainerView  = document.getElementById('game-container');
    profileCardsEl     = document.getElementById('profile-cards');
    hubGreetingEl      = document.getElementById('hub-greeting');
    gameTilesEl        = document.getElementById('game-tiles');

    // Switch profile button
    document.getElementById('btn-switch-profile').addEventListener('click', () => {
      activeProfile = null;
      loadProfiles();
    });

    loadProfiles();
  });
})();
