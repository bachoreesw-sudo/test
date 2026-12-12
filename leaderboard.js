import { showToast } from '../js/app.js';

export function renderLeaderboard(container, state) {
  const sorted = [...state.teams].sort((a, b) => b.score - a.score);
  const top3 = sorted.slice(0, 3);

  container.innerHTML = `
    <h1 style="font-family:var(--font-display);font-size:1.8rem;font-weight:800;margin-bottom:16px;">LEADERBOARD &amp; RESULTS</h1>

    <div class="podium-grid">
      ${top3.map((t, idx) => `
        <div class="podium-card ${idx === 0 ? 'rank-1' : ''}">
          <span class="podium-rank">${idx + 1}</span>
          <div style="font-weight:800;font-size:1.1rem;">${t.bluetoothName || t.name}</div>
          <div style="font-family:var(--font-display);font-size:2rem;font-weight:800;color:var(--navy-900);margin-top:4px;">
            ${t.score} pts
          </div>
        </div>
      `).join('')}
    </div>

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
        <h2 style="font-size:1.1rem;font-weight:800;">FULL STANDINGS</h2>
        <button class="btn btn-outline" id="btn-export-csv">EXPORT RESULTS (CSV)</button>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>TEAM</th>
            <th>SCORE</th>
            <th>TIME</th>
            <th>MISSIONS</th>
          </tr>
        </thead>
        <tbody>
          ${sorted.map((t, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${t.bluetoothName || t.name}</td>
              <td style="color:var(--electric-blue-dark);">${t.score}</td>
              <td>${t.time}</td>
              <td>${t.missions}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById('btn-export-csv').onclick = () => {
    const csv = ['Rank,Team,Score,Time,Missions', ...sorted.map((t, i) => `${i + 1},${t.name},${t.score},${t.time},${t.missions}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'robot-arena-results.csv';
    a.click();
    showToast('Exported results CSV', 'success');
  };
}
