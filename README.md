# LUCKY 100

학급 행사 부스용 실시간 로또 추첨 웹사이트입니다. (Supabase + GitHub Pages)

## 주요 기능
- **참가자 페이지 (`index.html`)**: 학번/이름 입력, 1~100 번호 선택, 실시간 번호 현황 동기화, 개인정보 비공개 추첨 결과 공개 화면 및 로또 공 추첨 애니메이션
- **관리자 페이지 (`admin.html`)**: Supabase Auth 관리자 로그인, 참가자 조회/검색/수정/삭제, 서버 측 무작위 추첨 및 중단, 과거 추첨 기록, JSON 백업/복원, 사이트 문구/디자인/규칙 실시간 자동 저장

## 배포 및 연동 순서
1. Supabase 프로젝트 생성 후 `supabase/schema.sql`을 SQL Editor에서 실행합니다.
2. Supabase Authentication에서 관리자 이메일/비밀번호 계정을 생성하고, 일반 회원가입(Signups)을 비활성화합니다.
3. `js/config.js`에 Supabase `Project URL`과 `Anon (Public) Key`를 입력합니다. (`service_role` 키는 절대 입력하지 마세요.)
4. GitHub 저장소의 **Settings > Pages**에서 `main` 브랜치를 배포 소스로 지정합니다.
