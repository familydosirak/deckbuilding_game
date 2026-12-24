<<<<<<< HEAD
# NEON BASTION · 네온 바스티온

손패의 동전으로 다음 웨이브의 화력을 살지, 다음 라운드의 구매력을 키울지 결정하는 싱글플레이 덱빌딩 디펜스입니다. 중앙 코어를 40라운드까지 지키면 승리합니다.

## 실행

GitHub Pages 배포가 완료되면 브라우저에서 바로 플레이할 수 있습니다. [NEON BASTION 플레이](https://familydosirak.github.io/neon-bastion/)

**폴더 안의 `index.html`을 Chrome 또는 Edge로 여세요.** 빌드된 `dist/game.js`와 그래픽 리소스를 포함하므로 인터넷 연결이나 패키지 설치 없이 플레이할 수 있습니다. 파일을 옮길 때는 프로젝트 폴더를 함께 옮기세요. 페이지를 새로 열면 새 게임이 시작됩니다.

소스를 수정할 때는 Node.js 20 이상 환경에서 다음 명령을 사용하세요.

```shell
npm install
npm run build
npm test
npm run dev
```

개발 서버의 기본 주소는 `http://127.0.0.1:5173`입니다. `npm run dev -- --port 8000`으로 포트를 바꿀 수 있습니다. TypeScript를 수정한 뒤에는 다시 빌드하고 브라우저를 새로고침하세요.

## GitHub에서 테스트하기

저장소의 **Settings → Pages → Source**를 **GitHub Actions**로 설정합니다. 푸시나 풀 리퀘스트를 열면 **Actions → Playtest**에서 빌드와 버그 검사 결과를 볼 수 있습니다. 자동 플레이는 최대 2회 실행합니다. 기본 브랜치의 검사를 통과하면 같은 워크플로가 플레이 링크를 갱신합니다.

## 전장 화면

준비 중에는 전장 위쪽에 상점, 아래쪽에 손패가 열립니다. 각 창의 제목을 누르면 접거나 다시 펼칠 수 있습니다. 왼쪽 사람 아이콘은 플레이어 능력치와 강화 효과, 파형 아이콘은 웨이브 정보를 엽니다. 조준점 아이콘으로 시험 공격을 실행합니다. 전투에 들어가면 카드 창이 사라집니다.

카메라는 수직 탑다운 정사영을 사용합니다. 세로 화면에서는 전장을 90도 돌리고 키보드·터치 입력도 함께 변환해 화면에서 누른 방향으로 이동합니다.

## 첫 라운드

1. 동전 7장과 기본 마력 3장을 섞은 덱에서 5장을 뽑습니다. 손패의 동전이나 **재화 사용**을 눌러 골드를 얻으세요. 재화 사용은 골드만 지급하는 재화 카드를 일괄 사용합니다.
2. 상점에서는 동전(1골드), 은화(3골드), 금화(6골드), 기본 마력(2골드), 강철 검(5골드)을 항상 구매할 수 있습니다. 무작위 상품을 구매하면 그 칸을 다시 채웁니다. 상점 오른쪽 위의 **새로고침 · 1 G**를 누르면 1골드를 써서 무작위 다섯 칸을 모두 다시 뽑습니다. 상점이나 손패의 카드를 누르면 상세 창에 태그와 효과가 표시됩니다. 구매 또는 카드 사용 버튼을 눌러 진행하세요. 보물 탐지는 덱에서 **재화** 카드 한 장을 가져오고 1골드를 얻습니다. 보급 장부는 손패의 **순수 강화** 카드당 1장을 뽑고, 장비 보조금과 무기 감정사는 손패의 **순수 강화** 카드당 1골드를 지급합니다. 구매한 카드는 버린 더미에 들어가고 보유 강화는 즉시 적용됩니다.
3. **조준점 아이콘**을 누르면 현재 빌드로 표적을 공격합니다. 시험용 플레이어와 전투 객체를 별도로 생성하며 5초 뒤 종료합니다.
4. **전투 시작**을 누르면 손패와 사용 영역을 정리하고 즉시 교전을 시작합니다. 황금 축전기(4골드)를 사용했다면 이때 남은 1골드당 이번 웨이브 공격력이 10씩 증가한 뒤 골드가 소멸합니다.
5. 적의 증원이 끝나고 생존 적이 0마리가 되면 처치 수, 코어 피해와 잔여 체력을 표시합니다. 중간 라운드는 3초 후 다음 준비 단계로 넘어갑니다.

시작 덱의 한 발 피해는 90입니다. 기본 공격력 60에 기본 마력 3장이 각각 10을 더합니다. 기본 공격속도는 2.08이고 반발 코일은 4골드에 판매합니다. 일반 크기의 적은 직접 명중할 때 8만큼 밀리며 코일 한 장당 넉백 거리가 4씩 증가합니다.

| 조작 | 기능 |
| --- | --- |
| WASD, 방향키 | 플레이어 이동. 터치 화면에서는 전장을 누른 채 끌기 |
| 손패 좌우 드래그 또는 스와이프 | 화면 밖의 카드 보기 |
| 오른쪽 위 책 아이콘 | 전체 카드 도감. 마우스를 올리거나 터치하면 태그와 효과 확인 |
| 1–9 | 해당 위치의 손패 사용. 보유 효과 전용 카드는 상세 보기 |
| Space | 전투 일시정지 또는 재개 |
| Esc | 열린 창 닫기. 전투에서는 일시정지 전환 |
| F2 또는 설정 → 개발자 테스트 | 개발자 패널 열기 |

플레이어는 이동 입력에 따라 가속하고 손을 떼면 짧게 미끄러집니다. 다음 라운드는 직전 전투가 끝난 위치에서 시작합니다. 사거리 내 가장 가까운 적을 자동 조준하며, 사망하면 5초 후 코어 주변에서 부활합니다. 코어가 받은 피해는 다음 라운드로 이어지고 코어 체력이 0이 되면 패배합니다.

게임은 기본 2배속으로 시작합니다. 1배속 기준 92초에 예정된 증원은 기본 설정에서 실제 46초에 등장합니다. 다른 탭으로 이동하거나 브라우저 창을 최소화해도 전투가 계속됩니다. 브라우저가 탭 실행을 잠시 멈추면 실행을 재개할 때 경과한 시간만큼 전투를 이어서 계산합니다. 직접 일시정지하거나 설정 창을 열면 전투 시간과 부활 대기 시간이 멈춥니다.

## 주요 파일

| 파일 | 역할 |
| --- | --- |
| `src/data/cards.ts` | 카드 75종의 정의, 태그, 효과 명령, 아이콘과 표시 설명 |
| `src/data/config.ts` | 라운드 수, 기본 능력치, 상한, 부활 시간, 상점 풀, 적 9종과 웨이브 일정 |
| `src/core/model.ts` | 전체 게임 상태, 개별 플레이어 상태, 카드 인스턴스·영역, 구매, 라운드 전환, 공격 설정 집계 |
| `src/core/effects.ts` | 효과 큐, 조건 검사, 선택 대기, 순서 변경, 변환, 예약·복제 처리 |
| `src/combat/battle.ts` | 고정 시간 간격 전투, 공간 격자, 적 AI, 보스 충격파, 체력, 상태 이상, 클리어 판정 |
| `src/combat/weapon.ts` | 발사 방향, 투사체 궤적, 광선, 관통·충돌, 연쇄와 파생 명중 효과 |
| `src/view/field.ts` | 전장, 캐릭터와 적, 공격·피격·부활 연출을 그리는 Canvas 렌더러 |
| `src/view/app.ts` | 입력, HUD, 상점, 손패, 카드 이동 애니메이션, 시험 공격과 게임 루프 |
| `src/view/dialogs.ts` | 공통 선택 창, 카드 영역 목록, 능력치·예약 효과 상세, 개발자 패널 |
| `src/view/art.ts`, `src/view/ui-kit.ts` | 픽셀 스프라이트, 카드 표시, 인터페이스 아이콘과 효과음 |
| `assets/arena-topdown.png`, `assets/actors/`, `assets/items/` | 수직 탑다운 전장, 코어·캐릭터·적, 카드 아이템 스프라이트 |
| `tests/verify.cjs`, `tests/browser-check.cjs` | 게임 규칙, 자동 플레이 버그 점검, 실제 브라우저 조작 검증 |

`Game`이 라운드, 코어, 상점과 웨이브 상태를 관리합니다. 덱 영역, 골드, 예약 효과, 위치와 체력은 `Player`에 속합니다. 전투 좌표계와 카드 효과 처리기는 브라우저 DOM에 의존하지 않아 동일한 로직을 자동 테스트에서 실행할 수 있습니다.

## 카드와 상점 확장

`cards.ts`의 `add`에 고유 ID, 이름, 가격, 분류, 아이콘, 사용 설명, 사용 효과 배열과 보유 효과를 지정합니다. 다음 예시는 기존 드로우 처리기를 재사용합니다.

```ts
add(
  'arcNotes', '전류 노트', 4, '손패 조작', 'book',
  '1장 드로우', [e('draw', 1)], { damage: 2 }
);
```

- 사용 효과는 배열 순서대로 실행됩니다. `e('gold', 2)`, `e('next', 1, {key:'draw'})`, `e('buff', .25, {key:'damagePct'})`처럼 값을 지정합니다.
- 선택이 필요하면 `pick(영역, 동작, 최대수량, 필터, 확인수량)`을 사용합니다. 예를 들어 `pick('deck', 'hand', 1, 'all', 3)`은 덱 위 3장 중 1장을 선택합니다. 효과 처리와 대상 확정 중에는 다음 카드 사용, 구매, 전투 시작을 잠급니다.
- 재화 탐색 대상으로 쓰려면 재화 태그 `['재화']`를 부여합니다. 드로우 태그는 정의된 드로우 명령으로부터 집계합니다.
- `weight`는 상대 등장 가중치, `sale`은 판매 활성 여부입니다. 동일 카드의 여러 슬롯 등장과 반복 구매를 허용합니다.
- `config.shop.fixed`의 동전·은화·금화·기본 마력·강철 검은 구매, 라운드 전환, 새로고침 후에도 유지됩니다. `config.shop.randomSlots`는 5이며, 무작위 칸은 나머지 70종에서 뽑습니다. `config.shopPool`에 테스트용 ID 목록을 넣으면 무작위 칸의 후보가 좁아집니다.
- 새 동작이 필요한 경우 `EffectResolver`에 처리기를 추가합니다. 대상 선택 창은 `Choice`의 후보, 선택 가능 인스턴스, 최소·최대 수량을 읽습니다.

카드 종류는 ID로, 개별 카드는 `uid`로 식별합니다. 덱, 손패, 사용, 버림 영역을 합산해 보유 효과를 계산합니다. 영구 제거 인스턴스는 이 합산에서 제외됩니다. 탐색은 현재 덱만 확인하고 실제 드로우 시에만 버린 더미를 섞습니다. 일반 덱 목록은 카드명별 수량을 표시합니다.

재련은 손패의 동전 한 장을 은화로, 또는 은화 한 장을 금화로 바꿔 버린 더미에 넣습니다. 연금술(4골드)은 손패 1장을 영구 제거하고, 현재 상점에서 그 카드의 기본 가격 +1골드 이하인 상품 한 장을 골라 무료로 구매합니다. 무료 구매는 건너뛸 수 있습니다.

## 공격 조합 확장

`buildAttack(player)`가 기본 수치 위에 보유 효과와 이번 웨이브 효과를 합산합니다. `damage`는 고정 공격력, `damagePct`는 그 위에 적용되는 비율입니다. 구매, 제거, 변환, 일시 강화 후 재계산하며, 카드 구매 순서는 조합 결과에 관여하지 않습니다.

| 보유한 변형 | 공격 |
| --- | --- |
| 기본 | 단일 투사체 |
| 레이저 / 톱날 / 연쇄 번개 | 장당 사거리 +50%, 공격속도에 맞춰 피해를 주는 지속 광선 / 장당 공격속도 +50%, 적이 없어도 캐릭터 주위를 도는 톱날 / 연결 번개 |
| 레이저 + 톱날 | 레이저의 피해 보너스를 받는 회전 톱날 |
| 레이저 + 연쇄 번개 | 적 사이를 잇는 연쇄 광선 |
| 레이저 + 분열 | 원래 광선이 닿은 한 지점에서 분열 광선이 진행 방향의 좌우 90°로 뻗습니다. |
| 톱날 + 연쇄 번개 | 톱날이 맞힌 적에서 주변 적으로 번개가 연쇄 |
| 세 변형 모두 | 톱날이 레이저 피해를 주고 주변 적에게 광선이 연쇄 |
| 분열 + 연쇄 번개 | 명중 지점에서 좌우 90°로 번개가 갈라지고 각 갈래에서 연쇄 |
| 분열 + 톱날 | 원래 톱날은 회전하고, 분열 공격은 명중한 적에게서 톱날의 진행 방향을 기준으로 좌우 90°로 발사 |
| 부메랑 | 적을 맞히면 남은 관통을 1회 써서 통과합니다. 남은 관통이 없으면 명중한 자리에서, 그 전에 사거리가 끝나면 사거리 끝에서 돌아옵니다. 귀환 중에는 전진 피해의 50%를 주며 관통 횟수는 새로 적용됩니다. |
| 다중 발사 | 장당 투사체 +1. 한 발의 피해는 1장 보유 시 0.8배, 2장 보유 시 0.64배로 줄어듭니다. |
| 전방위 발사 | 장당 투사체 4발 추가. 정면 한 발을 기준으로 전체 탄을 360°에 같은 간격으로 동시 발사 |

새 공통 속성은 카드의 보유 효과 키로 추가한 뒤 작용하는 지점에 연결하세요. 발사 수·각도는 `Weapon.fire`, 이동 속성은 `step`과 `ray`, 명중 효과는 `impact`, 상태 이상은 `Battle.step`에서 처리합니다. 표시 이름은 `statLabels`, 중첩 설명은 `modDetails`에 추가하세요. 새 공격 형태는 `buildAttack`의 형태 이름과 `Weapon`의 발사·타격 방식, `Field`의 렌더링을 연결합니다.

각 공격은 같은 발사의 번호와 남은 분열 수를 `root`에 공유하고 파생 깊이를 `depth`에 기록합니다. 원본이 명중하면 각 갈래는 절반의 위력으로 발사 형태, 폭발, 연쇄와 상태 이상을 이어받습니다. 원래 톱날의 회전 반경은 80이며, 톱날을 추가로 모으면 회전 속도가 증가합니다. 분열된 갈래는 보유한 공격 형태에 따라 일반 투사체, 레이저 또는 연쇄 번개로 발사됩니다. 전방위 발사와 다중 발사의 투사체 수는 합산합니다. 관통 횟수는 관통 카드로 늘립니다. 공간 격자로 주변 적을 찾고 투사체, 연쇄, 파편과 시각 효과 상한은 `config.caps`로 관리합니다.

## 웨이브와 난이도 설정

- `config.rounds`가 최종 승리 라운드입니다. `base`, `coreHp`, `respawn`, `invulnerability`에서 플레이어와 코어 수치를 조정합니다.
- `config.wave`에서 최초 적 수, 라운드당 증가량, 무리 크기, 등장 기간, 적 체력·공격력 성장과 보스 주기를 수정합니다. 1배 난이도의 기본 몹 수는 1–20라운드에서 기존 기준 수량의 75%, 21–40라운드에서 100%입니다. 1라운드에는 54마리, 40라운드에는 보스 한 마리를 포함해 308마리가 등장합니다.
- `waveBands`에 적용 시작 라운드와 종별 비율을 지정합니다. `enemies`에서 각 종의 체력, 속도, 피해량을 편집합니다.
- 21라운드부터 섬광 돌격충이 순간 가속하고, 26라운드부터 철갑 공성수가 넉백을 견디며 전진합니다. 31라운드부터 심연 포자체가 등장해 피격이 끊기면 체력을 회복합니다.
- `schedule(round, rng)`은 개별 적의 종류와 등장 시각을 담은 배열을 만듭니다. 약 92–116초에 걸쳐 네 마리씩 무리가 도착합니다. 10·20·30·40라운드 마지막에 보스가 한 마리씩 합류합니다. 증원분은 체력이 낮은 파편 군집 위주로 배분했습니다. 고정 배치가 필요하면 이 함수에서 원하는 `{type, time}` 일정을 반환하세요.
- 웨이브는 마지막 예정 적이 등장하고 살아 있는 적이 0마리일 때 종료됩니다. 일반형은 코어를 향해 진행하며, 추적형은 플레이어 사망 중 코어로 목표를 전환합니다. 보스는 범위를 예고한 뒤 충격파를 방출합니다.

## 개발자 패널

준비 중에 F2를 눌러 **웨이브 및 전투 → 몹 수 배율** 슬라이더를 드래그하세요. 0.5배부터 20배까지 0.25배 단위로 움직이며, 각 라운드의 기본 몹 수를 기준으로 예상 수량을 표시합니다. 손을 놓으면 현재 웨이브에 적용되고 다음 라운드에도 유지됩니다. 1라운드는 기본 1배에서 54마리, 20배에서 1,080마리입니다. 보스 라운드에는 배율에 관계없이 보스 한 마리가 포함됩니다.

F2로 카드 종류·수량을 지정해 획득하거나 특정 인스턴스를 제거할 수 있습니다. 카드 ID 또는 이름으로 손패를 설정하며, 인스턴스 번호로 덱 순서를 편집합니다. 강제 드로우·셔플, 상점 갱신, 골드 지급, 라운드 이동, 전투 중 적 소환, 플레이어·코어 회복, 조합 시험, 0.5–20배속, 무적, 전체 초기화를 지원합니다.

테스트 손패 설정은 기존 손패를 버린 후 덱과 버린 더미의 일치 인스턴스를 우선 옮기고 부족분을 생성합니다. 무적은 플레이어와 코어에 적용됩니다. 원래 규칙으로 돌아가려면 전체 초기화를 선택하세요.

## 검증 결과

Windows에서 TypeScript 엄격 모드 빌드와 규칙 검증 41개 그룹이 통과했습니다. 행운의 동전은 사용할 때 1골드를 지급하고 50% 확률로 2골드를 추가합니다. 메아리로 복제하면 보너스 확률을 다시 판정합니다.

| 범위 | 확인한 내용 |
| --- | --- |
| 덱·상점 | 고정 상품 반복 구매·갱신, 시작 구성, 5장 드로우, 빈 덱 셔플, 사용 영역 격리, 구매 즉시 보충·강화, 회수·제거·변환, 인스턴스 중복 방지 |
| 선택·예약 | 카드 75종의 대상 유무별 처리, 탐색 순서 보존, 순서 재배치, 다중 선택, 재련의 두 가지 변환, 예약 드로우, 골드 소비, 메아리의 독립 선택과 종료 |
| 공격 | 8개 기본 형태의 실제 피해 및 광선·투사체 유형, 중첩·구매 순서, 일시 강화 만료, 관통·반사·귀환, 분열 출처, 연쇄·폭발 제한과 상태 이상 |
| 전투 | 접촉 무적, 사망·5초 부활, 추적형 전환, 코어 피해 유지·패배, 120초 뒤에도 남은 증원 처리, 최종 승리와 무보상 라운드 전환 |
| 브라우저 | 실제 로컬 HTML 진입, 전체 카드 도감과 호버 효과, 정보 아이콘, 카드 창 접기·펼치기, 손패·상점·선택 창, 영역 조회, 시험 공격, 이동 입력, 일시정지, 최종 웨이브 승리 UI, 초기화, 터치 카드 상세 |
| 화면 | 1440×900, 1280×720, 참고 이미지 크기인 948×576, 667×375, 768×1024, 390×844, 320×600에서 확인. 세로 휴대폰은 상점을 두 줄로 배치 |

자동 플레이는 실행당 최대 2회로 제한합니다. 준비와 전투의 진행 멈춤, 비정상적인 라운드·체력·좌표, 카드 인스턴스 중복을 검사하며 승리와 패배를 모두 정상 종료로 처리합니다.

### 재현

`npm test`는 기본 시드 718과 1223으로 각각 한 번씩 자동 플레이합니다. `CAMPAIGN_SEEDS`에 시드 하나를 지정하면 한 번만 실행하며, 여러 개를 지정하면 앞의 두 개까지 사용합니다.

```powershell
$env:CAMPAIGN_SEEDS = '718,1223'
node tests/verify.cjs
```

브라우저 테스트는 별도의 임시 프로필로 설치된 Chromium을 실행합니다. 일반 UI를 통한 짧은 조작 검증 후, 개발자 패널로 최종 라운드를 구성해 승리 화면과 초기화를 확인합니다.

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node tests/browser-check.cjs
```

## 그래픽 제작 기록

내장 ImageGen으로 전장 배경, 코어와 전투 스프라이트 8개, 카드 아이템 25개를 제작했습니다. 전장은 `assets/arena-topdown.png`, 투명 배경 전투 스프라이트는 `assets/actors/`, 아이템은 `assets/items/`에 있습니다.

<details>
<summary>기본 동전 이미지 생성 프롬프트</summary>

내장 ImageGen으로 만든 파일은 `assets/items/copper.png`입니다.

기본 동전 카드 아이콘. 기존 금화 그림의 픽셀아트 구도와 윤곽을 유지하고 동전 금속을 적갈색 구리로 바꾼다. 구리빛 살구색 하이라이트와 짙은 갈색 음영, 투명 배경.

</details>

<details>
<summary>수직 탑다운 전장 생성 프롬프트</summary>

Original pixel art background map for a high quality top-down sci-fi defense videogame. Wide 16:10 landscape. The camera is exactly 90 degrees vertically overhead, like looking down onto a tabletop map. NO perspective, NO isometric view, NO visible object facades or side walls. Centered symmetrical circular industrial reactor courtyard surrounded by overgrown perimeter jungle and broken industrial machinery, on a midnight jade-teal planet. The middle 75 percent is calm expansive dark slate teal flat stone and metal square floor tiles with restrained seams, worn scratches and moss. At the exact center one elegant perfectly circular top-view mechanical docking pad about 13% of image width, concentric weathered charcoal metal rings, 4 luminous segmented aqua strips, small amber warning insets. Leave pad center EMPTY for a crystal game sprite added later. Subtle inlaid conduits go out to cardinal points across broad open paths. Reserve visual interest for outer edges: deep emerald angular pixelated bushes and tree canopies, fern fronds, top views of chunky steel crates, industrial vents, cylindrical roof caps, small warm orange utility lamps and narrow aqua beacon details. Slight asymmetry in lush perimeter foliage, depth from shadows straight underneath foliage. Restrained rhythmic environmental details, art-directed composition with large areas of restful dark floor tiles making gameplay highly readable. Pixel-perfect lovingly painted 16-bit indie game environment, beautiful rich limited palette, clean medium-size pixel clusters. Bright readable teal floor, atmospheric light from reactor, surrounding corners darker. No people, enemies, screens, HUD, cards, text, lettering, symbols resembling text, skyline or horizons. This is just the playable environment, fill entire image edge to edge.

</details>

<details>
<summary>코어·플레이어·적 아틀라스 생성 프롬프트</summary>

Use case: original production-ready 2D videogame sprite atlas with exactly 8 isolated objects. Wide landscape 2:1 image, rigid four columns by two rows on a transparent background, equal square cells and every sprite precisely centered in its respective cell with generous blank margins. No labels, text, grid, UI or scenery. All objects are viewed exactly vertically from above (90 degree top-down orthographic). North is up. Hand-pixelled high-quality 32-bit arcade pixel art, deliberate blocky highlights and jewel-tone colors, dark outlines for readable silhouette on a teal industrial floor, medium size pixel clusters. Four objects in first row from left to right: 1) a beautiful radiant golden power core, a single big geometric faceted diamond-shaped amber crystal inside a compact dark metallic four-clawed holder, overhead gemstone crown facets in gold, tangerine and luminous cream, absolutely vertical view of the crystal's top. 2) one human space ranger in white and teal armor, viewed from directly above, top of ivory helmet with turquoise top stripe, short orange scarf trailing behind and compact turquoise blaster beside right shoulder pointing NORTH to the top edge of the frame; clearly the top of the head and shoulders, no front-facing face and no front of legs. 3) magenta crystalline beetle with violet armored carapace and two little claws pointing NORTH. 4) small bright orange dart-shaped robotic wasp with swept-back wings, pointing NORTH. Four enemies in second row left to right: 1) bulky purple heavily armored four-legged crawler tank, broad shield-shaped back, pointing NORTH. 2) tiny lime mechanical tick, circular acid-green back and three pairs of little legs, pointing NORTH. 3) crimson tracking drone shaped like an angular manta with pink fins, pointing NORTH. 4) imposing large charcoal and magenta mechanical crab boss with serrated claws pointing NORTH, luminous red core and distinct crown of spines. Objects centered within cells, no overlap and no cast shadows outside each cell. Original professional indie sci-fi game asset pack.

</details>

<details>
<summary>아이템 아틀라스 생성 프롬프트</summary>

Use case: stylized-concept. Asset type: one game inventory sprite atlas, 6 columns by 4 rows, exactly 24 isolated RPG item icons on a perfectly solid pure black #000000 background. Landscape 3:2 image ratio. Strict regular grid, equal square cells, one icon precisely centered in each cell, same scale, occupying inner 72% of cell with generous empty black margins, no grid lines or borders, no writing or letters. Premium vivid hand-crafted jewel-tone 16-bit pixel art, each item built from crisp stepped 32x32 pixel clusters scaled up nearest-neighbor. Three-quarter view, deep colorful shadowed facets, little bright angular specular highlights on metal, recognizable clear RPG inventory silhouettes. No blur or glow outside silhouettes. Read LEFT TO RIGHT. Row 1: [1 stack of shiny golden coins with one standing tilted coin, 2 stack of shiny silver coins, 3 large tall violet faceted magic crystal with two small violet shards, 4 ornate closed cobalt-blue spellbook with silver clasp and leather strap, 5 circular swirling green magical vortex, 6 ornate diagonal silver sword with blue hilt and gold crossguard]. Row 2: [1 magical gold ring with bright cyan jewel, 2 golden lightning bolt, 3 teal and silver shield with engraved central diamond, 4 purple magnifying glass, 5 purple mystical pink eye amulet, 6 bronze pocket watch with golden rim]. Row 3: [1 gold-trimmed wooden treasure chest, 2 round glass potion flask filled with bright lime liquid, 3 bright orange flame, 4 six-pronged icy blue snow crystal, 5 fuchsia and violet laser emitter with a short pink ray, 6 circular silver saw blade with violet hub]. Row 4: [1 three cyan arrowhead projectiles pointing up and right, 2 bright mint feathered wing, 3 gleaming red pixel heart, 4 crossed wrench and screwdriver, 5 two circling green exchange arrows, 6 bright orange explosive starburst]. A cohesive beautifully crafted original strategy game asset pack. Show all twenty four icons clearly, no additional objects, no stickers, no overlaid sparkle shapes outside the cells.

</details>
=======
# deckbuilding_game
text
>>>>>>> 6a79a9403e3ad6f7274f7a3efd91ae0e8ee2caef
