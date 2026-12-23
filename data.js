/* 홀인원 미니골프 — ?demo용 미리 생성된 Gemini 캐디 멘트 · 스코어카드 총평 */
const T = (ko, en) => ({ ko, en });
export const CADDIE = { name: "Birdie", emoji: "🦜" };
export const DEMO_TIPS = {
  cat: T("고양이 눈 범퍼 두 개 사이가 고속도로예요! 오른쪽 귀 안쪽 홀컵까지 살짝 위로 꺾어 치세요. 코 모래는 피하고요 — 냥!", "The lane between the two cat-eye bumpers is your highway! Angle slightly up into the right ear. Avoid the sandy nose — meow!"),
  fish: T("꼬리 지느러미로 가는 길목이 좁아요. 세기는 중간, 몸통 가운데를 똑바로 관통하면 꼬리 속으로 쏙!", "The way into the tail fin is narrow. Medium power, straight through the middle of the body — right into the tail!"),
  rocket: T("회전 막대가 문지기예요. 막대가 세로로 섰을 때를 노려 한 번에 노즈콘까지! 세기는 거의 풀파워.", "The spinner is the goalkeeper. Wait until it stands vertical and fire nearly full power to the nose cone!"),
  duck: T("연못에 빠지면 1타 추가! 등 쪽 벽을 한 번 맞고 목으로 올라가는 뱅크샷이 정석이에요. 꽥!", "Water costs a stroke! The classic is a bank shot off the back wall up the neck. Quack!"),
  ghost: T("두 눈 사이 입 모래만 넘기면 끝. 정면으로, 세기는 살살 — 유령도 놀랄 홀인원 각이에요.", "Just clear the sandy mouth between the eyes. Straight on, gentle power — a hole-in-one angle that would scare a ghost."),
  star: T("가운데 범퍼를 왼쪽으로 스치듯 지나가면 꼭대기 별끝까지 올라가요. 세기는 중간보다 살짝 약하게.", "Brush past the center bumper on the left and roll up to the top point. A touch under medium power."),
  heart: T("하트 한가운데 연못! 오른쪽으로 돌아가면 멀고, 왼쪽 벽을 타면 바로 왼쪽 볼록한 곳 홀컵이에요.", "A pond right in the heart! Going right is long — ride the left wall straight to the cup in the left lobe."),
  mushroom: T("기둥을 똑바로 올라가 갓 가운데 점 범퍼만 비껴가면 돼요. 너무 세면 갓 꼭대기 벽에 튕겨요.", "Go straight up the stem and slip past the center spot. Too hard and you'll bounce off the cap."),
  dino: T("파 4, 이번 라운드 최장 홀! 배 쪽 범퍼를 지나 목을 타고 머리까지 — 한 번에 욕심내지 말고 두 번에 나눠요.", "Par 4, the longest hole! Past the belly bumper and up the neck to the head — split it into two shots."),
};
export const DEMO_RECAP = {
  ko: (v) => ({ title: v.toPar <= -3 ? "캐릭터 코스의 지배자" : v.toPar <= 0 ? "언더파 퍼팅 장인" : "즐겁게 친 주말 골퍼", comment: `9홀 ${v.strokes}타(파 대비 ${v.toPar > 0 ? "+" : ""}${v.toPar}), 홀인원 ${v.aces}번! ${v.best} 홀이 하이라이트였어요. 물에 ${v.water}번 빠졌지만 금방 회복했죠.`, tip: "파 4 공룡 홀은 첫 샷을 배 쪽 범퍼 앞에 세워 두면 두 번째 샷 각이 훨씬 쉬워져요." }),
  en: (v) => ({ title: v.toPar <= -3 ? "Ruler of the Character Course" : v.toPar <= 0 ? "Under-Par Putting Artist" : "Happy Weekend Golfer", comment: `${v.strokes} strokes over 9 holes (${v.toPar > 0 ? "+" : ""}${v.toPar}) with ${v.aces} hole-in-one(s)! ${v.best} was the highlight. ${v.water} splash(es), but you bounced back fast.`, tip: "On the par-4 dino, park the first shot just before the belly bumper — the second angle gets much easier." }),
};
