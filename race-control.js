import { RaceTimer } from '../js/timer.js';
import { showToast } from '../js/app.js';
import { esp32Manager, BLE_COMMANDS } from '../js/esp32-manager.js';
import { firebaseSync } from '../js/firebase.js';
import { VARCamera, attachDrawingCanvas } from '../js/var-camera.js';

let timerA = null;
let timerB = null;
let unsubBle = null;
const varCam = new VARCamera();

export function renderRaceControl(container, state, ctx) {
  const teamA = state.teams.find((t) => t.id === state.activeMatch.teamAId) || state.teams[0] || { name: 'TEAM A (No Device)', bluetoothName: 'Not Connected', deviceId: null };
  const teamB = state.teams.find((t) => t.id === state.activeMatch.teamBId) || state.teams[1] || { name: 'TEAM B (No Device)', bluetoothName: 'Not Connected', deviceId: null };

  container.innerHTML = `
    <!-- TOP: LIVE CAMERA & 5-MIN VAR -->
    <div class="panel" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div>
          <h3 style="font-size:1.05rem;font-weight:800;">LIVE ARENA CAMERA &amp; 5-MIN VAR (${state.activeMatch.round} | ${state.activeMatch.matchNumber})</h3>
          <div style="font-size:0.78rem;color:var(--text-muted);">USB Webcam / Laptop Cam / Bluetooth Cam / Mobile Link</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <select id="camera-select" class="form-select" style="width:auto;min-width:160px;padding:8px 12px;">
            <option value="">Default Camera</option>
          </select>
          <button class="btn btn-primary" id="btn-start-cam">CONNECT CAMERA</button>
          <button class="btn btn-outline" id="btn-link-mobile">LINK MOBILE / SCREEN</button>
          <select id="var-range-select" class="form-select" style="width:auto;padding:8px 12px;">
            <option value="15">Last 15s</option>
            <option value="30">Last 30s</option>
            <option value="60">Last 1 min</option>
            <option value="300" selected>Full 5 min</option>
          </select>
          <button class="btn btn-gold" id="btn-open-var">OPEN VAR REPLAY</button>
          <button class="btn btn-outline" id="btn-cam-fullscreen">FULLSCREEN</button>
        </div>
      </div>

      <div id="live-cam-box" style="position:relative;background:#050d1c;border-radius:10px;overflow:hidden;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;">
        <video id="live-cam-video" autoplay muted playsinline style="width:100%;height:100%;object-fit:contain;"></video>
        <div id="cam-placeholder" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:rgba(255,255,255,0.7);pointer-events:none;text-align:center;padding:16px;">
          <div style="font-weight:800;font-size:1rem;margin-bottom:4px;">LIVE CAMERA STANDBY</div>
          <div style="font-size:0.82rem;">เลือกกล้องด้านบนแล้วกด CONNECT CAMERA หรือ LINK MOBILE / SCREEN</div>
        </div>
        <span id="var-rec-badge" class="hidden" style="position:absolute;top:12px;left:12px;background:rgba(239,68,68,0.9);color:#fff;padding:4px 10px;border-radius:6px;font-size:0.75rem;font-weight:800;">
          ● REC 5M BUFFER
        </span>
      </div>
    </div>

    <!-- BOTTOM: TEAM A (LEFT) | START/STOP (CENTER) | TEAM B (RIGHT) -->
    <div style="display:grid;grid-template-columns:1fr 300px 1fr;gap:16px;align-items:stretch;">
      <!-- LEFT: TEAM A -->
      <div class="team-control-card team-a" style="margin-bottom:0;flex-direction:column;align-items:stretch;text-align:center;">
        <div>
          <h2 style="font-size:1.35rem;font-weight:800;">${teamA.name}</h2>
          <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:6px;">${teamA.bluetoothName}</div>
          <span class="robot-badge ready" id="badge-team-a">READY</span>
        </div>
        <div style="margin:12px 0;">
          <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">TEAM A TIME</div>
          <div class="timer-display" style="font-size:2.4rem;margin:2px 0;" id="timer-team-a">00:00.00</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="btn btn-danger" id="btn-stop-a">STOP TEAM A</button>
          <button class="btn btn-primary hidden" id="btn-confirm-a">CONFIRM FINISH</button>
        </div>
      </div>

      <!-- CENTER: START / STOP / RESET -->
      <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
        <div style="text-align:center;">
          <div style="font-size:0.75rem;font-weight:800;color:var(--text-muted);">MATCH STATUS</div>
          <div style="font-size:1.3rem;font-weight:800;color:var(--status-green);" id="match-status-text">${state.activeMatch.status}</div>
        </div>
        <button class="btn btn-success btn-lg" id="btn-start-match">START MATCH</button>
        <button class="btn btn-danger btn-lg" id="btn-stop-all">SOFTWARE STOP ALL</button>
        <button class="btn btn-outline" id="btn-reset-match">RESET MATCH</button>
        <div id="race-event-log" style="font-size:0.74rem;max-height:90px;overflow-y:auto;color:var(--text-muted);"></div>
      </div>

      <!-- RIGHT: TEAM B -->
      <div class="team-control-card team-b" style="margin-bottom:0;flex-direction:column;align-items:stretch;text-align:center;">
        <div>
          <h2 style="font-size:1.35rem;font-weight:800;">${teamB.name}</h2>
          <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:6px;">${teamB.bluetoothName}</div>
          <span class="robot-badge ready" id="badge-team-b">READY</span>
        </div>
        <div style="margin:12px 0;">
          <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">TEAM B TIME</div>
          <div class="timer-display" style="font-size:2.4rem;margin:2px 0;" id="timer-team-b">00:00.00</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="btn btn-danger" id="btn-stop-b">STOP TEAM B</button>
          <button class="btn btn-primary hidden" id="btn-confirm-b">CONFIRM FINISH</button>
        </div>
      </div>
    </div>

    <!-- BOTTOM: VAR REPLAY PANEL -->
    <div id="var-replay-panel" class="panel hidden" style="margin-top:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <strong style="color:var(--navy-900);">VAR REPLAY &amp; LINE DRAWING (Double-click video to set zoom point)</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button class="btn btn-success" id="btn-var-play">PLAY</button>
          <button class="btn btn-danger" id="btn-var-stop">STOP VIDEO</button>
          <button class="btn btn-outline var-speed-btn" data-speed="0.25">0.25x</button>
          <button class="btn btn-outline var-speed-btn" data-speed="0.5">0.5x</button>
          <button class="btn btn-primary var-speed-btn" data-speed="1">1.0x</button>
          <button class="btn btn-outline" id="btn-zoom-in">ZOOM +</button>
          <button class="btn btn-outline" id="btn-zoom-out">ZOOM -</button>
          <button class="btn btn-outline" id="btn-zoom-reset">1x</button>
          <button class="btn btn-outline" id="btn-var-clear" style="color:var(--status-red);">CLEAR LINES</button>
          <button class="btn btn-outline" id="btn-close-var">CLOSE VAR</button>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <span id="var-time-label" style="font-family:var(--font-mono);font-size:0.82rem;font-weight:700;min-width:95px;">00:00 / 00:00</span>
        <input type="range" id="var-scrubber" min="0" max="100" step="0.05" value="0" style="flex:1;cursor:pointer;" />
      </div>
      <div id="var-viewport" style="position:relative;background:#000;border-radius:10px;overflow:hidden;aspect-ratio:16/9;">
        <div id="var-zoom-wrapper" style="position:relative;width:100%;height:100%;transform-origin:center center;transition:transform 0.15s ease;">
          <video id="var-replay-video" playsinline style="width:100%;height:100%;object-fit:contain;"></video>
          <canvas id="var-draw-canvas" width="960" height="540" style="position:absolute;inset:0;width:100%;height:100%;cursor:crosshair;touch-action:none;"></canvas>
        </div>
      </div>
    </div>
  `;

  const logEvent = (msg) => {
    const log = document.getElementById('race-event-log');
    if (!log) return;
    const item = document.createElement('div');
    item.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
    log.prepend(item);
  };

  timerA = new RaceTimer((_, fmt) => {
    const el = document.getElementById('timer-team-a');
    if (el) el.textContent = fmt;
  });
  timerB = new RaceTimer((_, fmt) => {
    const el = document.getElementById('timer-team-b');
    if (el) el.textContent = fmt;
  });

  if (unsubBle) unsubBle();
  unsubBle = esp32Manager.onEvent((evt) => {
    const isA = teamA.deviceId && evt.deviceId === teamA.deviceId;
    const isB = teamB.deviceId && evt.deviceId === teamB.deviceId;
    const side = isA ? 'a' : isB ? 'b' : null;

    if (evt.type === 'ACK') {
      logEvent(`ACK (${evt.ackType}) from ${evt.teamId}`);
    } else if (evt.type === 'FINISH' && side) {
      const tmr = side === 'a' ? timerA : timerB;
      const elapsed = tmr.stop();
      const formattedTime = RaceTimer.format(elapsed);
      const targetTeam = side === 'a' ? teamA : teamB;
      if (targetTeam && targetTeam.id) {
        targetTeam.time = formattedTime;
        if (ctx && ctx.save) ctx.save();
      }
      const badge = document.getElementById(`badge-team-${side}`);
      badge.className = 'robot-badge finished';
      badge.textContent = 'FINISH REPORTED';
      document.getElementById(`btn-confirm-${side}`).classList.remove('hidden');
      logEvent(`FINISH REPORTED by ${evt.teamId} (${formattedTime})`);
      showToast(`${evt.teamId} finished in ${formattedTime}!`, 'info');
    } else if (evt.type === 'DISCONNECTED' && side) {
      const badge = document.getElementById(`badge-team-${side}`);
      badge.className = 'robot-badge stopped';
      badge.textContent = 'DISCONNECTED';
      logEvent(`DISCONNECTED: ${evt.teamId}`);
      showToast(`${evt.teamId} Bluetooth disconnected!`, 'error');
    }
  });

  document.getElementById('btn-start-match').onclick = async () => {
    const connectedIds = [teamA.deviceId, teamB.deviceId].filter((id) => id && esp32Manager.devices.has(id));
    if (connectedIds.length === 0) {
      showToast('No ESP32 connected via BLE. Connect devices in Bracket first.', 'warning');
      return;
    }
    try {
      const DELAY_MS = 2000;
      await esp32Manager.sendScheduledStart(connectedIds, state.activeMatch.matchNumber, DELAY_MS);
      document.getElementById('match-status-text').textContent = 'STARTING (2s)...';
      logEvent(`Scheduled START sent (syncing 2.0s)...`);
      setTimeout(() => {
        timerA.start();
        timerB.start();
        document.getElementById('match-status-text').textContent = 'RUNNING';
        document.getElementById('badge-team-a').className = 'robot-badge running';
        document.getElementById('badge-team-a').textContent = 'RUNNING';
        document.getElementById('badge-team-b').className = 'robot-badge running';
        document.getElementById('badge-team-b').textContent = 'RUNNING';
        logEvent(`GO! Timers & Robots started together`);
      }, DELAY_MS);
      firebaseSync.syncMatchState(state.activeMatch.matchNumber, { status: 'RUNNING', startedAt: Date.now() + DELAY_MS }).catch(() => {});
    } catch (err) {
      showToast(`START failed: ${err.message}`, 'error');
    }
  };

  ['a', 'b'].forEach((side) => {
    const team = side === 'a' ? teamA : teamB;
    const tmr = side === 'a' ? timerA : timerB;
    document.getElementById(`btn-stop-${side}`).onclick = async () => {
      tmr.stop();
      document.getElementById(`badge-team-${side}`).className = 'robot-badge stopped';
      document.getElementById(`badge-team-${side}`).textContent = 'STOPPED';
      if (team.deviceId && esp32Manager.devices.has(team.deviceId)) {
        await esp32Manager.sendCommand(team.deviceId, BLE_COMMANDS.STOP, { matchId: state.activeMatch.matchNumber }).catch(() => {});
      }
      logEvent(`STOP sent to ${team.name}`);
    };

    document.getElementById(`btn-confirm-${side}`).onclick = () => {
      const badge = document.getElementById(`badge-team-${side}`);
      badge.textContent = 'FINISH CONFIRMED';
      document.getElementById(`btn-confirm-${side}`).classList.add('hidden');
      logEvent(`FINISH CONFIRMED for ${team.name}`);
      showToast(`Confirmed finish for ${team.name}`, 'success');
    };
  });

  document.getElementById('btn-stop-all').onclick = () => {
    document.getElementById('btn-stop-a').click();
    document.getElementById('btn-stop-b').click();
    document.getElementById('match-status-text').textContent = 'STOPPED';
  };

  document.getElementById('btn-reset-match').onclick = () => {
    timerA.reset();
    timerB.reset();
    esp32Manager.clearFinishLock(state.activeMatch.matchNumber, teamA.name);
    esp32Manager.clearFinishLock(state.activeMatch.matchNumber, teamB.name);
    document.getElementById('match-status-text').textContent = 'READY';
    ['a', 'b'].forEach((side) => {
      const badge = document.getElementById(`badge-team-${side}`);
      badge.className = 'robot-badge ready';
      badge.textContent = 'READY';
      document.getElementById(`btn-confirm-${side}`).classList.add('hidden');
    });
    logEvent('Match Reset');
  };

  // Camera & VAR Handlers
  const camSelect = document.getElementById('camera-select');
  varCam.listCameras().then((cams) => {
    cams.forEach((c, idx) => {
      const opt = document.createElement('option');
      opt.value = c.deviceId;
      opt.textContent = c.label || `Camera ${idx + 1}`;
      camSelect.appendChild(opt);
    });
  }).catch(() => {});

  const liveVideo = document.getElementById('live-cam-video');
  const recBadge = document.getElementById('var-rec-badge');
  const camPlaceholder = document.getElementById('cam-placeholder');

  document.getElementById('btn-start-cam').onclick = async () => {
    try {
      await varCam.startCamera(liveVideo, camSelect.value || null);
      if (camPlaceholder) camPlaceholder.classList.add('hidden');
      recBadge.classList.remove('hidden');
      showToast('Camera connected! 5-minute VAR buffer active.', 'success');
    } catch (err) {
      showToast(`Camera error: ${err.message}`, 'error');
    }
  };

  document.getElementById('btn-link-mobile').onclick = async () => {
    try {
      await varCam.startScreenOrMobileLink(liveVideo);
      if (camPlaceholder) camPlaceholder.classList.add('hidden');
      recBadge.classList.remove('hidden');
      showToast('Mobile/Screen feed linked to VAR buffer!', 'success');
    } catch (err) {
      showToast(`Link cancelled: ${err.message}`, 'warning');
    }
  };

  const drawCtrl = attachDrawingCanvas(document.getElementById('var-draw-canvas'));
  document.getElementById('btn-var-clear').onclick = () => drawCtrl.clear();

  const replayPanel = document.getElementById('var-replay-panel');
  const replayVideo = document.getElementById('var-replay-video');
  const scrubber = document.getElementById('var-scrubber');
  const timeLabel = document.getElementById('var-time-label');
  const zoomWrapper = document.getElementById('var-zoom-wrapper');
  let varZoom = 1;

  const fmtSec = (s) => {
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const sec = String(Math.floor(s % 60)).padStart(2, '0');
    return `${m}:${sec}`;
  };

  document.getElementById('btn-open-var').onclick = () => {
    const secondsBack = Number(document.getElementById('var-range-select').value) || 300;
    const url = varCam.getReplayBlobUrl(secondsBack);
    if (!url) {
      showToast('No video buffered yet. Connect a camera first.', 'warning');
      return;
    }
    replayVideo.src = url;
    replayPanel.classList.remove('hidden');
    replayVideo.play();
  };

  replayVideo.onloadedmetadata = () => {
    scrubber.max = isFinite(replayVideo.duration) ? replayVideo.duration : 100;
  };
  replayVideo.ontimeupdate = () => {
    scrubber.value = replayVideo.currentTime;
    const dur = isFinite(replayVideo.duration) ? replayVideo.duration : 0;
    timeLabel.textContent = `${fmtSec(replayVideo.currentTime)} / ${fmtSec(dur)}`;
  };
  scrubber.oninput = () => {
    replayVideo.currentTime = Number(scrubber.value);
  };

  document.getElementById('btn-var-play').onclick = () => replayVideo.play();
  document.getElementById('btn-var-stop').onclick = () => {
    replayVideo.pause();
  };

  document.getElementById('btn-cam-fullscreen').onclick = () => {
    const box = document.getElementById('live-cam-box');
    if (box.requestFullscreen) box.requestFullscreen();
  };

  document.getElementById('var-viewport').ondblclick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    zoomWrapper.style.transformOrigin = `${xPct}% ${yPct}%`;
    varZoom = varZoom > 1 ? 1 : 2;
    zoomWrapper.style.transform = `scale(${varZoom})`;
  };

  document.getElementById('btn-zoom-in').onclick = () => {
    varZoom = Math.min(3, varZoom + 0.5);
    zoomWrapper.style.transform = `scale(${varZoom})`;
  };
  document.getElementById('btn-zoom-out').onclick = () => {
    varZoom = Math.max(1, varZoom - 0.5);
    zoomWrapper.style.transform = `scale(${varZoom})`;
  };
  document.getElementById('btn-zoom-reset').onclick = () => {
    varZoom = 1;
    zoomWrapper.style.transform = 'scale(1)';
  };

  document.getElementById('btn-close-var').onclick = () => {
    replayPanel.classList.add('hidden');
    replayVideo.pause();
  };

  container.querySelectorAll('.var-speed-btn').forEach((btn) => {
    btn.onclick = () => {
      const speed = Number(btn.dataset.speed);
      document.getElementById('var-replay-video').playbackRate = speed;
      showToast(`VAR Speed: ${speed}x`, 'info');
    };
  });
}
