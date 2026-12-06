import { DEFAULT_SETTINGS } from './config.js';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  saveLocalSupabaseConfig,
  mergeSettings,
  getBallColorClass,
} from './supabase-client.js';
import { LottoMachine } from './lotto-animation.js';

const state = {
  user: null,
  settings: mergeSettings({}),
  participants: [],
  draws: [],
  saveTimer: null,
  selectedParticipantIds: new Set(),
};

const THEME_PRESETS = {
  indigo: {
    bgColor: '#f8fafc',
    cardBgColor: '#ffffff',
    textColor: '#0f172a',
    primaryColor: '#4f46e5',
    accentColor: '#f59e0b',
  },
  emerald: {
    bgColor: '#ecfdf5',
    cardBgColor: '#ffffff',
    textColor: '#064e3b',
    primaryColor: '#059669',
    accentColor: '#f59e0b',
  },
  rose: {
    bgColor: '#fff1f2',
    cardBgColor: '#ffffff',
    textColor: '#4c0519',
    primaryColor: '#e11d48',
    accentColor: '#f59e0b',
  },
};

const els = {
  adminEmailDisplay: document.getElementById('adminEmailDisplay'),
  saveStatusBadge: document.getElementById('saveStatusBadge'),
  logoutBtn: document.getElementById('logoutBtn'),
  configPanel: document.getElementById('configPanel'),
  configForm: document.getElementById('configForm'),
  cfgUrlInput: document.getElementById('cfgUrlInput'),
  cfgKeyInput: document.getElementById('cfgKeyInput'),
  loginPanel: document.getElementById('loginPanel'),
  loginForm: document.getElementById('loginForm'),
  loginEmail: document.getElementById('loginEmail'),
  loginPassword: document.getElementById('loginPassword'),
  loginSubmitBtn: document.getElementById('loginSubmitBtn'),
  loginErrorMsg: document.getElementById('loginErrorMsg'),
  dashboardPanel: document.getElementById('dashboardPanel'),
  statParticipants: document.getElementById('statParticipants'),
  statAvailable: document.getElementById('statAvailable'),
  statDraws: document.getElementById('statDraws'),
  statRegStatus: document.getElementById('statRegStatus'),
  startDrawBtn: document.getElementById('startDrawBtn'),
  stopDrawBtn: document.getElementById('stopDrawBtn'),
  resetDrawsBtn: document.getElementById('resetDrawsBtn'),
  adminDrawStatusText: document.getElementById('adminDrawStatusText'),
  adminLottoCanvas: document.getElementById('adminLottoCanvas'),
  adminDrawnOverlay: document.getElementById('adminDrawnOverlay'),
  adminDrawnRoundBadge: document.getElementById('adminDrawnRoundBadge'),
  adminDrawnBallDisplay: document.getElementById('adminDrawnBallDisplay'),
  adminWinnerInfo: document.getElementById('adminWinnerInfo'),
  adminDrawHistoryList: document.getElementById('adminDrawHistoryList'),
  participantSearchInput: document.getElementById('participantSearchInput'),
  openAddParticipantBtn: document.getElementById('openAddParticipantBtn'),
  deleteSelectedParticipantsBtn: document.getElementById('deleteSelectedParticipantsBtn'),
  selectAllParticipantsCheckbox: document.getElementById('selectAllParticipantsCheckbox'),
  participantTableBody: document.getElementById('participantTableBody'),
  settingsForm: document.getElementById('settingsForm'),
  resetDefaultSettingsBtn: document.getElementById('resetDefaultSettingsBtn'),
  exportBackupBtn: document.getElementById('exportBackupBtn'),
  importBackupInput: document.getElementById('importBackupInput'),
  participantModal: document.getElementById('participantModal'),
  modalTitle: document.getElementById('modalTitle'),
  participantModalForm: document.getElementById('participantModalForm'),
  modalParticipantId: document.getElementById('modalParticipantId'),
  modalStudentId: document.getElementById('modalStudentId'),
  modalName: document.getElementById('modalName'),
  modalNumber: document.getElementById('modalNumber'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelModalBtn: document.getElementById('cancelModalBtn'),
  confirmModal: document.getElementById('confirmModal'),
  confirmTitle: document.getElementById('confirmTitle'),
  confirmMessage: document.getElementById('confirmMessage'),
  confirmCancelBtn: document.getElementById('confirmCancelBtn'),
  confirmOkBtn: document.getElementById('confirmOkBtn'),
  toastContainer: document.getElementById('toastContainer'),
};

const adminMachine = new LottoMachine({
  canvas: els.adminLottoCanvas,
  overlayEl: els.adminDrawnOverlay,
  ballEl: els.adminDrawnBallDisplay,
  roundEl: els.adminDrawnRoundBadge,
  statusEl: els.adminDrawStatusText,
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
  setTimeout(() => toast.remove(), 3500);
}

function setSaveStatus(status, label) {
  els.saveStatusBadge.classList.remove('hidden', 'bg-amber-50', 'text-amber-700', 'border-amber-200', 'bg-emerald-50', 'text-emerald-700', 'border-emerald-200', 'bg-rose-50', 'text-rose-700', 'border-rose-200');
  const dot = els.saveStatusBadge.querySelector('span:first-child');
  const text = els.saveStatusBadge.querySelector('span:last-child');

  if (status === 'saving') {
    els.saveStatusBadge.classList.add('bg-amber-50', 'text-amber-700', 'border-amber-200');
    dot.className = 'w-2 h-2 rounded-full bg-amber-500 animate-ping';
    text.textContent = label || '저장 중...';
  } else if (status === 'error') {
    els.saveStatusBadge.classList.add('bg-rose-50', 'text-rose-700', 'border-rose-200');
    dot.className = 'w-2 h-2 rounded-full bg-rose-500';
    text.textContent = label || '저장 오류';
  } else {
    els.saveStatusBadge.classList.add('bg-emerald-50', 'text-emerald-700', 'border-emerald-200');
    dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 8);
    text.textContent = label || `저장 완료 (${timeStr})`;
  }
}

function askConfirm(title, message) {
  return new Promise((resolve) => {
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmModal.classList.remove('hidden');

    const cleanup = (result) => {
      els.confirmModal.classList.add('hidden');
      els.confirmCancelBtn.removeEventListener('click', onCancel);
      els.confirmOkBtn.removeEventListener('click', onOk);
      resolve(result);
    };
    const onCancel = () => cleanup(false);
    const onOk = () => cleanup(true);

    els.confirmCancelBtn.addEventListener('click', onCancel);
    els.confirmOkBtn.addEventListener('click', onOk);
  });
}

function renderStats() {
  const totalRange = state.settings.maxNumber - state.settings.minNumber + 1;
  const takenCount = state.participants.filter(
    (p) => p.number >= state.settings.minNumber && p.number <= state.settings.maxNumber
  ).length;
  els.statParticipants.textContent = `${state.participants.length}명`;
  els.statAvailable.textContent = `${Math.max(0, totalRange - takenCount)}개`;
  els.statDraws.textContent = `${state.draws.length}회`;
  els.statRegStatus.textContent = state.settings.registrationOpen ? '모집 중' : '마감됨';
  els.statRegStatus.className = `text-lg font-extrabold mt-1.5 ${
    state.settings.registrationOpen ? 'text-emerald-600' : 'text-rose-600'
  }`;
}

function getFilteredParticipants() {
  const q = (els.participantSearchInput.value || '').trim().toLowerCase();
  return state.participants.filter((p) => {
    if (!q) return true;
    return (
      String(p.number).includes(q) ||
      (p.student_id || '').toLowerCase().includes(q) ||
      (p.name || '').toLowerCase().includes(q)
    );
  });
}

function updateSelectionUI(filteredList = getFilteredParticipants()) {
  const count = state.selectedParticipantIds.size;
  els.deleteSelectedParticipantsBtn.textContent = `선택 항목 삭제 (${count})`;
  els.deleteSelectedParticipantsBtn.disabled = count === 0;

  if (filteredList.length === 0) {
    els.selectAllParticipantsCheckbox.checked = false;
    els.selectAllParticipantsCheckbox.indeterminate = false;
    return;
  }
  const selectedInView = filteredList.filter((p) => state.selectedParticipantIds.has(p.id)).length;
  els.selectAllParticipantsCheckbox.checked = selectedInView === filteredList.length;
  els.selectAllParticipantsCheckbox.indeterminate = selectedInView > 0 && selectedInView < filteredList.length;
}

function renderParticipantsTable() {
  const filtered = getFilteredParticipants();

  els.participantTableBody.innerHTML = '';
  if (filtered.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td colspan="6" class="py-8 text-center text-slate-400 text-sm">표시할 참가자가 없습니다.</td>`;
    els.participantTableBody.appendChild(tr);
    updateSelectionUI(filtered);
    return;
  }

  filtered.forEach((p) => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-50 transition';

    const checkTd = document.createElement('td');
    checkTd.className = 'py-3 px-3';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'w-4 h-4 rounded cursor-pointer';
    cb.checked = state.selectedParticipantIds.has(p.id);
    cb.addEventListener('change', () => {
      if (cb.checked) {
        state.selectedParticipantIds.add(p.id);
      } else {
        state.selectedParticipantIds.delete(p.id);
      }
      updateSelectionUI();
    });
    checkTd.appendChild(cb);

    const numTd = document.createElement('td');
    numTd.className = 'py-3 px-3';
    const ball = document.createElement('span');
    ball.className = `lotto-ball w-8 h-8 text-xs ${getBallColorClass(p.number)}`;
    ball.textContent = String(p.number);
    numTd.appendChild(ball);

    const idTd = document.createElement('td');
    idTd.className = 'py-3 px-3 font-mono font-semibold text-slate-700';
    idTd.textContent = p.student_id;

    const nameTd = document.createElement('td');
    nameTd.className = 'py-3 px-3 font-bold text-slate-900';
    nameTd.textContent = p.name;

    const dateTd = document.createElement('td');
    dateTd.className = 'py-3 px-3 text-xs text-slate-500';
    dateTd.textContent = new Date(p.created_at).toLocaleString('ko-KR');

    const actionTd = document.createElement('td');
    actionTd.className = 'py-3 px-3 text-right space-x-1.5 whitespace-nowrap';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700';
    editBtn.textContent = '수정';
    editBtn.addEventListener('click', () => openParticipantModal(p));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700';
    delBtn.textContent = '삭제';
    delBtn.addEventListener('click', () => deleteParticipant(p));

    actionTd.appendChild(editBtn);
    actionTd.appendChild(delBtn);

    tr.appendChild(checkTd);
    tr.appendChild(numTd);
    tr.appendChild(idTd);
    tr.appendChild(nameTd);
    tr.appendChild(dateTd);
    tr.appendChild(actionTd);
    els.participantTableBody.appendChild(tr);
  });
  updateSelectionUI(filtered);
}

function renderDrawHistory() {
  els.adminDrawHistoryList.innerHTML = '';
  if (state.draws.length === 0) {
    els.adminDrawHistoryList.innerHTML = '<p class="text-xs text-slate-400">추첨 기록이 없습니다.</p>';
    return;
  }

  const byNumber = new Map();
  state.participants.forEach((p) => {
    if (!byNumber.has(p.number)) byNumber.set(p.number, []);
    byNumber.get(p.number).push(p);
  });
  const sorted = [...state.draws].sort((a, b) => b.round - a.round);

  sorted.forEach((d) => {
    const winners = byNumber.get(d.drawn_number) || [];
    const winnerText = winners.length > 0
      ? `당첨자(${winners.length}명): ${winners.map((w) => `${w.name}(${w.student_id})`).join(', ')}`
      : '당첨자 없음 (미선택 번호)';
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/70';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-2.5 min-w-0';

    const ball = document.createElement('span');
    ball.className = `lotto-ball w-8 h-8 text-xs shrink-0 ${getBallColorClass(d.drawn_number)}`;
    ball.textContent = String(d.drawn_number);

    const info = document.createElement('div');
    info.className = 'min-w-0';
    const title = document.createElement('p');
    title.className = 'text-xs font-extrabold text-slate-800 truncate';
    title.textContent = `제 ${d.round}회 · ${winnerText}`;
    const time = document.createElement('p');
    time.className = 'text-[11px] text-slate-400';
    time.textContent = new Date(d.created_at).toLocaleString('ko-KR');

    info.appendChild(title);
    info.appendChild(time);
    left.appendChild(ball);
    left.appendChild(info);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'text-xs font-bold text-rose-600 hover:bg-rose-100 px-2 py-1 rounded-lg shrink-0';
    delBtn.textContent = '삭제';
    delBtn.addEventListener('click', () => deleteSingleDraw(d));

    row.appendChild(left);
    row.appendChild(delBtn);
    els.adminDrawHistoryList.appendChild(row);
  });
}

function populateSettingsForm() {
  const inputs = els.settingsForm.querySelectorAll('[data-setting]');
  inputs.forEach((el) => {
    const key = el.dataset.setting;
    const val = state.settings[key];
    if (el.type === 'checkbox') {
      el.checked = Boolean(val);
    } else {
      el.value = val ?? '';
    }
  });
}

async function saveSettingsToSupabase() {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  setSaveStatus('saving', '저장 중...');
  const { error } = await supabase
    .from('app_settings')
    .upsert({ id: 1, settings: state.settings, updated_at: new Date().toISOString() });

  if (error) {
    setSaveStatus('error', '저장 실패');
    showToast(`설정 저장 오류: ${error.message}`, 'error');
  } else {
    setSaveStatus('saved');
  }
}

function scheduleAutoSaveSettings() {
  setSaveStatus('saving', '저장 중...');
  if (state.saveTimer) clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    saveSettingsToSupabase();
  }, 450);
}

function openParticipantModal(participant = null) {
  if (participant) {
    els.modalTitle.textContent = '참가자 정보 수정';
    els.modalParticipantId.value = participant.id;
    els.modalStudentId.value = participant.student_id;
    els.modalName.value = participant.name;
    els.modalNumber.value = participant.number;
  } else {
    els.modalTitle.textContent = '참가자 수동 추가';
    els.modalParticipantId.value = '';
    els.modalStudentId.value = '';
    els.modalName.value = '';
    els.modalNumber.value = '';
  }
  els.participantModal.classList.remove('hidden');
}

function closeParticipantModal() {
  els.participantModal.classList.add('hidden');
}

async function deleteParticipant(p) {
  const ok = await askConfirm('참가자 삭제', `${p.name}(${p.student_id}, ${p.number}번) 참가자를 삭제할까요?`);
  if (!ok) return;

  const supabase = getSupabaseClient();
  const { error } = await supabase.from('participants').delete().eq('id', p.id);
  if (error) {
    showToast(`삭제 실패: ${error.message}`, 'error');
  } else {
    showToast('참가자가 삭제되었습니다.', 'success');
    await loadAdminData();
  }
}

async function deleteSingleDraw(d) {
  const ok = await askConfirm('추첨 기록 삭제', `제 ${d.round}회(${d.drawn_number}번) 기록을 삭제할까요?`);
  if (!ok) return;

  const supabase = getSupabaseClient();
  const { error } = await supabase.from('draws').delete().eq('id', d.id);
  if (error) {
    showToast(`삭제 실패: ${error.message}`, 'error');
  } else {
    showToast('추첨 기록이 삭제되었습니다.', 'success');
    await loadAdminData();
  }
}

async function loadAdminData() {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const [settingsRes, participantsRes, drawsRes] = await Promise.all([
    supabase.from('app_settings').select('settings').eq('id', 1).maybeSingle(),
    supabase.from('participants').select('*').order('number', { ascending: true }),
    supabase.from('draws').select('*').order('round', { ascending: true }),
  ]);

  if (!settingsRes.error && settingsRes.data?.settings) {
    state.settings = mergeSettings(settingsRes.data.settings);
    populateSettingsForm();
  }
  if (!participantsRes.error && Array.isArray(participantsRes.data)) {
    state.participants = participantsRes.data;
    const validIds = new Set(state.participants.map((p) => p.id));
    state.selectedParticipantIds = new Set([...state.selectedParticipantIds].filter((id) => validIds.has(id)));
  } else if (participantsRes.error) {
    showToast(`참가자 조회 권한 오류: ${participantsRes.error.message}`, 'error');
  }
  if (!drawsRes.error && Array.isArray(drawsRes.data)) {
    state.draws = drawsRes.data;
  }

  renderStats();
  renderParticipantsTable();
  renderDrawHistory();
}

function subscribeAdminRealtime() {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  supabase
    .channel('lucky100-admin-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'participants' }, () => loadAdminData())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'draws' }, () => loadAdminData())
    .subscribe();
}

// 탭 전환
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.className =
        b === btn
          ? 'tab-btn px-4 py-2 rounded-xl text-sm font-bold bg-indigo-600 text-white transition'
          : 'tab-btn px-4 py-2 rounded-xl text-sm font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition';
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `tab-${target}`);
    });
    if (target === 'draw') {
      adminMachine.drawIdleFrame();
    }
  });
});

// 설정 폼 자동 저장 이벤트
els.settingsForm.addEventListener('input', (e) => {
  const el = e.target;
  const key = el.dataset?.setting;
  if (!key) return;

  if (el.type === 'checkbox') {
    state.settings[key] = el.checked;
  } else if (el.type === 'number') {
    state.settings[key] = parseInt(el.value, 10) || 1;
  } else {
    state.settings[key] = el.value;
  }
  renderStats();
  scheduleAutoSaveSettings();
});

// 테마 프리셋 버튼
document.querySelectorAll('.theme-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = THEME_PRESETS[btn.dataset.preset];
    if (!preset) return;
    Object.assign(state.settings, preset);
    populateSettingsForm();
    scheduleAutoSaveSettings();
    showToast('테마 색상이 적용되었습니다.', 'success');
  });
});

els.resetDefaultSettingsBtn.addEventListener('click', async () => {
  const ok = await askConfirm('설정 초기화', '모든 문구와 디자인 설정을 기본값으로 되돌릴까요?');
  if (!ok) return;
  const currentDrawState = state.settings.drawState;
  state.settings = mergeSettings({ ...DEFAULT_SETTINGS, drawState: currentDrawState });
  populateSettingsForm();
  await saveSettingsToSupabase();
  showToast('기본 설정으로 복원되었습니다.', 'success');
});

// 추첨 시작
els.startDrawBtn.addEventListener('click', async () => {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  els.startDrawBtn.disabled = true;
  els.adminWinnerInfo.textContent = '';

  const { data, error } = await supabase.rpc('perform_draw');
  if (error || !data?.success) {
    showToast(error?.message || data?.message || '추첨에 실패했습니다.', 'error');
    els.startDrawBtn.disabled = false;
    return;
  }

  const { drawnNumber, round } = data;
  const winners = state.participants.filter((p) => p.number === drawnNumber);

  adminMachine.playDraw({
    drawnNumber,
    round,
    durationMs: 2600,
    onReveal: () => {
      els.adminWinnerInfo.textContent = winners.length > 0
        ? `당첨자(${winners.length}명): ${winners.map((w) => `${w.name}(${w.student_id})`).join(', ')}`
        : '해당 번호를 선택한 참가자가 없습니다.';
      els.startDrawBtn.disabled = false;
      loadAdminData();
    },
  });
});

// 추첨 중단/대기
els.stopDrawBtn.addEventListener('click', async () => {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  adminMachine.resetToIdle();
  els.startDrawBtn.disabled = false;
  await supabase.rpc('stop_draw');
  showToast('추첨 화면을 대기 상태로 전환했습니다.', 'info');
});

// 추첨 기록 전체 초기화
els.resetDrawsBtn.addEventListener('click', async () => {
  const ok = await askConfirm('추첨 기록 전체 초기화', '모든 과거 추첨 기록을 삭제하고 1회차부터 다시 시작할까요?');
  if (!ok) return;

  const supabase = getSupabaseClient();
  const { error } = await supabase.from('draws').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (error) {
    showToast(`초기화 실패: ${error.message}`, 'error');
    return;
  }
  await supabase.rpc('stop_draw');
  adminMachine.resetToIdle();
  showToast('추첨 기록이 초기화되었습니다.', 'success');
  await loadAdminData();
});

// 참가자 검색 및 모달
els.participantSearchInput.addEventListener('input', renderParticipantsTable);
els.openAddParticipantBtn.addEventListener('click', () => openParticipantModal(null));
els.selectAllParticipantsCheckbox.addEventListener('change', (e) => {
  const filtered = getFilteredParticipants();
  if (e.target.checked) {
    filtered.forEach((p) => state.selectedParticipantIds.add(p.id));
  } else {
    filtered.forEach((p) => state.selectedParticipantIds.delete(p.id));
  }
  renderParticipantsTable();
});

els.deleteSelectedParticipantsBtn.addEventListener('click', async () => {
  const ids = [...state.selectedParticipantIds];
  if (ids.length === 0) {
    showToast('삭제할 참가자를 먼저 선택해 주세요.', 'info');
    return;
  }
  const ok = await askConfirm(
    '선택 항목 삭제',
    `선택한 참가자 ${ids.length}명을 삭제할까요? 이 작업은 되돌릴 수 없습니다.`
  );
  if (!ok) return;

  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('participants')
    .delete()
    .in('id', ids);

  if (error) {
    showToast(`삭제 실패: ${error.message}`, 'error');
    return;
  }
  state.selectedParticipantIds.clear();
  showToast(`${ids.length}명의 참가자가 삭제되었습니다.`, 'success');
  await loadAdminData();
});
els.closeModalBtn.addEventListener('click', closeParticipantModal);
els.cancelModalBtn.addEventListener('click', closeParticipantModal);

els.participantModalForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const supabase = getSupabaseClient();
  const id = els.modalParticipantId.value;
  const student_id = els.modalStudentId.value.trim();
  const name = els.modalName.value.trim();
  const number = parseInt(els.modalNumber.value, 10);

  let res;
  if (id) {
    res = await supabase.from('participants').update({ student_id, name, number }).eq('id', id);
  } else {
    res = await supabase.from('participants').insert({ student_id, name, number });
  }

  if (res.error) {
    showToast(`저장 실패: ${res.error.message}`, 'error');
    return;
  }
  closeParticipantModal();
  showToast(id ? '참가자 정보가 수정되었습니다.' : '참가자가 추가되었습니다.', 'success');
  await loadAdminData();
});

// 백업 내보내기
els.exportBackupBtn.addEventListener('click', () => {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: '1.0',
    settings: state.settings,
    participants: state.participants,
    draws: state.draws,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lucky100-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('백업 파일이 다운로드되었습니다.', 'success');
});

// 백업 복원
els.importBackupInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const ok = await askConfirm(
      '백업 데이터 복원',
      `참가자 ${parsed.participants?.length || 0}명, 추첨 기록 ${parsed.draws?.length || 0}건으로 현재 데이터를 복원할까요?`
    );
    if (!ok) {
      e.target.value = '';
      return;
    }

    const supabase = getSupabaseClient();
    if (parsed.settings) {
      state.settings = mergeSettings(parsed.settings);
      await saveSettingsToSupabase();
    }

    await supabase.from('participants').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (Array.isArray(parsed.participants) && parsed.participants.length > 0) {
      const rows = parsed.participants.map((p) => ({
        student_id: p.student_id,
        name: p.name,
        number: p.number,
      }));
      const { error } = await supabase.from('participants').insert(rows);
      if (error) throw error;
    }

    await supabase.from('draws').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (Array.isArray(parsed.draws) && parsed.draws.length > 0) {
      const dRows = parsed.draws.map((d) => ({
        round: d.round,
        drawn_number: d.drawn_number,
        status: d.status || 'completed',
      }));
      const { error } = await supabase.from('draws').insert(dRows);
      if (error) throw error;
    }

    showToast('백업 데이터가 성공적으로 복원되었습니다.', 'success');
    await loadAdminData();
  } catch (err) {
    showToast(`복원 실패: ${err.message}`, 'error');
  } finally {
    e.target.value = '';
  }
});

// Supabase 연결 설정 폼
els.configForm.addEventListener('submit', (e) => {
  e.preventDefault();
  saveLocalSupabaseConfig(els.cfgUrlInput.value, els.cfgKeyInput.value);
  location.reload();
});

// 로그인 / 로그아웃
els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const supabase = getSupabaseClient();
  if (!supabase) return;

  els.loginErrorMsg.classList.add('hidden');
  els.loginSubmitBtn.disabled = true;
  els.loginSubmitBtn.textContent = '로그인 중...';

  const { data, error } = await supabase.auth.signInWithPassword({
    email: els.loginEmail.value.trim(),
    password: els.loginPassword.value,
  });

  els.loginSubmitBtn.disabled = false;
  els.loginSubmitBtn.textContent = '로그인';

  if (error) {
    els.loginErrorMsg.textContent = '이메일 또는 비밀번호가 올바르지 않습니다.';
    els.loginErrorMsg.classList.remove('hidden');
    return;
  }

  state.user = data.user;
  await showDashboard();
});

els.logoutBtn.addEventListener('click', async () => {
  const supabase = getSupabaseClient();
  if (supabase) await supabase.auth.signOut();
  location.reload();
});

async function showDashboard() {
  els.loginPanel.classList.add('hidden');
  els.dashboardPanel.classList.remove('hidden');
  els.logoutBtn.classList.remove('hidden');
  els.saveStatusBadge.classList.remove('hidden');
  els.adminEmailDisplay.textContent = state.user?.email || '관리자';
  setSaveStatus('saved', '동기화됨');
  await loadAdminData();
  subscribeAdminRealtime();
  adminMachine.drawIdleFrame();
}

async function init() {
  if (!isSupabaseConfigured()) {
    els.configPanel.classList.remove('hidden');
    return;
  }

  const supabase = getSupabaseClient();
  const { data } = await supabase.auth.getSession();
  if (data?.session?.user) {
    state.user = data.session.user;
    await showDashboard();
  } else {
    els.loginPanel.classList.remove('hidden');
  }
}

init();
