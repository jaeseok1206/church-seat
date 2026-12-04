// Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹) → SDK 설정의 firebaseConfig 값을 붙여넣는다.
// (웹 앱 설정값은 공개돼도 되는 값이고, 접근 범위는 database.rules.json 규칙으로 정한다.)
// 비워 두면 데모 모드: 이 브라우저에만 저장된다.
export default {
  apiKey: '',
  authDomain: '',
  databaseURL: '',   // 예) https://프로젝트ID-default-rtdb.asia-southeast1.firebasedatabase.app
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};
