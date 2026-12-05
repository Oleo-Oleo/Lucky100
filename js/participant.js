import {
  getSupabaseClient,
  isSupabaseConfigured,
  mergeSettings,
  applyThemeSettings,
  getBallColorClass,
} from './supabase-client.js';
import { LottoMachine } from './lotto-animation.js';

const state = {
  settings: mergeSettings({}),
  takenNumbers: new Set(),
  draws: [],
  selectedNumber: null,
  lastPlayedDrawKey: null,
};

const els = {
  siteTitle: document.getElementById('siteTitle'),
  siteSubtitle: document.getElementById('siteSubtitle'),
  setupAlert: document.getElementById('setupAlert'),
  noticeBanner: document.getElementById('noticeBanner'),
  noticeText: document.getElementById('noticeText'),
  resultSection: document.getElementById('resultSection'),
  resultSectionTitle: document.getElementById('resultSectionTitle'),
  drawStatusText: document.getElementById('drawStatusText'),
  lottoCanvas: document.getElementById('lottoCanvas'),
  drawnOverlay: document.getElementById('drawnOverlay'),
  drawnRoundBadge: document.getElementById('drawnRoundBadge'),
  drawnBallDisplay: document.getElementById('drawnBallDisplay'),
  drawnHistoryList: document.getElementById('drawnHistoryList'),
  drawCountBadge: document.getElementById('drawCountBadge'),
  formSectionTitle: document.getElementById('formSectionTitle'),
  guideText: document.getElementById('guideText'),
  studentIdLabel: document.getElementById('studentIdLabel'),
  studentIdInput: document.getElementById('studentIdInput'),
  nameLabel: document.getElementById('nameLabel'),
  nameInput: document.getElementById('nameInput'),
  submitBtn: document.getElementById('submitBtn'),
  registerForm: document.getElementById('registerForm'),
  selectedNumberPreview: document.getElementById('selectedNumberPreview'),
  selectedBallPreview: document.getElementById('selectedBallPreview'),
  successCard: document.getElementById('successCard'),
  successDetail: document.getElementById('successDetail'),
  boardSectionTitle: document.getElementById('boardSectionTitle'),
  boardStatsText: document.getElementById('boardStatsText'),
  numberGrid: document.getElementById('numberGrid'),
  toastContainer: document.getElementById('toastContainer'),
};

const machine = new LottoMachine({
  canvas: els.lottoCanvas,
  overlayEl: els.drawnOverlay,
  ballEl: els.drawnBallDisplay,
  roundEl: els.drawnRoundBadge,
  statusEl: els.drawStatusText,
});

