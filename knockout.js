import { openModal, closeModal, showToast } from '../js/app.js';
import { esp32Manager } from '../js/esp32-manager.js';
import { arenaWS, ArenaWSClient } from '../js/ws-client.js';

export function renderKnockout(container, state, ctx) {
  const getTeam = (id) => state.teams.find((t) => t.id === id) || null;

  container.innerHTML = `
    <div class="tournament-header-bar">
      <div>
        <h1 style="font-family:var(--font-display);font-size:1.8rem;font-weight:800;">KNOCKOUT STAGE</h1>
        <div style="font-size:0.85rem;color:rgba(255,255,255,0.75);">ROUND OF 8 → SEMI-FINALS → FINAL</div>
      </div>
      <div class="round-tabs">
        <button class="btn btn-primary">ROUND OF 8</button>
        <button class="btn btn-navy">SEMI-FINAL</button>
        <button class="btn btn-navy">FINAL</button>
        <button class="btn btn-gold" id="btn-shuffle-round">
          <i data-lucide="shuffle" width="16" height="16"></i> SHUFFLE ROUND
        </button>
      </div>
    </div>

    <div class="bracket-canvas">
      <div class="bracket-grid">
        <div class="bracket-col">
          ${renderMatchBox('QUARTER-FINAL 1', getTeam(state.teams[0]?.id), getTeam(state.teams[1]?.id))}
          ${renderMatchBox('QUARTER-FINAL 2', getTeam(state.teams[2]?.id), getTeam(state.teams[3]?.id))}
        </div>
        <div class="bracket-col">
          ${renderMatchBox('SEMI-FINAL 1', null, null)}
        </div>
        <div class="champion-center">
          <div class="champion-badge"><i data-lucide="trophy" width="32" height="32"></i></div>
          <div style="font-weight:800;letter-spacing:2px;font-size:0.85rem;color:var(--navy-800);">CHAMPION</div>
          ${renderMatchBox('FINAL', null, null)}
        </div>
        <div class="bracket-col">
          ${renderMatchBox('SEMI-FINAL 2', null, null)}
        </div>
        <div class="bracket-col">
          ${renderMatchBox('QUARTER-FINAL 3', getTeam(state.teams[4]?.id), getTeam(state.teams[5]?.id))}
          ${renderMatchBox('QUARTER-FINAL 4', getTeam(state.teams[6]?.id), getTeam(state.teams[7]?.id))}
        </div>
      </div>
    </div>

    <div class="teams-tray-panel">
      <div class="teams-tray-header">
        <div>
          <span style="font-weight:800;letter-spacing:1px;">TEAMS IN ARENA</span>
          <span style="color:rgba(255,255,255,0.65);font-size:0.85rem;margin-left:8px;">| DRAG ONTO A SLOT • TAP TO RENAME</span>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn-outline" id="btn-add-team">+ ADD TEAM</button>
          <button class="btn btn-primary" id="btn-scan-ble">
            <i data-lucide="bluetooth-searching" width="16" height="16"></i> SCAN ESP32 BLUETOOTH
          </button>
        </div>
      </div>
      <div class="teams-grid">
        ${state.teams.map((t) => `
          <div class="team-card ${t.status === 'online' ? 'online' : 'offline'}" draggable="true" data-team-id="${t.id}" style="border-top-color:${t.color};">
            <div class="team-card-name">${t.name}</div>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:4px;">${t.bluetoothName || 'ESP32'}</div>
            <div style="font-family:var(--font-mono);font-size:0.95rem;font-weight:800;color:var(--navy-900);margin-bottom:6px;" data-live-time="${t.id}">
              ${t.time || '00:00.000'}
            </div>
            <div class="team-card-meta">
              <span class="status-dot ${t.status === 'online' || t.status === 'READY' || t.status === 'RUNNING' || t.status === 'FINISHED' ? 'online' : ''}"></span>
              <span style="font-weight:700;color:${t.status === 'online' || t.status === 'READY' || t.status === 'FINISHED' ? 'var(--status-green)' : t.status === 'RUNNING' ? 'var(--electric-blue)' : 'var(--status-gray)'};">
                ${t.status === 'online' ? 'Connected' : (t.status || 'Offline')}
              </span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('btn-scan-ble').onclick = async () => {
    try {
      showToast('Opening Bluetooth scanner...', 'info');
      const record = await esp32Manager.scanAndConnect((updated) => {
        const team = state.teams.find((t) => t.deviceId === updated.deviceId);
        if (team) {
          team.status = updated.connectionStatus;
          ctx.save();
        }
      });
      const existing = state.teams.find((t) => t.deviceId === record.deviceId);
      if (existing) {
        existing.status = 'online';
        existing.bluetoothName = record.bluetoothName;
      } else {
        state.teams.push({
          id: `t-${Date.now()}`,
          name: record.teamName,
          deviceId: record.deviceId,
          bluetoothName: record.bluetoothName,
          color: '#00a8ff',
          status: 'online',
          score: 0,
          time: '00:00.00',
          missions: '0/5'
        });
      }
      ctx.save();
      showToast(`Connected to ${record.bluetoothName}`, 'success');
      renderKnockout(container, state, ctx);
      if (window.lucide) window.lucide.createIcons();
    } catch (err) {
      showToast(err.message || 'Bluetooth scan cancelled or unsupported', 'error');
    }
  };

  document.getElementById('btn-shuffle-round').onclick = () => {
    state.teams.sort(() => Math.random() - 0.5);
    ctx.save();
    showToast('Shuffled teams for Quarter-Finals', 'success');
    renderKnockout(container, state, ctx);
    if (window.lucide) window.lucide.createIcons();
  };

  document.getElementById('btn-add-team').onclick = () => {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">Add Team</h3>
        <button class="btn btn-outline" id="close-add-team">✕</button>
      </div>
      <div class="form-group">
        <label class="form-label">Team Name</label>
        <input type="text" id="new-team-name" class="form-input" placeholder="e.g. CyberBot" />
      </div>
      <button class="btn btn-primary" style="width:100%;" id="confirm-add-team">Add Team</button>
    `);
    document.getElementById('close-add-team').onclick = closeModal;
    document.getElementById('confirm-add-team').onclick = () => {
      const name = document.getElementById('new-team-name').value.trim();
      if (!name) return;
      state.teams.push({
        id: `t-${Date.now()}`,
        name,
        deviceId: `ESP32-${name}`,
        bluetoothName: `ESP32-${name}`,
        color: '#00a8ff',
        status: 'offline',
        score: 0,
        time: '00:00.00',
        missions: '0/5'
      });
      ctx.save();
      closeModal();
      renderKnockout(container, state, ctx);
      if (window.lucide) window.lucide.createIcons();
    };
  };
}

function renderMatchBox(title, teamA, teamB) {
  return `
    <div class="bracket-match">
      <div class="bracket-match-title">${title}</div>
      <div class="bracket-slot">
        <span class="bracket-slot-name">
          ${teamA ? `<span style="width:6px;height:20px;border-radius:3px;background:${teamA.color};display:inline-block;"></span> ${teamA.name}` : '<span style="color:var(--text-muted);">TO BE DECIDED</span>'}
        </span>
        <span class="bracket-slot-score">${teamA?.time || '-'}</span>
      </div>
      <div class="bracket-slot">
        <span class="bracket-slot-name">
          ${teamB ? `<span style="width:6px;height:20px;border-radius:3px;background:${teamB.color};display:inline-block;"></span> ${teamB.name}` : '<span style="color:var(--text-muted);">TO BE DECIDED</span>'}
        </span>
        <span class="bracket-slot-score">${teamB?.time || '-'}</span>
      </div>
    </div>
  `;
}
