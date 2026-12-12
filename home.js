import { openModal, closeModal, showToast } from '../js/app.js';

export function renderHome(container, state, ctx) {
  const onlineCount = state.teams.filter((t) => t.status === 'online').length;
  const bleSupported = 'bluetooth' in navigator;

  container.innerHTML = `
    <section class="hero-banner">
      <div>
        <div style="font-size:0.85rem;font-weight:700;color:var(--gold-accent);letter-spacing:1.2px;margin-bottom:6px;">
          AUTONOMOUS ROBOT COMPETITION MANAGEMENT
        </div>
        <h1 class="hero-title">ROBOT ARENA</h1>
        <p class="hero-subtitle">
          Active Tournament: <strong>${state.tournament.name}</strong> — Manage Knockout Brackets, ESP32 BLE Race Control, and Real-Time Two-Judge Scoring.
        </p>
        <div class="hero-actions">
          <button class="btn btn-primary btn-lg" id="btn-create-tournament">
            <i data-lucide="plus-circle" width="20" height="20"></i> Create Tournament
          </button>
          <button class="btn btn-gold btn-lg" id="btn-open-bracket">
            <i data-lucide="git-fork" width="20" height="20"></i> Open Tournament
          </button>
        </div>
      </div>
      <div class="panel-dark" style="min-width:260px;">
        <div style="font-size:0.78rem;color:rgba(255,255,255,0.65);text-transform:uppercase;font-weight:700;">
          Bluetooth Device Status
        </div>
        <div style="font-size:1.3rem;font-weight:800;margin:8px 0;color:${bleSupported ? 'var(--status-green)' : 'var(--gold-accent)'};">
          ${bleSupported ? 'Web Bluetooth Ready' : 'Browser Not Supported'}
        </div>
        <div style="font-size:0.85rem;color:rgba(255,255,255,0.75);">
          ${bleSupported ? 'Chrome / Edge BLE adapter available for ESP32 scanning.' : 'Use Chrome/Edge on Windows or Android, or install the Android APK.'}
        </div>
      </div>
    </section>

    <section class="stats-grid">
      <div class="stat-card">
        <span class="stat-label">Registered Teams</span>
        <span class="stat-value">${state.teams.length}</span>
        <span class="stat-sub">Active in ${state.tournament.name}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Teams Online (BLE)</span>
        <span class="stat-value" style="color:var(--status-green);">${onlineCount}</span>
        <span class="stat-sub">${state.teams.length - onlineCount} Offline</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Current Match</span>
        <span class="stat-value" style="font-size:1.6rem;">${state.activeMatch.matchNumber}</span>
        <span class="stat-sub">${state.activeMatch.round}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Tournaments</span>
        <span class="stat-value">${state.tournamentsHistory.length}</span>
        <span class="stat-sub">Saved locally &amp; ready to sync</span>
      </div>
    </section>

    <section class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h2 style="font-size:1.15rem;font-weight:800;">Tournament History</h2>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Tournament Name</th>
            <th>Date</th>
            <th>Teams</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${state.tournamentsHistory.map((t) => `
            <tr>
              <td>${t.name}</td>
              <td>${t.date}</td>
              <td>${t.teamsCount}</td>
              <td><span class="robot-badge running">${t.status}</span></td>
              <td><button class="btn btn-outline" onclick="window.location.hash='#knockout'">Open</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </section>
  `;

  document.getElementById('btn-open-bracket').onclick = () => ctx.router.navigate('knockout');
  document.getElementById('btn-create-tournament').onclick = () => {
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">Create New Tournament</h3>
        <button class="btn btn-outline" id="close-modal-btn">✕</button>
      </div>
      <div class="form-group">
        <label class="form-label">Tournament Name</label>
        <input type="text" id="new-tourn-name" class="form-input" placeholder="e.g. NATIONAL ROBOTICS CUP 2026" />
      </div>
      <button class="btn btn-primary" style="width:100%;" id="confirm-create-tourn">Create &amp; Open Bracket</button>
    `);
    document.getElementById('close-modal-btn').onclick = closeModal;
    document.getElementById('confirm-create-tourn').onclick = () => {
      const name = document.getElementById('new-tourn-name').value.trim();
      if (!name) return showToast('Please enter a tournament name', 'warning');
      state.tournament = { id: `t-${Date.now()}`, name, createdAt: new Date().toISOString(), status: 'ACTIVE' };
      state.tournamentsHistory.unshift({ id: state.tournament.id, name, date: new Date().toISOString().slice(0, 10), teamsCount: state.teams.length, status: 'ACTIVE' });
      ctx.save();
      closeModal();
      showToast(`Created tournament: ${name}`, 'success');
      ctx.router.navigate('knockout');
    };
  };
}
