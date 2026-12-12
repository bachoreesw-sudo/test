import { showToast, openModal, closeModal } from '../js/app.js';
import { firebaseSync } from '../js/firebase.js';

export function renderLiveJudging(container, state, ctx) {
  const teamA = state.teams.find((t) => t.id === state.activeMatch.teamAId) || state.teams[0] || { id: 'teamA', name: 'TEAM A', bluetoothName: 'TEAM A (Standby)', score: 0 };
  const teamB = state.teams.find((t) => t.id === state.activeMatch.teamBId) || state.teams[1] || { id: 'teamB', name: 'TEAM B', bluetoothName: 'TEAM B (Standby)', score: 0 };

  const missionState = { A: {}, B: {} };
  const manualAdj = { A: 0, B: 0 };
  const history = [];

  const calcTotal = (side) => {
    let total = manualAdj[side];
    state.scoringRules.forEach((r) => {
      if (missionState[side][r.id] === 'PASS') total += Number(r.points) || 0;
    });
    return total;
  };

  const renderHistory = () => {
    const list = document.getElementById('judging-history-list');
    if (!list) return;
    if (history.length === 0) {
      list.innerHTML = '<div style="color:var(--text-muted);font-size:0.85rem;">Tap PASS/FAIL, +/- adjust, or Add Note to record events.</div>';
      return;
    }
    list.innerHTML = history.map((h) => `
      <div class="history-item">
        <div>
          <div style="font-size:0.75rem;color:var(--text-muted);">${h.timeStr}</div>
          <div style="font-weight:800;">${h.teamName}</div>
          <div style="font-size:0.82rem;">${h.label}</div>
        </div>
        <div style="font-weight:800;color:${h.color};">${h.badge}</div>
      </div>
    `).join('');
  };

  const updateScoresUI = () => {
    document.getElementById('score-val-A').textContent = calcTotal('A');
    document.getElementById('score-val-B').textContent = calcTotal('B');
  };

  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div style="font-weight:800;font-size:1.1rem;">${state.tournament.name} | ${state.activeMatch.round}</div>
      <div style="display:flex;align-items:center;gap:10px;">
        <button class="btn btn-outline" id="btn-add-mission">+ ADD MISSION</button>
        <span class="robot-badge stopped">● LIVE</span>
        <span style="font-weight:800;">${state.activeMatch.matchNumber}</span>
      </div>
    </div>

    <div class="judging-layout">
      ${renderJudgeTeamPanel('A', teamA, state.scoringRules)}
      ${renderJudgeTeamPanel('B', teamB, state.scoringRules)}

      <aside class="panel">
        <h3 style="font-size:1rem;font-weight:800;margin-bottom:12px;">SCORING HISTORY</h3>
        <div class="history-list" id="judging-history-list"></div>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px;">
          <button class="btn btn-primary" id="btn-confirm-scores">CONFIRM SCORES</button>
          <button class="btn btn-success" id="btn-submit-results">SUBMIT RESULTS</button>
        </div>
      </aside>
    </div>
  `;

  renderHistory();

  container.querySelectorAll('.mission-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const side = btn.dataset.side;
      const ruleId = btn.dataset.ruleId;
      const pts = Number(btn.dataset.points);
      const outcome = btn.dataset.outcome;
      const ruleName = btn.dataset.rule;

      const row = btn.closest('.mission-actions');
      row.querySelectorAll('.mission-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');

      missionState[side][ruleId] = outcome;
      updateScoresUI();

      history.unshift({
        timeStr: new Date().toLocaleTimeString(),
        teamName: side === 'A' ? teamA.name : teamB.name,
        label: ruleName,
        badge: outcome === 'PASS' ? `+${pts}` : 'FAIL',
        color: outcome === 'PASS' ? 'var(--status-green)' : 'var(--status-red)'
      });
      renderHistory();
    });
  });

  container.querySelectorAll('.adj-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const side = btn.dataset.side;
      const delta = Number(btn.dataset.delta);
      manualAdj[side] += delta;
      updateScoresUI();

      history.unshift({
        timeStr: new Date().toLocaleTimeString(),
        teamName: side === 'A' ? teamA.name : teamB.name,
        label: delta > 0 ? 'Bonus / Manual +' : 'Penalty / Manual -',
        badge: delta > 0 ? `+${delta}` : `${delta}`,
        color: delta > 0 ? 'var(--status-green)' : 'var(--status-red)'
      });
      renderHistory();
    });
  });

  container.querySelectorAll('.add-note-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const side = btn.dataset.side;
      const input = document.getElementById(`note-input-${side}`);
      const text = input.value.trim();
      if (!text) return showToast('Please enter a note first', 'warning');
      history.unshift({
        timeStr: new Date().toLocaleTimeString(),
        teamName: side === 'A' ? teamA.name : teamB.name,
        label: `Note: ${text}`,
        badge: 'NOTE',
        color: 'var(--electric-blue-dark)'
      });
      input.value = '';
      renderHistory();
      showToast('Note added', 'success');
    });
  });

  document.getElementById('btn-add-mission').onclick = () => {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">Add Mission / Rule</h3>
        <button class="btn btn-outline" id="close-mission-modal">✕</button>
      </div>
      <div class="form-group">
        <label class="form-label">Mission Name</label>
        <input type="text" id="new-mission-name" class="form-input" placeholder="e.g. Pick up bonus cube" />
      </div>
      <div class="form-group">
        <label class="form-label">Points</label>
        <input type="number" id="new-mission-pts" class="form-input" value="25" />
      </div>
      <button class="btn btn-primary" style="width:100%;" id="confirm-add-mission">Add Mission</button>
    `);
    document.getElementById('close-mission-modal').onclick = closeModal;
    document.getElementById('confirm-add-mission').onclick = () => {
      const name = document.getElementById('new-mission-name').value.trim();
      const points = Number(document.getElementById('new-mission-pts').value) || 0;
      if (!name) return;
      state.scoringRules.push({ id: `r-${Date.now()}`, name, points });
      ctx.save();
      closeModal();
      renderLiveJudging(container, state, ctx);
    };
  };

  document.getElementById('btn-confirm-scores').onclick = () => {
    showToast(`Confirmed: ${teamA.name} (${calcTotal('A')}) vs ${teamB.name} (${calcTotal('B')})`, 'success');
  };

  document.getElementById('btn-submit-results').onclick = async () => {
    const finalA = calcTotal('A');
    const finalB = calcTotal('B');
    teamA.score = finalA;
    teamB.score = finalB;
    ctx.save();
    await firebaseSync.syncMatchState(state.activeMatch.matchNumber, {
      teamA: { id: teamA.id, score: finalA },
      teamB: { id: teamB.id, score: finalB },
      status: 'COMPLETED'
    }).catch(() => {});
    showToast('Match results submitted & synced!', 'success');
  };
}

