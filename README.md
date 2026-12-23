# ⛳ 홀인원 미니골프 (Hole In One)

> **Google AI Studio · Gemini API**로 만든 무료 캐릭터 미니골프 9홀
> 고양이·물고기·로켓·오리·유령·별·하트·버섯·공룡 모양 코스를 새총처럼 당겨 칩니다. 막히면 **AI 캐디 🦜**가 수백 개의 샷을 직접 시뮬레이션하고, Gemini가 그중 최고의 라인을 골라 캐릭터 말투로 설명해 줍니다.

**🔗 바로 플레이:** https://djai32521.github.io/Hole_In_One/
**🧪 API 키 없이 데모(미리 생성된 AI 캐디 멘트):** https://djai32521.github.io/Hole_In_One/?demo

![홀인원 미니골프 — 고양이 얼굴 홀](docs/hole_cat_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🐱 캐릭터 9홀 | 고양이 얼굴(파3) · 물고기 · 로켓(회전 막대) · 오리(연못) · 유령(파2) · 별 · 하트(가운데 연못) · 버섯 · 공룡(파4) — 총 파 27 |
| 🎯 새총 조작 | 공 근처를 드래그해 뒤로 당겼다 놓기. 조준선 길이·색으로 세기 표시, 키보드(←→ 방향, ↑↓ 세기, Space 샷) |
| ⚙️ 2D 물리 | 120Hz 고정 스텝, 다각형 벽 반사, 범퍼(튕김 1.05배), 모래(감속), 물(+1타 후 원위치), 회전 막대, 홀컵 립아웃 |
| 🦜 AI 캐디 | 실제 게임과 같은 물리로 각도 72 × 세기 7 = 504샷을 시뮬레이션 → 상위 후보 3개를 Gemini에 전달 → Gemini가 하나를 고르고 조언·자신감(%)을 JSON으로 답함. 추천 라인을 점선으로 미리 보여 줌 |
| 📋 스코어카드 | 홀별 타수, 버디(원)·보기(네모)·홀인원 표시, 최고 기록 저장 |
| 🏆 AI 라운드 총평 | 9홀을 마치면 Gemini가 스코어카드를 보고 칭호·총평·다음 라운드 팁 작성 |
| 🧩 키 없이도 플레이 | 시뮬레이션 캐디가 각도·세기·예상 결과를 알려 줌 |
| 🔊 사운드 | WebAudio 합성 퍼팅·벽·범퍼·홀컵·물 효과음, 음소거 버튼 |
| 🌐 한국어 / English | 기본 한국어, 상단 버튼으로 전환 (`?lang=en`) |
| 🔒 개인정보 | 서버 없음. API 키·기록은 브라우저 localStorage에만 저장 |

## 사용 방법

1. 키 없이 바로 플레이할 수 있습니다. 공 근처를 누른 채 **홀컵 반대쪽으로 당겼다 놓으면** 샷!
2. 어려운 홀에서는 **🦜 캐디 조언 받기**(라운드당 3번)를 누르면 추천 라인이 점선으로 표시되고 조준이 맞춰집니다.
3. AI 캐디를 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 **Get API key** → 무료 키를 발급합니다.
4. 오른쪽 위 **API 키** 버튼에 붙여넣고 저장합니다. 모델은 기본값 **`gemini-4-neon`**(빠름) 그대로 두면 되고, `gemini-4-carbon`(최고 성능) · `gemini-helium`(가벼움) · 직접 입력도 고를 수 있습니다.
5. 9홀을 마치면 **AI 라운드 총평**에 칭호가 나타납니다.

![AI 캐디가 추천 라인을 보여 주는 화면](docs/caddie_ko.png)

## 핵심 코드 — 시뮬레이션 + Gemini 캐디

```js
// 실제 플레이와 같은 물리(Sim.step)로 504샷을 돌려 좋은 후보 3개를 고름
async plan(x, y, t0) {
  for (let a = 0; a < 360; a += 5)
    for (const p of [0.22, 0.32, 0.42, 0.55, 0.7, 0.85, 1]) {
      const r = this.run(x, y, (a * Math.PI) / 180, p, t0);   // cup / stop / water
      out.push({ ang: a, pow: p, ...r, score: r.result === "cup" ? -1000 + p * 10 : r.result === "water" ? 5000 : r.d });
    }
  // 각도가 20° 이상 다른 상위 3개 → Gemini에게 "어느 라인을 추천할래?"
}
const TIP_SCHEMA = { type: "OBJECT", properties: {
  choice: { type: "INTEGER" }, advice: { type: "STRING" }, confidence: { type: "INTEGER" } } };
```

## 로컬 실행

빌드 과정이 없는 순수 HTML/CSS/JS(ES 모듈) 앱입니다. 모듈을 쓰므로 `file://`이 아니라 로컬 서버로 여세요.

```bash
git clone https://github.com/djai32521/Hole_In_One.git
cd Hole_In_One
npx serve .        # 또는 python -m http.server 8080
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD
game.js      2D 물리(Sim: 벽·범퍼·모래·물·회전 막대·홀컵) + 캐디 샷 탐색 + 캔버스 렌더링·새총 입력
holes.js     캐릭터 모양 9홀 정의(다각형 외곽선·티·홀컵·장애물)
data.js      데모용 AI 캐디 멘트·라운드 총평
app.js       라운드 진행, 스코어카드, Gemini 호출(캐디 · 총평), 효과음
i18n.js      한국어/영어 문구
styles.css   스타일 (반응형, 모바일 터치)
```

## 시리즈: AI Studio 게임 31선

15. 지오시커
16. **홀인원 미니골프** ← 지금 보는 게임
17. AI 노노그램

## 라이선스

MIT

---

### English

**Hole In One Mini Golf** — nine character-shaped mini-golf holes (cat, fish, rocket, duck, ghost, star, heart, mushroom, dino) built with Google AI Studio (Gemini API). Slingshot controls, fixed-step 2D physics with bumpers, sand, water and a spinner. The AI caddie simulates 504 shots with the same physics, sends the top three to Gemini, and Gemini picks one and explains it in character, with the line drawn on the course. Gemini also reviews your scorecard. Default model `gemini-4-neon`. Playable without an API key (`?demo` adds pre-generated caddie lines). Korean by default, English via the top-right toggle.
