namespace Rift {
  export type Values = Record<string, number>;
  export type Effect = {
    op: string;
    n: number;
    key?: string;
    zone?: Zone;
    action?: string;
    filter?: string;
    limit?: number;
    factor?: string;
    cap?: number;
    chance?: number;
    if?: string;
    otherwise?: number;
  };
  export type Card = {
    id: string;
    name: string;
    category: string;
    cost: number;
    icon: string;
    use: Effect[];
    held: Values;
    usage: string;
    passive: string;
    tags: string[];
    weight: number;
    sale: boolean;
    stack: 'add';
  };
  export const cards: Record<string, Card> = {};
  export const statLabels: Record<string, string> = {
    damage: '공격력',
    damagePerGold: '남은 골드당 공격력',
    ratePct: '공격속도',
    sizePct: '투사체 크기',
    speedPct: '이동속도',
    shotSpeedPct: '투사체 속도',
    knockback: '넉백 거리',
    rangePct: '사거리',
    maxHp: '최대 체력',
    crit: '치명타 확률',
    resist: '피해 감소',
    regen: '초당 체력 회복',
    shots: '투사체',
    pierce: '관통',
    home: '유도',
    blast: '폭발',
    split: '분열',
    bounce: '반사',
    back: '회귀',
    radial: '전방위 발사',
    fire: '화상',
    poison: '중독',
    ice: '둔화',
    laser: '레이저',
    saw: '회전',
    chain: '연쇄 번개',
    damagePct: '공격력',
  };
  export function valueText(key: string, n: number) {
    if (key === 'radial') return '활성';
    return key.endsWith('Pct') || key === 'crit' || key === 'resist'
      ? '+' + Math.round(n * 100) + '%'
      : '+' + n;
  }
  const e = (op: string, n = 1, extra: Partial<Effect> = {}): Effect => ({ op, n, ...extra });
  const pick = (zone: Zone, action: string, n = 1, filter = 'all', limit = 0): Effect =>
    e('select', n, { zone, action, filter, limit });
  function add(
    id: string,
    name: string,
    cost: number,
    category: string,
    icon: string,
    usage: string,
    use: Effect[],
    held: Values = {},
    tags: string[] = [],
  ) {
    const passive = Object.entries(held)
      .map(([k, v]) => statLabels[k] + ' ' + valueText(k, v))
      .join(' · ');
    cards[id] = {
      id,
      name,
      cost,
      category,
      icon,
      usage,
      use,
      held,
      tags: [...tags, use.length ? '사용 효과' : '순수 강화'],
      passive,
      weight: 1,
      sale: cost > 0,
      stack: 'add',
    };
  }
  add('coin', '동전', 0, '시작', 'copper', '골드 +1', [e('gold')], {}, ['재화']);
  add('mana', '기본 마력', 2, '시작', 'crystal', '', [], { damage: 10 });
  add('silver', '은화', 3, '경제', 'silver', '골드 +2', [e('gold', 2)], {}, ['재화']);
  add('gold', '금화', 6, '경제', 'coins', '골드 +3', [e('gold', 3)], {}, ['재화']);
  const hand = '손패 조작',
    deck = '덱 탐색',
    rec = '회수',
    rem = '덱 압축',
    next = '예약',
    cond = '조건부',
    amp = '전투 강화',
    stat = '능력 강화',
    mod = '공격 변형';
  add('flow', '마력 순환', 3, hand, 'vortex', '1장 드로우', [e('draw')], { ratePct: 0.05 });
  add('wisdom', '지혜의 서', 4, hand, 'book', '2장 드로우', [e('draw', 2)]);
  add('research', '심층 연구', 6, hand, 'lens', '3장 드로우', [e('draw', 3)]);
  add('exchange', '교환', 3, hand, 'arrows', '손패 1장 버리고 2장 드로우', [
    pick('hand', 'discard'),
    e('draw', 2),
  ]);
  add(
    'meditate',
    '집중 명상',
    2,
    hand,
    'crystal',
    '손패 1장 버리고 1장 드로우',
    [pick('hand', 'discard'), e('draw')],
    { damage: 10 },
  );
  add('refit', '재정비', 4, hand, 'arrows', '손패 최대 3장을 버리고 같은 수 드로우', [
    pick('hand', 'redraw', 3),
  ]);
  add('redraw', '전면 교체', 4, hand, 'vortex', '남은 손패를 모두 버리고 버린 수만큼 드로우', [e('redrawHand')]);
  add('library', '대도서관', 6, hand, 'book', '손패가 5장이 될 때까지 드로우', [e('fill', 5)]);
  add('greed', '탐욕의 서', 5, hand, 'book', '2장 드로우 · 골드 +1', [e('draw', 2), e('gold')], {}, ['재화']);
  add(
    'discern',
    '분별',
    3,
    hand,
    'lens',
    '2장 드로우 후 손패 1장 버리기',
    [e('draw', 2), pick('hand', 'discard')],
    { sizePct: 0.05 },
  );
  add(
    'foresight',
    '예지',
    3,
    deck,
    'eye',
    '덱 위 3장을 원하는 순서로 배치',
    [pick('deck', 'order', 3, 'all', 3)],
    { damage: 10 },
  );
  add('search', '탐색', 4, deck, 'lens', '덱 위 3장 중 1장을 손패로', [pick('deck', 'hand', 1, 'all', 3)]);
  add('treasure', '보물 탐지', 4, deck, 'coins', '덱의 무작위 재화 카드 1장을 손패로 · 골드 +1', [
    e('random', 1, { zone: 'deck', action: 'hand', filter: 'money' }),
    e('gold'),
  ], {}, ['재화']);
  add(
    'record',
    '기록의 서',
    4,
    deck,
    'book',
    '덱 위 3장 중 1장 버리기',
    [pick('deck', 'discard', 1, 'all', 3)],
    { damage: 15 },
  );
  add('reverse', '시간 역행', 3, deck, 'clock', '다음에 사용하는 카드는 효과 처리 후 덱 맨 위로', [e('rewind')], {
    ratePct: 0.1,
  });
  add('detect', '마력 탐지', 5, deck, 'lens', '덱의 사용 효과 카드 1장을 손패로', [
    pick('deck', 'hand', 1, 'active'),
  ]);
  add('fate', '운명 조작', 3, deck, 'eye', '덱을 섞고 1장 드로우', [e('shuffle'), e('draw')], { damage: 5 });
  add('scan', '연속 탐색', 5, deck, 'lens', '덱 위 최대 5장 중 첫 재화를 손패로, 앞선 카드는 버림', [
    e('scan', 5),
  ]);
  add('recover', '회수', 4, rec, 'arrows', '버린 더미 1장을 손패로', [pick('discard', 'hand')]);
  add(
    'memory',
    '기억의 조각',
    3,
    rec,
    'shard',
    '버린 더미에서 무작위 1장을 손패로',
    [e('random', 1, { zone: 'discard', action: 'hand' })],
    { damage: 10 },
  );
  add('restore', '복원', 3, rec, 'arrows', '버린 더미 1장을 덱 맨 위로', [pick('discard', 'deck')], {
    damage: 15,
  });
  add('cycle', '순환', 4, rec, 'vortex', '버린 더미 무작위 2장을 덱에 섞고 1장 드로우', [
    e('random', 2, { zone: 'discard', action: 'deck' }),
    e('shuffle'),
    e('draw'),
  ]);
  add(
    'regain',
    '재생',
    5,
    rec,
    'leaf',
    '버린 재화 1장을 손패로 · 골드 +1',
    [pick('discard', 'hand', 1, 'money'), e('gold')],
    {},
    ['재화'],
  );
  add(
    'invest',
    '미래의 투자',
    4,
    rec,
    'coins',
    '골드 +1 · 이번 라운드 구매한 버린 카드 1장을 덱 맨 위로',
    [e('gold'), pick('discard', 'deck', 1, 'bought')],
    { damage: 10 },
    ['재화'],
  );
  add('purify', '정화', 4, rem, 'spark', '손패 1장 영구 제거', [pick('hand', 'remove')]);
  add('forget', '망각', 4, rem, 'eye', '버린 더미 1장 영구 제거', [pick('discard', 'remove')]);
  add(
    'sacrifice',
    '희생',
    3,
    rem,
    'flame',
    '손패의 순수 강화 카드 1장 영구 제거 · 골드 +2',
    [pick('hand', 'remove', 1, 'pure'), e('gold', 2)],
    {},
    ['재화'],
  );
  add('alchemy', '연금술', 5, rem, 'potion', '손패 1장 제거 · 그 가격 +1골드 이하인 상점 카드 1장 무료 구매', [
    pick('hand', 'alchemy'),
  ]);
  add(
    'salvage',
    '분해',
    4,
    rem,
    'tools',
    '손패 1장을 제거하고 가격의 절반 획득',
    [pick('hand', 'salvage')],
    { damage: 10 },
    ['재화'],
  );
  add('forge', '제련', 6, rem, 'tools', '손패의 동전 1장을 은화로 변환', [pick('hand', 'forge', 1, 'coin')], {
    damage: 15,
  });
  add('prophecy', '예언', 3, next, 'eye', '다음 라운드 1장 추가 드로우', [e('next', 1, { key: 'draw' })]);
  add('savings', '저축', 3, next, 'coins', '다음 라운드 골드 +2', [e('next', 2, { key: 'gold' })], {}, [
    '재화',
  ]);
  add('reserve', '비축', 4, next, 'chest', '손패 1장을 다음 라운드까지 보관', [pick('hand', 'reserve')], {
    damage: 10,
  });
  add(
    'longinvest',
    '장기 투자',
    4,
    next,
    'coins',
    '골드 +1 · 다음 라운드 골드 +2',
    [e('gold'), e('next', 2, { key: 'gold' })],
    {},
    ['재화'],
  );
  add('study', '선행 학습', 5, next, 'book', '다음 라운드 2장 추가 드로우', [e('next', 2, { key: 'draw' })]);
  add('preorder', '예약 구매', 4, next, 'chest', '다음 라운드 첫 구매 2골드 할인', [
    e('next', 2, { key: 'discount' }),
  ]);
  add(
    'lucky',
    '행운의 동전',
    3,
    cond,
    'coins',
    '골드 +1 · 50% 확률로 추가 +2골드',
    [e('gold'), e('gold', 2, { chance: 0.5 })],
    {},
    ['재화'],
  );
  add('ledger', '보급 장부', 5, cond, 'book', '손패의 재화 카드 1장당 1장 드로우', [
    e('draw', 1, { factor: 'money' }),
  ]);
  add('grant', '장비 보조금', 3, cond, 'chest', '손패의 순수 강화 카드 1장당 골드 +1', [
    e('gold', 1, { factor: 'pure' }),
  ], {}, ['재화']);
  add(
    'appraise',
    '무기 감정사',
    4,
    cond,
    'lens',
    '손패의 순수 강화 카드당 골드 +1',
    [e('gold', 1, { factor: 'pure' })],
    { damage: 5 },
    ['재화'],
  );
  add('insight', '학자의 통찰', 4, cond, 'book', '사용한 다른 드로우 카드당 1장 드로우 (최대 3장)', [
    e('draw', 1, { factor: 'playedDraw', cap: 3 }),
  ]);
  add(
    'minimal',
    '무소유',
    4,
    cond,
    'leaf',
    '보유 카드 14장 이하 골드 +3, 초과 시 +1',
    [e('gold', 3, { if: 'smallOwned', otherwise: 1 })],
    {},
    ['재화'],
  );
  add(
    'collector',
    '수집가',
    5,
    cond,
    'chest',
    '보유 카드 20장 이상 골드 +4, 미만 시 +2',
    [e('gold', 4, { if: 'largeOwned', otherwise: 2 })],
    {},
    ['재화'],
  );
  add(
    'tactics',
    '전술 교본',
    4,
    cond,
    'book',
    '손패의 순수 강화 카드당 이번 웨이브 공격력 +10%',
    [e('buff', 0.1, { key: 'damagePct', factor: 'pure' })],
    { damage: 10 },
  );
  add('capital', '자본력', 5, cond, 'coins', '3골드 이상 보유 시 2장 드로우', [e('draw', 2, { if: 'rich' })]);
  add('recycle', '재활용', 3, cond, 'arrows', '손패 2장 이하 2장 드로우, 초과 시 1장', [
    e('draw', 2, { if: 'smallHand', otherwise: 1 }),
  ]);
  add(
    'ready',
    '전투 준비',
    4,
    amp,
    'sword',
    '이번 웨이브 공격력 +25%',
    [e('buff', 0.25, { key: 'damagePct' })],
    { damage: 10 },
  );
  add('surge', '마력 폭주', 5, amp, 'crystal', '이번 웨이브 투사체 +1', [e('buff', 1, { key: 'shots' })], {
    damage: 10,
  });
  add(
    'haste',
    '시간 가속',
    4,
    amp,
    'clock',
    '이번 웨이브 공격속도 +40%',
    [e('buff', 0.4, { key: 'ratePct' })],
    { ratePct: 0.05 },
  );
  add('focus', '전투 집중', 4, amp, 'scope', '1장 드로우 · 이번 웨이브 공격력 +15%', [
    e('draw'),
    e('buff', 0.15, { key: 'damagePct' }),
  ]);
  add('capacitor', '황금 축전기', 4, amp, 'bolt', '전투 시작 시 남은 1골드당 이번 웨이브 공격력 +10', [
    e('buff', 10, { key: 'damagePerGold' }),
  ]);
  add('convert', '마력 변환', 4, amp, 'vortex', '손패 1장 버리고 이번 웨이브 공격력 +30%', [
    pick('hand', 'discard'),
    e('buff', 0.3, { key: 'damagePct' }),
  ]);
  add(
    'overload',
    '과잉 충전',
    5,
    amp,
    'bolt',
    '최대 3골드 소비 · 골드당 이번 웨이브 공격력 +15%',
    [e('spend', 3, { key: 'damagePct', factor: '.15' })],
    { damage: 10 },
  );
  add(
    'echo',
    '메아리',
    6,
    amp,
    'vortex',
    '다음 복제 카드 이외의 사용 효과를 한 번 더 발동',
    [e('echo')],
    {},
    ['복제'],
  );
  const boosts: [string, string, number, string, string, number][] = [
    ['sword', '강철 검', 3, 'sword', 'damage', 25],
    ['ring', '신속의 반지', 3, 'ring', 'ratePct', 0.2],
    ['giant', '거대화', 3, 'orb', 'sizePct', 0.2],
    ['accel', '가속', 2, 'bolt', 'shotSpeedPct', 0.2],
    ['repulse', '반발 코일', 4, 'arrows', 'knockback', 4],
    ['longshot', '장거리 사격', 3, 'scope', 'rangePct', 0.2],
    ['critical', '집중', 4, 'eye', 'crit', 0.1],
  ];
  boosts.forEach(([id, name, price, icon, k, n]) => add(id, name, price, stat, icon, '', [], { [k]: n }));
  const forms: [string, string, number, string, string | Values][] = [
    ['multi', '다중 발사', 5, 'multi', 'shots'],
    ['pierce', '관통', 4, 'spear', 'pierce'],
    ['home', '유도', 4, 'scope', 'home'],
    ['blast', '폭발', 5, 'blast', 'blast'],
    ['split', '분열', 5, 'multi', 'split'],
    ['bounce', '반사', 3, 'arrows', 'bounce'],
    ['back', '회귀', 4, 'wing', 'back'],
    ['radial', '전방위 발사', 6, 'spark', { radial: 1, shots: 4 }],
    ['fire', '화염', 4, 'flame', 'fire'],
    ['poison', '독', 4, 'potion', 'poison'],
    ['ice', '냉기', 4, 'ice', 'ice'],
    ['laser', '레이저', 6, 'laser', 'laser'],
    ['saw', '톱날', 5, 'saw', 'saw'],
    ['chain', '연쇄 번개', 6, 'bolt', 'chain'],
  ];
  forms.forEach(([id, name, price, icon, effect]) =>
    add(id, name, price, mod, icon, '', [], typeof effect === 'string' ? { [effect]: 1 } : effect));
  add('repair', '수리 도구', 4, '방어 지원', 'tools', '코어 체력 30 회복', [e('repair', 30)]);
  Object.values(cards)
    .filter((c) => c.use.some((x) => ['draw', 'fill', 'redrawHand'].includes(x.op) || x.action === 'redraw'))
    .forEach((c) => c.tags.push('드로우'));
  export const modDetails: Record<string, string> = {
    shots: '장당 투사체 1발 추가',
    pierce: '장당 추가 관통 1회',
    home: '장당 유도 회전 속도 증가',
    blast: '장당 폭발 반경과 위력 증가',
    split: '명중 시 진행 방향의 좌우 90°로 분열 · 장당 갈래 수 증가',
    bounce: '장당 벽 반사 1회',
    back: '귀환하며 재타격 · 장당 귀환 피해 증가',
    radial: '장당 투사체 +4 · 정면 한 발을 기준으로 모든 탄을 360°에 균등하게 동시 발사',
    fire: '장당 화상 피해 증가',
    poison: '장당 중독 피해 증가',
    ice: '장당 둔화 강도 증가',
    laser: '레이저로 변형 · 장당 광선 피해 증가',
    saw: '적이 없어도 톱날 자동 발사 · 분열 시 안쪽과 바깥쪽 궤도로 회전 · 중첩 시 회전 속도 증가',
    chain: '연쇄 번개로 변형 · 장당 연쇄 대상 증가',
  };
}