function renderJudgeTeamPanel(side, team, rules) {
  return `
    <div class="judge-team-panel">
      <div class="judge-team-header ${side === 'A' ? 'team-a' : 'team-b'}">
        <div>
          <h2 style="font-size:1.25rem;font-weight:800;">${team.name}</h2>
          <div style="font-size:0.8rem;color:var(--text-muted);font-weight:700;">${team.bluetoothName || 'Standby'}</div>
        </div>
        <div style="text-align:right;">
          <div class="judge-score-big" id="score-val-${side}">0</div>
          <div style="font-size:0.72rem;font-weight:800;color:var(--text-muted);">POINTS</div>
        </div>
      </div>
      <div class="mission-list">
        ${rules.map((r) => `
          <div class="mission-row">
            <div>
              <div style="font-weight:700;">${r.name}</div>
              <div style="font-size:0.8rem;color:var(--electric-blue-dark);font-weight:700;">+${r.points} pts</div>
            </div>
            <div class="mission-actions">
              <button class="btn-pass mission-btn" data-side="${side}" data-rule-id="${r.id}" data-rule="${r.name}" data-points="${r.points}" data-outcome="PASS">PASS</button>
              <button class="btn-fail mission-btn" data-side="${side}" data-rule-id="${r.id}" data-rule="${r.name}" data-points="${r.points}" data-outcome="FAIL">FAIL</button>
            </div>
          </div>
        `).join('')}

        <div style="display:flex;gap:6px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--border-light);">
          <button class="btn btn-outline adj-btn" data-side="${side}" data-delta="-10" style="flex:1;min-height:38px;padding:6px;">-10</button>
          <button class="btn btn-outline adj-btn" data-side="${side}" data-delta="-5" style="flex:1;min-height:38px;padding:6px;">-5</button>
          <button class="btn btn-outline adj-btn" data-side="${side}" data-delta="5" style="flex:1;min-height:38px;padding:6px;">+5</button>
          <button class="btn btn-outline adj-btn" data-side="${side}" data-delta="10" style="flex:1;min-height:38px;padding:6px;">+10</button>
        </div>

        <div style="display:flex;gap:8px;margin-top:6px;">
          <input type="text" id="note-input-${side}" class="form-input" placeholder="Add judge note..." style="padding:8px 10px;font-size:0.85rem;" />
          <button class="btn btn-primary add-note-btn" data-side="${side}" style="min-height:38px;padding:8px 14px;">+ NOTE</button>
        </div>
      </div>
    </div>
  `;
}