function showToast(message, type = 'info') {
  const colors = {
    info: 'bg-slate-900 text-white',
    success: 'bg-emerald-600 text-white',
    error: 'bg-rose-600 text-white',
  };
  const toast = document.createElement('div');
  toast.className = `toast-enter pointer-events-auto rounded-xl px-4 py-3 text-sm font-semibold shadow-lg ${colors[type] || colors.info}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3500);
}

function renderSettings() {
  const s = state.settings;
  applyThemeSettings(s);
  document.title = s.siteTitle || 'LUCKY 100';
  els.siteTitle.textContent = s.siteTitle;
  els.siteSubtitle.textContent = s.siteSubtitle;

  if (s.noticeEnabled && s.noticeText) {
    els.noticeBanner.classList.remove('hidden');
    els.noticeText.textContent = s.noticeText;
  } else {
    els.noticeBanner.classList.add('hidden');
  }

  els.resultSection.classList.toggle('hidden', !s.showResultScreen);
  els.resultSectionTitle.textContent = s.resultSectionTitle;
  els.formSectionTitle.textContent = s.formSectionTitle;
  els.guideText.textContent = s.guideText;
  els.studentIdLabel.textContent = s.studentIdLabel;
  els.studentIdInput.placeholder = s.studentIdPlaceholder;
  els.nameLabel.textContent = s.nameLabel;
  els.nameInput.placeholder = s.namePlaceholder;
  els.boardSectionTitle.textContent = s.boardSectionTitle;

  if (!s.registrationOpen) {
    els.submitBtn.disabled = true;
    els.submitBtn.textContent = '참가 등록이 마감되었습니다';
  } else {
    els.submitBtn.disabled = false;
    els.submitBtn.textContent = s.submitButtonText;
  }
}

function renderSelectedPreview() {
  if (state.selectedNumber == null) {
    els.selectedNumberPreview.textContent = '오른쪽 번호판에서 선택';
    els.selectedBallPreview.classList.add('hidden');
  } else {
    els.selectedNumberPreview.textContent = `${state.selectedNumber}번 선택됨`;
    els.selectedBallPreview.textContent = String(state.selectedNumber);
    els.selectedBallPreview.className = `lotto-ball w-11 h-11 text-base ${getBallColorClass(state.selectedNumber)}`;
    els.selectedBallPreview.classList.remove('hidden');
  }
}

function renderNumberGrid() {
  const { minNumber, maxNumber } = state.settings;
  const drawnSet = new Set(state.draws.map((d) => d.drawn_number));
  const totalCount = maxNumber - minNumber + 1;
  let takenInRange = 0;

  els.numberGrid.innerHTML = '';
  const frag = document.createDocumentFragment();

  for (let num = minNumber; num <= maxNumber; num++) {
    const isTaken = state.takenNumbers.has(num);
    const isDrawn = drawnSet.has(num);
    if (isTaken) takenInRange++;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = String(num);
    btn.className = 'number-cell';

    const allowDupNum = state.settings.allowDuplicateNumber !== false;
    if (isDrawn) {
      btn.classList.add('drawn-hit');
      btn.disabled = true;
      btn.title = `${num}번 (당첨 번호)`;
    } else if (isTaken && !allowDupNum) {
      btn.classList.add('taken');
      btn.disabled = true;
      btn.title = `${num}번 (이미 선택됨)`;
    } else {
      if (isTaken && allowDupNum) {
        btn.classList.add('ring-2', 'ring-indigo-200', 'bg-indigo-50/70');
        btn.title = `${num}번 (다른 참가자가 선택함 · 중복 선택 가능)`;
      }
      if (state.selectedNumber === num) {
        btn.classList.add('selected');
      }
      btn.addEventListener('click', () => {
        if (!state.settings.registrationOpen) {
          showToast('현재 참가 등록이 마감되었습니다.', 'error');
          return;
        }
        state.selectedNumber = state.selectedNumber === num ? null : num;
        renderSelectedPreview();
        renderNumberGrid();
      });
    }

    frag.appendChild(btn);
  }

  els.numberGrid.appendChild(frag);
  const availableCount = Math.max(0, totalCount - takenInRange);
  els.boardStatsText.textContent = `선택 가능 ${availableCount}개 / 전체 ${totalCount}개`;

  if (state.selectedNumber != null && state.settings.allowDuplicateNumber === false && state.takenNumbers.has(state.selectedNumber)) {
    state.selectedNumber = null;
    renderSelectedPreview();
  }
}

function renderDrawHistory() {
  const completed = state.draws.filter((d) => d.status === 'completed');
  els.drawCountBadge.textContent = `${completed.length}개 추첨됨`;
  els.drawnHistoryList.innerHTML = '';

  if (completed.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'text-xs text-slate-400';
    empty.textContent = '아직 추첨된 번호가 없습니다.';
    els.drawnHistoryList.appendChild(empty);
    return;
  }

  completed.forEach((d) => {
    const item = document.createElement('div');
    item.className = 'inline-flex items-center gap-1.5 bg-slate-100 rounded-full pl-1 pr-2.5 py-1';

    const ball = document.createElement('span');
    ball.className = `lotto-ball w-7 h-7 text-xs ${getBallColorClass(d.drawn_number)}`;
    ball.textContent = String(d.drawn_number);

    const roundLabel = document.createElement('span');
    roundLabel.className = 'text-xs font-bold text-slate-600';
    roundLabel.textContent = `${d.round}회`;

    item.appendChild(ball);
    item.appendChild(roundLabel);
    els.drawnHistoryList.appendChild(item);
  });
}

function handleDrawStateSync() {
  const ds = state.settings.drawState;
  if (!ds || ds.status === 'idle' || ds.currentNumber == null) {
    if (state.lastPlayedDrawKey !== 'idle') {
      state.lastPlayedDrawKey = 'idle';
      machine.resetToIdle();
    }
    return;
  }

  const drawKey = `${ds.drawId || ds.round}_${ds.currentNumber}_${ds.updatedAt || ''}`;
  if (state.lastPlayedDrawKey === drawKey) return;
  state.lastPlayedDrawKey = drawKey;

  if (ds.status === 'drawing') {
    machine.playDraw({
      drawnNumber: ds.currentNumber,
      round: ds.round || 1,
      durationMs: 2600,
    });
  } else {
    machine.revealBall(ds.currentNumber, ds.round || 1);
  }
}

async function fetchAllPublicData() {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const [settingsRes, numbersRes, drawsRes] = await Promise.all([
    supabase.from('app_settings').select('settings').eq('id', 1).maybeSingle(),
    supabase.rpc('get_taken_numbers'),
    supabase.from('draws').select('id, round, drawn_number, status, created_at').order('round', { ascending: true }),
  ]);

  if (!settingsRes.error && settingsRes.data?.settings) {
    const prevMin = state.settings.minNumber;
    const prevMax = state.settings.maxNumber;
    state.settings = mergeSettings(settingsRes.data.settings);
    if (prevMin !== state.settings.minNumber || prevMax !== state.settings.maxNumber) {
      machine.initBalls(state.settings.minNumber, state.settings.maxNumber);
    }
    renderSettings();
    handleDrawStateSync();
  }

  if (!numbersRes.error && Array.isArray(numbersRes.data)) {
    state.takenNumbers = new Set(numbersRes.data);
  }

  if (!drawsRes.error && Array.isArray(drawsRes.data)) {
    state.draws = drawsRes.data;
    renderDrawHistory();
  }

  renderNumberGrid();
}

function subscribeRealtime() {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  supabase
    .channel('lucky100-public-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'app_settings', filter: 'id=eq.1' },
      (payload) => {
        if (payload.new?.settings) {
          state.settings = mergeSettings(payload.new.settings);
          renderSettings();
          handleDrawStateSync();
          renderNumberGrid();
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'draws' },
      () => {
        fetchAllPublicData();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'participants' },
      () => {
        fetchAllPublicData();
      }
    )
    .subscribe();

  // 네트워크 환경에 대비해 5초 주기 보조 동기화
  setInterval(fetchAllPublicData, 5000);
}

els.registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!isSupabaseConfigured()) {
    showToast('데이터베이스 연결 설정이 필요합니다.', 'error');
    return;
  }

  const studentId = els.studentIdInput.value.trim();
  const name = els.nameInput.value.trim();
  if (!studentId || !name) {
    showToast('학번과 이름을 모두 입력해 주세요.', 'error');
    return;
  }
  if (state.selectedNumber == null) {
    showToast('번호판에서 원하는 번호를 먼저 선택해 주세요.', 'error');
    return;
  }

  const supabase = getSupabaseClient();
  els.submitBtn.disabled = true;
  els.submitBtn.textContent = '등록 중...';

  try {
    const { data, error } = await supabase.rpc('register_participant', {
      p_student_id: studentId,
      p_name: name,
      p_number: state.selectedNumber,
    });

    if (error) {
      showToast(error.message || '등록 중 오류가 발생했습니다.', 'error');
    } else if (data && data.success) {
      const registeredNum = data.number;
      els.successCard.classList.remove('hidden');
      els.successDetail.textContent = `${name}(${studentId})님의 행운 번호 [${registeredNum}번]이 안전하게 저장되었습니다.`;
      showToast(data.message || '등록이 완료되었습니다!', 'success');
      els.registerForm.reset();
      state.selectedNumber = null;
      renderSelectedPreview();
      await fetchAllPublicData();
    } else {
      showToast(data?.message || '등록할 수 없습니다.', 'error');
      await fetchAllPublicData();
    }
  } catch {
    showToast('네트워크 오류가 발생했습니다. 다시 시도해 주세요.', 'error');
  } finally {
    renderSettings();
  }
});

window.addEventListener('resize', () => {
  machine.drawIdleFrame();
});

async function init() {
  renderSettings();
  renderSelectedPreview();

  if (!isSupabaseConfigured()) {
    els.setupAlert.classList.remove('hidden');
    renderNumberGrid();
    return;
  }

  await fetchAllPublicData();
  subscribeRealtime();
}

init();
