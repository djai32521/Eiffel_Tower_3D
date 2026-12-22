# 🗼 에펠탑 3D (Eiffel Tower 3D)

> **Google AI Studio · Gemini API**와 **Three.js**로 만든 무료 인터랙티브 3D 에펠탑 탐험 웹앱
> 330 m 연철 탑을 브라우저에서 돌려 보고, 번호 핀을 눌러 구조와 역사를 배우고, AI 가이드에게 질문하거나 나만의 투어를 만들어 보세요.

**🔗 바로 탐험하기:** https://djai32521.github.io/Eiffel_Tower_3D/
**🧪 데모 모드(API 키 없이 AI 답변·투어 체험):** https://djai32521.github.io/Eiffel_Tower_3D/?demo

![에펠탑 3D 화면](docs/demo_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🗼 절차적 3D 모델 | 높이별 폭 곡선으로 다리·아치·1층(57 m)·2층(115 m)·꼭대기(276 m)·안테나(330 m)를 수천 개의 인스턴스 빔으로 생성 |
| 📍 탐험 핀 8곳 | 기초 · 아치 · 1층 · 엘리베이터 · 2층 · 격자 구조 · 꼭대기 · 안테나 — 누르면 카메라가 날아가고 해설 카드 표시 |
| 🏗️ 건설 타임라인 | 1887년 1월 기초 공사부터 1889년 3월 31일 완공까지, 슬라이더로 탑이 올라가는 과정을 재현(클리핑 평면) |
| 🛗 엘리베이터 타기 | 지상 → 1층 → 2층 → 꼭대기까지 고도계와 함께 카메라가 상승 |
| 🌅 낮 · 노을 · 밤 | 하늘 셰이더와 조명 전환, 밤에는 황금빛 조명·반짝임·서치라이트 |
| ✦ AI 가이드 | 자유 질문 → Gemini가 사실 자료를 근거로 답하고(구조화 출력) 관련 위치로 카메라 이동 + 후속 질문 3개 |
| 🧭 AI 맞춤 투어 | “아이와 함께, 공학 위주로” 같은 요청 → Gemini가 4~6곳 관람 코스와 해설 생성, 음성 낭독(브라우저 TTS) |
| 🌐 한국어 / English | 기본 한국어, 상단 버튼으로 전환 (`?lang=en`) |
| 🔒 개인정보 | 서버 없음. API 키는 브라우저 localStorage에만 저장 |

## 사용 방법

1. https://djai32521.github.io/Eiffel_Tower_3D/ 에 접속합니다. **3D 탐험·타임라인·엘리베이터는 키 없이** 바로 됩니다.
2. 마우스 드래그(모바일은 한 손가락)로 회전, 휠·핀치로 확대, 오른쪽 드래그(두 손가락)로 이동합니다.
3. 번호 핀을 누르면 해당 위치로 날아가 해설을 보여 줍니다.
4. AI 기능을 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 무료 키를 받아 **API 키**에 저장하세요. (기본 모델: `gemini-2.5-flash`)

## 핵심 코드 — 답변이 3D 카메라를 움직인다

```js
const ANSWER_SCHEMA = {
  type: "OBJECT",
  properties: {
    answer:    { type: "STRING" },
    focus:     { type: "STRING", enum: ["foundation","arch","floor1","elevator","floor2","lattice","top","antenna","overview"] },
    followups: { type: "ARRAY", items: { type: "STRING" } }
  },
  required: ["answer", "focus", "followups"]
};
const r = await gemini(`사실 자료를 근거로 답하고, 자료에 없는 숫자는 지어내지 마세요.\n${factSheet()}\n질문: ${q}`, ANSWER_SCHEMA);
showAnswer(r);
select(r.focus);   // → 카메라가 답변과 관련된 위치로 비행
```

`focus`를 enum으로 고정했기 때문에 Gemini의 답이 곧바로 3D 화면의 동작으로 연결됩니다.

## 로컬 실행

빌드 과정이 없는 정적 앱입니다. ES 모듈을 쓰므로 로컬 서버로 여세요.

```bash
git clone https://github.com/djai32521/Eiffel_Tower_3D.git
cd Eiffel_Tower_3D
npx serve .        # 또는 python -m http.server 8080
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD + three.js importmap
tower.js     Three.js 장면: 절차적 탑·도시·하늘, 시간대, 건설 클리핑, 카메라 비행, 엘리베이터
app.js       핀·해설 카드·타임라인 UI, Gemini 호출(AI 가이드·맞춤 투어), 데모 모드
i18n.js      한국어/영어 문구 + 탐험 지점 해설 + 데모용 사전 생성 AI 결과
styles.css   스타일 (반응형)
```

> 3D 모델은 실제 비율을 단순화한 교육용 근사치입니다. 해설의 수치는 널리 알려진 공개 자료를 바탕으로 정리했습니다.

## 시리즈: Google AI Studio로 만드는 AI 앱 17선

17번째, 시리즈 마지막 앱입니다. 전체 목록은 블로그 시리즈를 참고하세요.

## 라이선스

MIT

---

### English

**Eiffel Tower 3D** — a free interactive 3D exploration of the Eiffel Tower built with Three.js and the Gemini API from Google AI Studio. The tower is generated procedurally from a height-to-width curve with thousands of instanced beams. Tap eight numbered pins (foundations, arches, 1st floor, elevators, 2nd floor, lattice, top, antennas) to fly the camera and read about structure and history; scrub the 1887–1889 construction timeline; ride the elevator with an altimeter; switch between day, sunset and night lighting. The AI guide answers questions grounded in a fact sheet and returns a `focus` enum that moves the 3D camera; the custom tour feature lets Gemini plan a 4–6 stop itinerary with narration. Works without a key; `?demo` shows pre-generated AI answers and a tour. Korean by default, English via the toggle.
