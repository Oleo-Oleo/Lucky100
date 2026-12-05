// ============================================================
// LUCKY 100 - Supabase 연결 설정
// 주의: 이곳에는 공개 가능한 Anon Key(Publishable Key)만 입력합니다.
// service_role 키 등 비밀키는 절대 프론트엔드에 넣지 마세요.
// ============================================================

export const SUPABASE_CONFIG = {
  // Supabase 프로젝트 대시보드 > Project Settings > API에서 확인한 값을 입력하세요.
  url: 'https://sahmndxhneuqntaebrfg.supabase.co',
  anonKey: 'sb_publishable_6p94v3U9sLzxFsz9f7uxUA_cBL9bWYQ',
};

export const DEFAULT_SETTINGS = {
  siteTitle: 'LUCKY 100',
  siteSubtitle: '학급 행사 부스 행운의 로또 추첨',
  noticeEnabled: true,
  noticeText: '1번부터 100번까지 원하는 행운의 번호를 선택하고 등록해 주세요!',
  guideText: '학번과 이름을 입력한 뒤, 아직 선택되지 않은 번호 중 하나를 골라 등록 버튼을 눌러주세요.',
  formSectionTitle: '참가자 정보 입력',
  boardSectionTitle: '번호 선택 현황',
  resultSectionTitle: '실시간 추첨 결과',
  studentIdLabel: '학번',
  studentIdPlaceholder: '예: 20315',
  nameLabel: '이름',
  namePlaceholder: '예: 홍길동',
  submitButtonText: '행운 번호 등록하기',
  bgColor: '#f8fafc',
  cardBgColor: '#ffffff',
  textColor: '#0f172a',
  primaryColor: '#4f46e5',
  accentColor: '#f59e0b',
  minNumber: 1,
  maxNumber: 100,
  registrationOpen: true,
  allowDuplicateStudent: false,
  allowRepeatDraw: false,
  drawFromRegisteredOnly: true,
  showResultScreen: true,
  drawState: {
    status: 'idle',
    currentNumber: null,
    round: 0,
    updatedAt: null,
  },
};
