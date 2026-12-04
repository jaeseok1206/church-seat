# 공연 좌석배정

**앱 주소: https://jaeseok1206.github.io/church-seat/** (폰에서는 브라우저 메뉴 → "홈 화면에 추가")

서천 교회 연합 뮤지컬 공연의 좌석을 교회별로 배정하는 웹앱(PWA). 주소를 아는 사람은 누구나 같은 예매 현황을 실시간으로 보고 입력할 수 있다.

## 화면
- **조회 탭**: 좌석배치도(빈 좌석 / 예매됨 / 휠체어석 색 구분). 예매석을 누르면 예매한 교회·상세 메모·예매 시각과 그 교회의 전체 좌석이 나온다. 아래 교회별 목록을 누르면 그 교회 좌석만 강조된다.
- **입력 탭**: 좌석을 눌러 여러 개 선택(개수 제한 없음).
  - 빈 좌석을 고르면 → 교단·교회 선택(목록에 없으면 "직접입력"), 상세(선택) 입력 후 **예매**
  - 예매된 좌석을 고르면 → 같은 버튼이 **예매취소**로 바뀜
  - 두 종류를 섞어 고르면 마지막에 고른 종류로 선택이 새로 시작된다.
- 배치도는 드래그로 이동, 두 손가락(트랙패드 핀치·마우스 휠)으로 확대·축소, 빈 곳 더블탭으로 확대, 우측 상단 ＋ － ⤢(전체보기).

## 실시간 공유 (Firebase Realtime Database, 무료 요금제)
GitHub Pages는 파일만 제공하므로 예매 데이터는 Firebase에 저장한다. `firebase-config.js`가 비어 있으면 **데모 모드**(이 브라우저에만 저장)로 동작한다.

1. https://console.firebase.google.com → **프로젝트 만들기** (Google 애널리틱스는 꺼도 됨)
2. 왼쪽 메뉴 **빌드 → Realtime Database → 데이터베이스 만들기** → 위치 **싱가포르(asia-southeast1)** → **잠금 모드**로 시작
3. **규칙** 탭에 `database.rules.json` 내용을 붙여넣고 **게시**
4. 프로젝트 개요 옆 ⚙ **프로젝트 설정 → 내 앱 → 웹(</>)** 앱 등록 → 나오는 `firebaseConfig` 값을 `firebase-config.js`에 붙여넣기
   (웹 설정값은 공개돼도 되는 값이고, 데이터 접근 범위는 규칙으로 정해진다)

두 사람이 같은 좌석을 동시에 예매하면 트랜잭션으로 한 명만 성공하고, 다른 사람에게는 "이미 예매된 좌석" 안내가 뜬다.

## 로컬 실행
```
python3 -m http.server 8000
```
→ http://localhost:8000

## 배포 (GitHub Pages)
저장소에 올리고 Settings → Pages → Branch `main` / root. 파일을 고쳐 배포할 때는 `sw.js`의 `CACHE` 버전을 올린다.

## 데이터
- 좌석 ID: `A-5-3`(A구역 5열 3번), 휠체어석 `A-11-W`, `B-11-WL`, `B-11-WR`, `C-11-W`. 총 295석(일반 291 + 휠체어 4).
- Firebase 경로 `/seats/{좌석ID} = { church, denom, note, at }`.
- 배치도: `seats.js`의 `COUNTS` (현장 안내판 사진 그대로).
- 교회 목록 `data/churches.json`: 초대장을 배포한 49개 교회(교단·교회명만). `python3 scripts/md_to_churches.py`로 주소록 md에서 다시 만든다.
- 아이콘: `python3 scripts/make_icons.py` (Pillow 필요)
