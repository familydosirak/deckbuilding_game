"use strict";
var Rift;
(function (Rift) {
    Rift.activeZones = ['deck', 'hand', 'used', 'discard'];
    Rift.zoneNames = {
        deck: '드로우 덱',
        hand: '손패',
        used: '사용 영역',
        discard: '버린 더미',
        removed: '영구 제거',
    };
    Rift.config = {
        rounds: 40,
        combatPace: 1.7,
        sawOrbitRadius: 80,
        handSize: 5,
        coreHp: 300,
        respawn: 5,
        invulnerability: 0.8,
        world: { w: 1000, h: 500 },
        startDeck: { coin: 7, mana: 3 },
        base: {
            maxHp: 100,
            speed: 84,
            damage: 60,
            rate: 2.08,
            range: 220,
            shotSpeed: 165,
            knockback: 8,
            size: 4,
            shots: 1,
            crit: 0,
            critDamage: 1.8,
            resist: 0,
            regen: 0,
        },
        caps: {
            crit: 0.9,
            resist: 0.8,
            slow: 0.78,
            projectiles: 420,
            particles: 650,
            chains: 32,
            branches: 16,
            raysPerShot: 64,
            raySteps: 600,
        },
        wave: {
            firstCount: 48,
            growth: 4,
            baseMultiplier: 1.5,
            countMultiplier: { min: 0.5, max: 20, step: 0.25 },
            squadSize: 4,
            firstDuration: 92,
            durationGrowth: 1.1,
            firstBossRound: 10,
            bossEvery: 10,
            healthGrowth: 0.064,
            damageGrowth: 0.04,
        },
        shopPool: null,
        shop: { fixed: ['coin', 'silver', 'gold', 'mana', 'sword'], randomSlots: 5, rerollCost: 1 },
        clearTime: 3,
    };
    Rift.enemies = {
        grunt: {
            name: '공허 잠복자',
            role: '일반형',
            hp: 210,
            radius: 10,
            speed: 22.05,
            dmg: 3,
            color: '#e78bdb',
            icon: 'grunt',
        },
        runner: {
            name: '전류 질주자',
            role: '고속형',
            hp: 120,
            radius: 10,
            speed: 40.95,
            dmg: 2,
            color: '#fbb366',
            icon: 'runner',
        },
        armor: {
            name: '장갑 파수꾼',
            role: '중장갑형',
            hp: 760,
            radius: 15,
            speed: 13.65,
            dmg: 6,
            color: '#9f91f6',
            icon: 'armor',
        },
        swarm: { name: '파편 군집', role: '물량형', hp: 90, radius: 7, speed: 29.4, dmg: 1.6, color: '#92d78e', icon: 'swarm' },
        hunter: {
            name: '위상 추적자',
            role: '추적형',
            hp: 290,
            radius: 10,
            speed: 49.35,
            dmg: 8,
            color: '#f291aa',
            icon: 'hunter',
        },
        boss: { name: '균열 군주', role: '보스', hp: 3700, radius: 21, speed: 12.6, dmg: 12, color: '#ff496e', icon: 'boss' },
        lancer: { name: '섬광 돌격충', role: '돌진형', hp: 320, radius: 10, speed: 31, dmg: 4.5, color: '#ffcb76', icon: 'lancer' },
        bastion: { name: '철갑 공성수', role: '공성형 · 넉백 저항', hp: 1400, radius: 19, speed: 14, dmg: 11, color: '#8cbbf6', icon: 'bastion' },
        spore: { name: '심연 포자체', role: '재생형', hp: 630, radius: 13, speed: 23, dmg: 5.5, color: '#91f4c4', icon: 'spore' },
    };
    Rift.waveBands = [
        { from: 1, weights: { grunt: 0.43, runner: 0.19, swarm: 0.38 } },
        { from: 3, weights: { grunt: 0.32, runner: 0.18, swarm: 0.41, armor: 0.09 } },
        { from: 5, weights: { grunt: 0.28, runner: 0.15, armor: 0.10, swarm: 0.42, hunter: 0.05 } },
        { from: 11, weights: { grunt: 0.21, runner: 0.14, armor: 0.14, swarm: 0.41, hunter: 0.10 } },
        { from: 21, weights: { grunt: 0.17, runner: 0.13, armor: 0.14, swarm: 0.31, hunter: 0.10, lancer: 0.15 } },
        { from: 26, weights: { grunt: 0.14, runner: 0.10, armor: 0.12, swarm: 0.29, hunter: 0.10, lancer: 0.16, bastion: 0.09 } },
        { from: 31, weights: { grunt: 0.10, runner: 0.09, armor: 0.10, swarm: 0.22, hunter: 0.10, lancer: 0.17, bastion: 0.10, spore: 0.12 } },
        { from: 36, weights: { grunt: 0.08, runner: 0.06, armor: 0.07, swarm: 0.18, hunter: 0.10, lancer: 0.19, bastion: 0.15, spore: 0.17 } },
    ];
    function shuffled(values, rng = Math.random) {
        const a = [...values];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }
    Rift.shuffled = shuffled;
    function waveCounts(round, countMultiplier = 1) {
        const w = Rift.config.wave;
        const bosses = round >= w.firstBossRound && (round - w.firstBossRound) % w.bossEvery === 0 ? 1 : 0;
        const fullCount = Math.round((w.firstCount + w.growth * (round - 1) + bosses) * w.baseMultiplier);
        const base = round <= 20 ? Math.round(fullCount * 0.75) : fullCount;
        return { bosses, total: Math.max(bosses, Math.round(base * countMultiplier)) };
    }
    Rift.waveCounts = waveCounts;
    function schedule(round, rng = Math.random, countMultiplier = 1) {
        const w = Rift.config.wave, counts = waveCounts(round, countMultiplier), total = counts.total - counts.bosses, types = [];
        const band = Rift.waveBands.filter((b) => b.from <= round).slice(-1)[0];
        for (const [type, weight] of Object.entries(band.weights))
            for (let i = 0; i < Math.floor(total * weight); i++)
                types.push(type);
        while (types.length < total)
            types.push('grunt');
        const seq = shuffled(types, rng);
        // Small squads enter together. Scheduled reinforcements keep the wave alive.
        const span = Math.min(116, w.firstDuration + (round - 1) * w.durationGrowth);
        const squadOffset = (i) => Math.floor(i / w.squadSize) * w.squadSize + (i % w.squadSize) * 0.23;
        const lastOffset = total > 1 ? squadOffset(total - 1) : 1;
        const result = seq.map((type, i) => ({
            type,
            time: span * (squadOffset(i) / lastOffset),
        }));
        if (counts.bosses)
            result.push({ type: 'boss', time: span });
        return result;
    }
    Rift.schedule = schedule;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    Rift.cards = {};
    Rift.statLabels = {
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
        multiDamage: '발당 피해',
        pierce: '관통',
        home: '유도',
        blast: '폭발',
        split: '분열',
        bounce: '반사',
        back: '부메랑',
        radial: '전방위 발사',
        ice: '둔화',
        laser: '레이저',
        saw: '회전',
        chain: '연쇄 번개',
        damagePct: '공격력',
    };
    function multishotDamageFactor(stacks) {
        return 0.8 ** stacks;
    }
    Rift.multishotDamageFactor = multishotDamageFactor;
    function valueText(key, n) {
        if (key === 'radial' || key === 'back')
            return '활성';
        if (key === 'multiDamage')
            return Number(multishotDamageFactor(n).toPrecision(4)) + '배';
        if (key === 'crit')
            return '+' + Math.round(n * 100) + '%p';
        return key.endsWith('Pct') || key === 'resist'
            ? '+' + Math.round(n * 100) + '%'
            : '+' + n;
    }
    Rift.valueText = valueText;
    const e = (op, n = 1, extra = {}) => ({ op, n, ...extra });
    const pick = (zone, action, n = 1, filter = 'all', limit = 0) => e('select', n, { zone, action, filter, limit });
    function add(id, name, cost, category, icon, usage, use, held = {}, tags = []) {
        const passive = Object.entries(held)
            .map(([k, v]) => Rift.statLabels[k] + ' ' + valueText(k, v))
            .join(' · ');
        Rift.cards[id] = {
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
    add('coin', '동전', 1, '시작', 'copper', '골드 +1', [e('gold')], {}, ['재화']);
    add('mana', '기본 마력', 2, '시작', 'crystal', '', [], { damage: 10 });
    add('silver', '은화', 3, '경제', 'silver', '골드 +2', [e('gold', 2)], {}, ['재화']);
    add('gold', '금화', 6, '경제', 'coins', '골드 +3', [e('gold', 3)], {}, ['재화']);
    const hand = '손패 조작', deck = '덱 탐색', rec = '회수', rem = '덱 압축', next = '예약', cond = '조건부', amp = '전투 강화', stat = '능력 강화', mod = '공격 변형';
    add('flow', '마력 순환', 3, hand, 'vortex', '1장 드로우', [e('draw')], { ratePct: 0.05 });
    add('wisdom', '지혜의 서', 4, hand, 'book', '2장 드로우', [e('draw', 2)], { crit: 0.1 });
    add('research', '심층 연구', 6, hand, 'lens', '3장 드로우', [e('draw', 3)], { ratePct: 0.1 });
    add('exchange', '교환', 3, hand, 'arrows', '손패 1장 버리고 2장 드로우', [
        pick('hand', 'discard'),
        e('draw', 2),
    ]);
    add('meditate', '집중 명상', 2, hand, 'crystal', '손패 1장 버리고 1장 드로우', [pick('hand', 'discard'), e('draw')], { damage: 10 });
    add('refit', '재정비', 4, hand, 'arrows', '손패 최대 3장을 버리고 같은 수 드로우', [
        pick('hand', 'redraw', 3),
    ], { crit: 0.1 });
    add('redraw', '전면 교체', 4, hand, 'vortex', '남은 손패를 모두 버리고 버린 수만큼 드로우', [e('redrawHand')], { crit: 0.1 });
    add('library', '대도서관', 6, hand, 'book', '손패가 5장이 될 때까지 드로우', [e('fill', 5)], { damage: 10 });
    add('greed', '탐욕의 서', 5, hand, 'book', '2장 드로우 · 골드 +1', [e('draw', 2), e('gold')], { damage: 10 }, ['재화']);
    add('discern', '분별', 3, hand, 'lens', '2장 드로우 후 손패 1장 버리기', [e('draw', 2), pick('hand', 'discard')], { sizePct: 0.05 });
    add('foresight', '예지', 3, deck, 'eye', '덱 위 3장을 원하는 순서로 배치', [pick('deck', 'order', 3, 'all', 3)], { damage: 10 });
    add('search', '탐색', 4, deck, 'lens', '덱 위 3장 중 1장을 손패로', [pick('deck', 'hand', 1, 'all', 3)], { crit: 0.1 });
    add('treasure', '보물 탐지', 4, deck, 'coins', '덱의 무작위 재화 카드 1장을 손패로 · 골드 +1', [
        e('random', 1, { zone: 'deck', action: 'hand', filter: 'money' }),
        e('gold'),
    ], { ratePct: 0.1 }, ['재화']);
    add('record', '기록의 서', 4, deck, 'book', '덱 위 3장 중 1장 버리기', [pick('deck', 'discard', 1, 'all', 3)], { damage: 15 });
    add('reverse', '시간 역행', 3, deck, 'clock', '다음에 사용하는 카드는 효과 처리 후 덱 맨 위로', [e('rewind')], {
        ratePct: 0.1,
    });
    add('detect', '마력 탐지', 5, deck, 'lens', '덱의 사용 효과 카드 1장을 손패로', [
        pick('deck', 'hand', 1, 'active'),
    ], { damage: 10 });
    add('fate', '운명 조작', 3, deck, 'eye', '덱을 섞고 1장 드로우', [e('shuffle'), e('draw')], { damage: 5 });
    add('scan', '연속 탐색', 5, deck, 'lens', '덱 위 최대 5장 중 첫 재화를 손패로, 앞선 카드는 버림', [
        e('scan', 5),
    ], { rangePct: 0.1 });
    add('recover', '회수', 4, rec, 'arrows', '버린 더미 1장을 손패로', [pick('discard', 'hand')], { damage: 10 });
    add('memory', '기억의 조각', 3, rec, 'shard', '버린 더미에서 무작위 1장을 손패로', [e('random', 1, { zone: 'discard', action: 'hand' })], { damage: 10 });
    add('restore', '복원', 3, rec, 'arrows', '버린 더미 1장을 덱 맨 위로', [pick('discard', 'deck')], {
        damage: 15,
    });
    add('cycle', '순환', 4, rec, 'vortex', '버린 더미 무작위 2장을 덱에 섞고 1장 드로우', [
        e('random', 2, { zone: 'discard', action: 'deck' }),
        e('shuffle'),
        e('draw'),
    ], { damage: 10 });
    add('regain', '재생', 5, rec, 'leaf', '버린 재화 1장을 손패로 · 골드 +1', [pick('discard', 'hand', 1, 'money'), e('gold')], { crit: 0.1 }, ['재화']);
    add('invest', '미래의 투자', 4, rec, 'coins', '골드 +1 · 이번 라운드 구매한 버린 카드 1장을 덱 맨 위로', [e('gold'), pick('discard', 'deck', 1, 'bought')], { damage: 10 }, ['재화']);
    add('purify', '정화', 4, rem, 'spark', '손패 1장 영구 제거', [pick('hand', 'remove')], { rangePct: 0.1 });
    add('forget', '망각', 4, rem, 'eye', '버린 더미 1장 영구 제거', [pick('discard', 'remove')], { rangePct: 0.1 });
    add('sacrifice', '희생', 3, rem, 'flame', '손패에 순수 강화 카드가 있어야 사용 가능 · 1장을 영구 제거하고 골드 +2', [pick('hand', 'sacrifice', 1, 'pure')], {}, ['재화']);
    add('alchemy', '연금술', 4, rem, 'potion', '손패 1장 제거 · 그 가격 +1골드 이하인 상점 카드 1장 무료 구매', [
        pick('hand', 'alchemy'),
    ], { damage: 10 });
    add('salvage', '분해', 4, rem, 'tools', '손패 1장을 제거하고 가격의 절반 획득', [pick('hand', 'salvage')], { damage: 10 }, ['재화']);
    add('forge', '재련', 6, rem, 'tools', '손패의 동전 또는 은화 1장을 선택해 동전은 은화로, 은화는 금화로 변환', [pick('hand', 'forge', 1, 'forgeable')], {
        damage: 15,
    });
    add('prophecy', '예언', 3, next, 'eye', '다음 라운드 1장 추가 드로우', [e('next', 1, { key: 'draw' })]);
    add('savings', '저축', 3, next, 'coins', '다음 라운드 골드 +2', [e('next', 2, { key: 'gold' })], {}, [
        '재화',
    ]);
    add('longinvest', '장기 투자', 4, next, 'coins', '골드 +1 · 다음 라운드 골드 +2', [e('gold'), e('next', 2, { key: 'gold' })], { ratePct: 0.1 }, ['재화']);
    add('study', '선행 학습', 4, next, 'book', '다음 라운드 2장 추가 드로우', [e('next', 2, { key: 'draw' })], { damage: 10 });
    add('lucky', '행운의 동전', 3, cond, 'coins', '골드 +1 · 50% 확률로 추가 +2골드', [e('gold'), e('gold', 2, { chance: 0.5 })], {}, ['재화']);
    add('ledger', '보급 장부', 5, cond, 'book', '손패의 순수 강화 카드 1장당 1장 드로우', [
        e('draw', 1, { factor: 'pure' }),
    ], { damage: 10 });
    add('grant', '장비 보조금', 3, cond, 'chest', '손패의 순수 강화 카드 1장당 골드 +1', [
        e('gold', 1, { factor: 'pure' }),
    ], {}, ['재화']);
    add('appraise', '무기 감정사', 4, cond, 'lens', '손패의 순수 강화 카드당 골드 +1', [e('gold', 1, { factor: 'pure' })], { damage: 5 }, ['재화']);
    add('insight', '학자의 통찰', 4, cond, 'book', '사용한 다른 드로우 카드당 1장 드로우 (최대 3장)', [
        e('draw', 1, { factor: 'playedDraw', cap: 3 }),
    ], { ratePct: 0.1 });
    add('minimal', '무소유', 4, cond, 'leaf', '드로우 덱에 남은 카드가 7장 이하면 골드 +3, 8장 이상이면 +1', [e('gold', 3, { if: 'smallDeck', otherwise: 1 })], { ratePct: 0.1 }, ['재화']);
    add('collector', '수집가', 5, cond, 'chest', '보유 카드 20장 이상 골드 +4, 미만 시 +2', [e('gold', 4, { if: 'largeOwned', otherwise: 2 })], { damage: 10 }, ['재화']);
    add('tactics', '전술 교본', 4, cond, 'book', '손패의 순수 강화 카드당 이번 웨이브 공격력 +10%', [e('buff', 0.1, { key: 'damagePct', factor: 'pure' })], { damage: 10 });
    add('capital', '자본력', 5, cond, 'coins', '3골드 이상 보유 시 2장 드로우', [e('draw', 2, { if: 'rich' })], { damage: 10 });
    add('recycle', '재활용', 3, cond, 'arrows', '손패 2장 이하 2장 드로우, 초과 시 1장', [
        e('draw', 2, { if: 'smallHand', otherwise: 1 }),
    ]);
    add('ready', '전투 준비', 4, amp, 'sword', '이번 웨이브 공격력 +25%', [e('buff', 0.25, { key: 'damagePct' })], { damage: 10 });
    add('surge', '마력 폭주', 5, amp, 'crystal', '이번 웨이브 투사체 +1', [e('buff', 1, { key: 'shots' })], {
        damage: 10,
    });
    add('haste', '시간 가속', 4, amp, 'clock', '이번 웨이브 공격속도 +40%', [e('buff', 0.4, { key: 'ratePct' })], { ratePct: 0.05 });
    add('focus', '전투 집중', 4, amp, 'scope', '1장 드로우 · 이번 웨이브 공격력 +15%', [
        e('draw'),
        e('buff', 0.15, { key: 'damagePct' }),
    ], { rangePct: 0.1 });
    add('capacitor', '황금 축전기', 4, amp, 'bolt', '전투 시작 시 남은 1골드당 이번 웨이브 공격력 +10', [
        e('buff', 10, { key: 'damagePerGold' }),
    ], { damage: 10 });
    add('convert', '마력 변환', 4, amp, 'vortex', '손패 1장 버리고 이번 웨이브 공격력 +30%', [
        pick('hand', 'discard'),
        e('buff', 0.3, { key: 'damagePct' }),
    ], { rangePct: 0.1 });
    add('overload', '과잉 충전', 5, amp, 'bolt', '최대 3골드 소비 · 골드당 이번 웨이브 공격력 +15%', [e('spend', 3, { key: 'damagePct', factor: '.15' })], { damage: 10 });
    add('echo', '메아리', 6, amp, 'vortex', '다음 복제 카드 이외의 사용 효과를 한 번 더 발동', [e('echo')], { ratePct: 0.1 }, ['복제']);
    const boosts = [
        ['sword', '강철 검', 5, 'sword', 'damage', 25],
        ['ring', '신속의 반지', 3, 'ring', 'ratePct', 0.2],
        ['giant', '거대화', 3, 'orb', 'sizePct', 0.2],
        ['accel', '가속', 2, 'bolt', 'shotSpeedPct', 0.2],
        ['repulse', '반발 코일', 4, 'arrows', 'knockback', 4],
        ['longshot', '장거리 사격', 3, 'scope', 'rangePct', 0.2],
        ['critical', '집중', 4, 'eye', 'crit', 0.2],
    ];
    boosts.forEach(([id, name, price, icon, k, n]) => add(id, name, price, stat, icon, '', [], { [k]: n }));
    const forms = [
        ['multi', '다중 발사', 5, 'multi', { multiDamage: 1, shots: 1 }],
        ['pierce', '관통', 4, 'spear', 'pierce'],
        ['home', '유도', 4, 'scope', 'home'],
        ['blast', '폭발', 5, 'blast', 'blast'],
        ['split', '분열', 5, 'multi', 'split'],
        ['bounce', '반사', 3, 'arrows', 'bounce'],
        ['back', '부메랑', 4, 'wing', 'back'],
        ['radial', '전방위 발사', 6, 'spark', { radial: 1, shots: 4 }],
        ['ice', '냉기', 4, 'ice', 'ice'],
        ['laser', '레이저', 6, 'laser', { laser: 1, rangePct: 0.5 }],
        ['saw', '톱날', 5, 'saw', { saw: 1, ratePct: 0.5 }],
        ['chain', '연쇄 번개', 6, 'bolt', 'chain'],
    ];
    forms.forEach(([id, name, price, icon, effect]) => add(id, name, price, mod, icon, '', [], typeof effect === 'string' ? { [effect]: 1 } : effect));
    Object.values(Rift.cards)
        .filter((c) => c.use.some((x) => ['draw', 'fill', 'redrawHand'].includes(x.op) || x.action === 'redraw'))
        .forEach((c) => c.tags.push('드로우'));
    Rift.modDetails = {
        multiDamage: '다중 발사 1장마다 투사체 +1 · 발당 피해는 1장 0.8배, 2장 0.64배로 중첩',
        pierce: '장당 추가 관통 1회',
        home: '장당 유도 회전 속도 증가',
        blast: '장당 폭발 반경과 위력 증가',
        split: '명중 시 진행 방향의 좌우 90°로 분열 · 장당 갈래 수 증가',
        bounce: '장당 벽 반사 1회',
        back: '남은 관통이 없으면 명중 즉시 귀환 · 그 외에는 사거리 끝에서 귀환 · 귀환 피해는 전진 피해의 50%',
        radial: '장당 투사체 +4 · 정면 한 발을 기준으로 모든 탄을 360°에 균등하게 동시 발사',
        ice: '장당 둔화 강도 증가',
        laser: '공격 중 광선 유지 · 공격속도에 맞춰 피해 적용 · 장당 광선 피해 증가 및 사거리 +50%',
        saw: '장당 공격속도 +50% · 적이 없어도 톱날 자동 발사 · 분열 공격은 진행 방향의 좌우 90°로 발사 · 중첩 시 회전 속도 증가',
        chain: '연쇄 번개로 변형 · 장당 연쇄 대상 증가',
    };
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    function owned(p) {
        return Rift.activeZones.flatMap((z) => p.zones[z]);
    }
    Rift.owned = owned;
    function isPureUpgrade(c) {
        return Rift.cards[c.id].tags.includes('순수 강화');
    }
    Rift.isPureUpgrade = isPureUpgrade;
    function buildAttack(p) {
        const held = {};
        const quantities = {};
        for (const instance of owned(p))
            quantities[instance.id] = (quantities[instance.id] || 0) + 1;
        for (const id of Object.keys(quantities).sort()) {
            for (const [stat, amount] of Object.entries(Rift.cards[id].held)) {
                held[stat] = (held[stat] || 0) + amount * quantities[id];
            }
        }
        const m = { ...held };
        for (const [k, v] of Object.entries(p.temp))
            m[k] = (m[k] || 0) + v;
        const v = (k) => m[k] || 0, b = Rift.config.base;
        const form = m.laser ? (m.chain ? '연쇄 광선' : '레이저') : m.chain ? '연쇄 번개' : '투사체';
        return {
            ...b,
            damage: (b.damage + v('damage') + p.gold * v('damagePerGold')) *
                (1 + v('damagePct')) * Rift.multishotDamageFactor(v('multiDamage')),
            rate: b.rate * (1 + v('ratePct')),
            maxHp: b.maxHp + v('maxHp'),
            size: b.size * (1 + v('sizePct')),
            range: b.range * (1 + v('rangePct')),
            shotSpeed: b.shotSpeed * (1 + v('shotSpeedPct')),
            knockback: b.knockback + v('knockback'),
            speed: b.speed * (1 + v('speedPct')),
            shots: b.shots + v('shots'),
            crit: Math.min(Rift.config.caps.crit, b.crit + v('crit')),
            resist: Math.min(Rift.config.caps.resist, b.resist + v('resist')),
            regen: b.regen + v('regen'),
            form: m.saw ? '회전 ' + form : form === '투사체' ? '기본 투사체' : form,
            held,
            mods: m,
        };
    }
    Rift.buildAttack = buildAttack;
    class Game {
        constructor(rng = Math.random) {
            this.phase = 'prep';
            this.round = 1;
            this.core = Rift.config.coreHp;
            this.shop = [];
            this.wave = [];
            this.enemyCountMultiplier = 1;
            this.uid = 0;
            this.choice = null;
            this.resolving = false;
            this.events = [];
            this.outcome = { kills: 0, coreDamage: 0 };
            this.timer = 0;
            this.roundCore = Rift.config.coreHp;
            this.speed = 2;
            this.invincible = false;
            this.rng = rng;
            this.player = {
                zones: { deck: [], hand: [], used: [], discard: [], removed: [] },
                gold: 0,
                hp: 100,
                temp: {},
                pending: {},
                discount: 0,
                echo: 0,
                rewind: 0,
                x: 397,
                y: 305,
                dead: 0,
                immune: 0,
                attack: null,
            };
            this.resolver = new Rift.EffectResolver(this);
            for (const [id, n] of Object.entries(Rift.config.startDeck))
                for (let i = 0; i < n; i++)
                    this.gain(id, 'deck');
            this.shuffleDeck();
            this.beginRound();
        }
        get ready() {
            return this.phase === 'prep' && !this.resolving && !this.choice;
        }
        setEnemyCountMultiplier(value) {
            const { min, max, step } = Rift.config.wave.countMultiplier;
            if (!this.ready || value < min || value > max || !Number.isInteger((value - min) / step))
                return false;
            if (this.enemyCountMultiplier !== value)
                this.wave = Rift.schedule(this.round, this.rng, value);
            this.enemyCountMultiplier = value;
            return true;
        }
        emit(event) {
            this.events.push(event);
        }
        gain(id, z = 'discard', bought = 0) {
            const c = { id, uid: ++this.uid, bought };
            this.player.zones[z].push(c);
            this.rebuild();
            return c;
        }
        move(c, from, to) {
            const src = this.player.zones[from], i = src.indexOf(c);
            if (i < 0)
                return;
            src.splice(i, 1);
            if (to === 'deck')
                this.player.zones.deck.unshift(c);
            else
                this.player.zones[to].push(c);
            this.emit({ type: 'move', from, to, id: c.id, uid: c.uid });
            if (to === 'removed')
                this.rebuild();
        }
        rebuild() {
            const p = this.player, old = p.attack?.maxHp || Rift.config.base.maxHp;
            p.attack = buildAttack(p);
            p.hp = Math.max(0, Math.min(p.attack.maxHp, p.hp + Math.max(0, p.attack.maxHp - old)));
        }
        shuffleDeck() {
            this.player.zones.deck = Rift.shuffled(this.player.zones.deck, this.rng);
            this.emit({ type: 'shuffle' });
        }
        draw(n = 1) {
            const z = this.player.zones;
            for (let i = 0; i < n; i++) {
                if (!z.deck.length) {
                    if (!z.discard.length)
                        break;
                    z.deck = z.discard.splice(0);
                    this.shuffleDeck();
                }
                this.move(z.deck[0], 'deck', 'hand');
            }
        }
        pool() {
            return Object.values(Rift.cards).filter((c) => c.sale &&
                c.weight > 0 &&
                !Rift.config.shop.fixed.includes(c.id) &&
                (!Rift.config.shopPool || Rift.config.shopPool.includes(c.id)));
        }
        roll() {
            const pool = this.pool();
            if (!pool.length)
                return '';
            let r = this.rng() * pool.reduce((a, c) => a + c.weight, 0);
            return (pool.find((c) => (r -= c.weight) < 0) || pool[pool.length - 1]).id;
        }
        refresh() {
            this.shop = [
                ...Rift.config.shop.fixed,
                ...Array.from({ length: Rift.config.shop.randomSlots }, () => this.roll()),
            ];
        }
        get canRerollShop() {
            return this.ready && this.player.gold >= Rift.config.shop.rerollCost && this.pool().length > 0;
        }
        rerollShop() {
            if (!this.canRerollShop)
                return false;
            this.refresh();
            this.player.gold -= Rift.config.shop.rerollCost;
            if (this.player.temp.damagePerGold)
                this.rebuild();
            return true;
        }
        cost(id) {
            return Math.max(0, Rift.cards[id].cost - this.player.discount);
        }
        buy(slot) {
            const id = this.shop[slot];
            if (!this.ready || !id || this.player.gold < this.cost(id))
                return false;
            this.player.gold -= this.cost(id);
            this.player.discount = 0;
            this.collectShopCard(slot);
            return true;
        }
        collectShopCard(slot) {
            const id = this.shop[slot];
            const c = this.gain(id, 'discard', this.round);
            if (slot >= Rift.config.shop.fixed.length)
                this.shop[slot] = this.roll();
            this.emit({ type: 'buy', id, uid: c.uid, from: 'shop' + slot, to: 'discard' });
        }
        canPlay(c) {
            const hand = this.player.zones.hand;
            return this.ready && hand.includes(c) && Rift.cards[c.id].use.length > 0 &&
                (c.id !== 'sacrifice' || hand.some(isPureUpgrade));
        }
        play(uid) {
            const c = this.player.zones.hand.find((x) => x.uid === uid);
            if (!c || !this.canPlay(c))
                return false;
            this.move(c, 'hand', 'used');
            this.resolver.play(c);
            return true;
        }
        beginRound() {
            const p = this.player;
            this.phase = 'prep';
            this.choice = null;
            this.resolving = false;
            this.resolver.reset();
            p.temp = {};
            p.echo = 0;
            this.rebuild();
            p.hp = p.attack.maxHp;
            p.dead = 0;
            p.immune = 0;
            p.gold = p.pending.gold || 0;
            p.discount = p.pending.discount || 0;
            if (Object.values(p.pending).some(Boolean))
                this.emit({ type: 'notice', text: '예약 효과 발동' });
            this.draw(Rift.config.handSize + (p.pending.draw || 0));
            p.pending = {};
            this.refresh();
            this.wave = Rift.schedule(this.round, this.rng, this.enemyCountMultiplier);
            this.roundCore = this.core;
        }
        start() {
            if (!this.ready)
                return false;
            const p = this.player;
            for (const z of ['hand', 'used'])
                for (const c of [...p.zones[z]])
                    this.move(c, z, 'discard');
            if (p.temp.damagePerGold) {
                p.temp.damage = (p.temp.damage || 0) + p.gold * p.temp.damagePerGold;
                delete p.temp.damagePerGold;
                this.rebuild();
            }
            p.gold = 0;
            p.discount = 0;
            p.echo = 0;
            this.roundCore = this.core;
            this.phase = 'battle';
            return true;
        }
        finish(kills) {
            if (this.phase !== 'battle')
                return;
            this.outcome = { kills, coreDamage: Math.max(0, this.roundCore - this.core) };
            this.player.temp = {};
            this.rebuild();
            this.phase = this.round >= Rift.config.rounds ? 'won' : 'clear';
            this.timer = Rift.config.clearTime;
        }
        advance(dt) {
            if (this.phase !== 'clear')
                return;
            this.timer -= dt;
            if (this.timer <= 0) {
                this.round++;
                this.beginRound();
            }
        }
    }
    Rift.Game = Game;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    const forgeUpgrades = { coin: 'silver', silver: 'gold' };
    Rift.choiceTitles = {
        discard: '버릴 카드 선택',
        redraw: '교환할 카드 선택',
        hand: '손패로 가져올 카드',
        deck: '덱 위에 놓을 카드',
        order: '드로우 순서 지정',
        remove: '영구 제거할 카드',
        sacrifice: '영구 제거할 순수 강화 카드',
        alchemy: '제거할 손패 선택',
        alchemyShop: '연금술 · 상점에서 1장 선택',
        forge: '재련할 동전 또는 은화 선택',
        salvage: '분해할 카드 선택',
        spend: '소비할 골드 선택',
    };
    class EffectResolver {
        constructor(g) {
            this.g = g;
            this.queue = [];
            this.playedDraw = new Set();
        }
        reset() {
            this.queue = [];
            this.playedDraw.clear();
        }
        play(source) {
            const p = this.g.player, def = Rift.cards[source.id], copies = def.tags.includes('복제') ? 0 : p.echo;
            if (!def.tags.includes('복제'))
                p.echo = 0;
            const rewind = p.rewind > 0;
            if (rewind)
                p.rewind--;
            if (def.tags.includes('드로우'))
                this.playedDraw.add(source.uid);
            for (let i = 0; i <= copies; i++)
                for (const e of def.use)
                    this.queue.push({ e, source });
            if (rewind)
                this.queue.push({ e: { op: 'returnPlayed', n: 1 }, source });
            this.drain();
        }
        drain() {
            const g = this.g;
            g.resolving = true;
            while (this.queue.length && !g.choice) {
                const next = this.queue.shift();
                this.apply(next.e, next.source);
            }
            g.resolving = !!g.choice;
            g.rebuild();
        }
        eligible(c, filter) {
            if (filter === 'pure')
                return Rift.isPureUpgrade(c);
            return filter === 'money'
                ? Rift.cards[c.id].tags.includes('재화')
                : filter === 'active'
                    ? Rift.cards[c.id].tags.includes('사용 효과')
                    : filter === 'bought'
                        ? c.bought === this.g.round
                        : filter === 'forgeable'
                            ? c.id in forgeUpgrades
                            : true;
        }
        apply(e, source) {
            const g = this.g, p = g.player, z = p.zones;
            let n = e.n;
            if (e.chance !== undefined && g.rng() >= e.chance)
                return;
            if (e.if) {
                const yes = {
                    smallDeck: z.deck.length <= 7,
                    largeOwned: Rift.owned(p).length >= 20,
                    rich: p.gold >= 3,
                    smallHand: z.hand.length <= 2,
                };
                if (!yes[e.if])
                    n = e.otherwise || 0;
            }
            if (e.factor === 'pure')
                n *= z.hand.filter((c) => this.eligible(c, 'pure')).length;
            if (e.factor === 'playedDraw')
                n *= this.playedDraw.size - Number(this.playedDraw.has(source.uid));
            if (e.cap)
                n = Math.min(n, e.cap);
            switch (e.op) {
                case 'gold':
                    p.gold += n;
                    break;
                case 'draw':
                    g.draw(n);
                    break;
                case 'redrawHand': {
                    const hand = z.hand.slice();
                    for (const card of hand)
                        g.move(card, 'hand', 'discard');
                    g.draw(hand.length);
                    break;
                }
                case 'fill':
                    g.draw(Math.max(0, n - z.hand.length));
                    break;
                case 'shuffle':
                    g.shuffleDeck();
                    break;
                case 'buff':
                    p.temp[e.key] = (p.temp[e.key] || 0) + n;
                    break;
                case 'next':
                    p.pending[e.key] = (p.pending[e.key] || 0) + n;
                    break;
                case 'echo':
                    p.echo += n;
                    break;
                case 'rewind':
                    p.rewind += n;
                    break;
                case 'returnPlayed':
                    g.move(source, 'used', 'deck');
                    break;
                case 'scan':
                    for (const c of z.deck.slice(0, n)) {
                        const hit = this.eligible(c, 'money');
                        g.move(c, 'deck', hit ? 'hand' : 'discard');
                        if (hit)
                            break;
                    }
                    break;
                case 'random':
                    for (const c of Rift.shuffled(z[e.zone].filter((c) => this.eligible(c, e.filter)), g.rng).slice(0, n))
                        g.move(c, e.zone, e.action);
                    break;
                case 'spend':
                    if (p.gold > 0)
                        g.choice = { effect: e, source, options: [], eligible: [], min: 0, max: Math.min(n, p.gold) };
                    break;
                case 'select': {
                    const group = z[e.zone].slice(0, e.limit || undefined);
                    const opts = e.zone === 'deck' && !e.limit
                        ? group.sort((a, b) => Rift.cards[a.id].name.localeCompare(Rift.cards[b.id].name) || a.uid - b.uid)
                        : group;
                    const eligible = opts.filter((c) => this.eligible(c, e.filter)).map((c) => c.uid);
                    if (eligible.length) {
                        const max = Math.min(n, eligible.length);
                        g.choice = {
                            effect: e,
                            source,
                            options: opts,
                            eligible,
                            min: e.action === 'redraw' ? 0 : e.action === 'order' ? max : 1,
                            max,
                        };
                    }
                    break;
                }
            }
        }
        choose(ids, amount = 0) {
            const g = this.g, p = g.player, ch = g.choice;
            if (!ch)
                return false;
            const e = ch.effect;
            if (e.op === 'spend') {
                if (!Number.isInteger(amount) || amount < 0 || amount > ch.max)
                    return false;
                p.gold -= amount;
                p.temp[e.key] = (p.temp[e.key] || 0) + amount * Number(e.factor);
            }
            else if (e.op === 'alchemyShop') {
                if (ids.length > 1)
                    return false;
                if (ids.length) {
                    const slot = ids[0], id = g.shop[slot];
                    if (!ch.eligible.includes(slot) || !id || Rift.cards[id].cost > e.n)
                        return false;
                    g.collectShopCard(slot);
                }
            }
            else {
                if (ids.length < ch.min ||
                    ids.length > ch.max ||
                    new Set(ids).size !== ids.length ||
                    ids.some((i) => !ch.eligible.includes(i)))
                    return false;
                const selected = ids.map((i) => ch.options.find((c) => c.uid === i));
                if (e.action === 'alchemy') {
                    const target = selected[0], limit = Rift.cards[target.id].cost + 1;
                    g.move(target, 'hand', 'removed');
                    const slots = g.shop.flatMap((id, slot) => id && Rift.cards[id].cost <= limit ? [slot] : []);
                    if (slots.length) {
                        g.choice = { effect: { op: 'alchemyShop', n: limit }, source: ch.source,
                            options: [], eligible: slots, min: 0, max: 1 };
                        return true;
                    }
                    g.emit({ type: 'notice', text: '현재 상점에 ' + limit + '골드 이하 상품이 없습니다.' });
                }
                else if (e.action === 'order') {
                    p.zones.deck = [...selected, ...p.zones.deck.filter((c) => !ids.includes(c.uid))];
                    g.emit({ type: 'notice', text: '덱 위 순서 변경' });
                }
                else
                    for (const c of selected) {
                        if (e.action === 'forge') {
                            g.move(c, e.zone, 'removed');
                            const upgrade = g.gain(forgeUpgrades[c.id]);
                            g.emit({ type: 'move', id: upgrade.id, uid: upgrade.uid, from: 'removed', to: 'discard' });
                        }
                        else if (['remove', 'salvage', 'sacrifice'].includes(e.action)) {
                            g.move(c, e.zone, 'removed');
                            if (e.action === 'salvage')
                                p.gold += Math.floor(Rift.cards[c.id].cost / 2);
                            if (e.action === 'sacrifice')
                                p.gold += 2;
                        }
                        else
                            g.move(c, e.zone, e.action === 'redraw' ? 'discard' : e.action);
                    }
                if (e.action === 'redraw')
                    g.draw(selected.length);
            }
            g.choice = null;
            this.drain();
            return true;
        }
    }
    Rift.EffectResolver = EffectResolver;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    Rift.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    Rift.clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    class NearGrid {
        constructor() {
            this.cells = new Map();
            this.size = 65;
        }
        rebuild(mobs) {
            this.cells.clear();
            for (const m of mobs) {
                if (m.hp <= 0)
                    continue;
                const k = Math.floor(m.x / this.size) + Math.floor(m.y / this.size) * 100;
                if (!this.cells.has(k))
                    this.cells.set(k, []);
                this.cells.get(k).push(m);
            }
        }
        near(p, r) {
            const result = [];
            const minX = Math.max(0, Math.floor((p.x - r) / this.size)), maxX = Math.floor(Math.min(Rift.config.world.w, p.x + r) / this.size);
            const minY = Math.max(0, Math.floor((p.y - r) / this.size)), maxY = Math.floor(Math.min(Rift.config.world.h, p.y + r) / this.size);
            for (let y = minY; y <= maxY; y++)
                for (let x = minX; x <= maxX; x++) {
                    const cell = this.cells.get(x + y * 100);
                    if (cell)
                        for (const m of cell)
                            if (m.hp > 0 && Rift.dist(p, m) <= r)
                                result.push(m);
                }
            return result;
        }
        closest(p, r, excluded) {
            let best, d = r;
            for (const m of this.near(p, r)) {
                const v = Rift.dist(p, m);
                if (v <= d && !excluded?.has(m.id)) {
                    best = m;
                    d = v;
                }
            }
            return best;
        }
    }
    Rift.NearGrid = NearGrid;
    class Battle {
        constructor(g) {
            this.g = g;
            this.mobs = [];
            this.shots = [];
            this.beams = [];
            this.fx = [];
            this.grid = new NearGrid();
            this.elapsed = 0;
            this.waveElapsed = 0;
            this.next = 0;
            this.kills = 0;
            this.heading = -0.65;
            this.moving = false;
            this.velocity = { x: 0, y: 0 };
            this.coreFlash = 0;
            this.fireCD = 0;
            this.serial = 0;
            this.attackId = 0;
            this.corePos = { x: 500, y: 250 };
            this.preview = false;
            this.engine = new Rift.Weapon(this);
        }
        visual(kind, p, color, r = 10, duration = 0.35, extra = {}) {
            if (this.fx.length >= Rift.config.caps.particles)
                this.fx.shift();
            this.fx.push({
                kind,
                x: p.x,
                y: p.y,
                color,
                r,
                life: duration,
                max: duration,
                seed: Math.random(),
                ...extra,
            });
        }
        spawn(type, pos) {
            const g = this.g, data = Rift.enemies[type], edge = Math.floor(g.rng() * 4), t = 0.12 + g.rng() * 0.76;
            const loc = pos ||
                [
                    { x: 25, y: t * 500 },
                    { x: 975, y: t * 500 },
                    { x: t * 1000, y: 22 },
                    { x: t * 1000, y: 478 },
                ][edge];
            const hp = data.hp * (1 + (g.round - 1) * Rift.config.wave.healthGrowth);
            const m = {
                ...loc,
                type,
                hp,
                max: hp,
                id: ++this.serial,
                r: data.radius,
                hit: 0,
                attackCD: 0,
                pulse: type === 'lancer' ? 1.2 + (this.serial % 5) * 0.45 : 4.5,
                ice: 0,
                pushX: 0,
                pushY: 0,
            };
            this.mobs.push(m);
            this.visual('ring', m, data.color, m.r * 2, 0.35);
            return m;
        }
        damage(m, power, crit = false) {
            if (m.hp <= 0)
                return;
            m.hp -= power;
            m.hit = 0.13;
            if (m.type === 'spore')
                m.pulse = 2;
            this.visual('text', m, crit ? '#ffe777' : '#f2efff', crit ? 17 : 12, 0.52, {
                label: (crit ? '✦ ' : '') + Math.round(power * 10) / 10,
            });
            if (m.hp <= 0) {
                this.kills++;
                this.visual('burst', m, Rift.enemies[m.type].color, m.r * 2.4, 0.35);
            }
        }
        hurtPlayer(n) {
            const g = this.g, p = g.player;
            if (p.dead || p.immune > 0 || g.invincible)
                return;
            p.hp = Math.max(0, p.hp - n * (1 - p.attack.resist));
            p.immune = Rift.config.invulnerability;
            this.visual('burst', p, '#ff8bb7', 18);
            if (p.hp <= 0) {
                this.velocity.x = this.velocity.y = 0;
                this.moving = false;
                p.dead = Rift.config.respawn;
                this.visual('ring', p, '#ff426d', 55, 0.65);
            }
        }
        hurtCore(n) {
            if (this.g.invincible)
                return;
            this.g.core = Math.max(0, this.g.core - n);
            this.coreFlash = 0.25;
            this.visual('ring', this.corePos, '#ff517f', 38);
            if (this.g.core <= 0)
                this.g.phase = 'lost';
        }
        push(m, angle, distance) {
            const impulse = distance * Rift.clamp((10 / m.r) ** 2, 0.2, 1.25);
            m.pushX += Math.cos(angle) * impulse;
            m.pushY += Math.sin(angle) * impulse;
            const limit = Math.max(1, Math.hypot(m.pushX, m.pushY) / (2 * impulse));
            m.pushX /= limit;
            m.pushY /= limit;
        }
        movePlayer(input, dt) {
            const p = this.g.player, v = this.velocity;
            const length = Math.hypot(input.x, input.y);
            const drive = length > 0.02 ? p.attack.speed / Math.max(1, length) : 0;
            const blend = -Math.expm1(-(drive ? 13 : 9) * dt);
            v.x += (input.x * drive - v.x) * blend;
            v.y += (input.y * drive - v.y) * blend;
            if (!drive && Math.hypot(v.x, v.y) < 0.4)
                v.x = v.y = 0;
            const x = p.x + v.x * dt, y = p.y + v.y * dt;
            p.x = Rift.clamp(x, 18, Rift.config.world.w - 18);
            p.y = Rift.clamp(y, 14, Rift.config.world.h - 14);
            if (p.x !== x)
                v.x = 0;
            if (p.y !== y)
                v.y = 0;
            this.moving = v.x !== 0 || v.y !== 0;
            if (this.moving)
                this.heading = Math.atan2(v.y, v.x);
        }
        step(waveSeconds, input = { x: 0, y: 0 }, realSeconds = waveSeconds) {
            const g = this.g, p = g.player;
            if (g.phase !== 'battle' && !this.preview)
                return;
            const dt = waveSeconds * Rift.config.combatPace;
            this.elapsed += realSeconds;
            this.waveElapsed += waveSeconds;
            this.coreFlash = Math.max(0, this.coreFlash - dt);
            if (!this.preview)
                while (this.next < g.wave.length && g.wave[this.next].time <= this.waveElapsed)
                    this.spawn(g.wave[this.next++].type);
            p.immune = Math.max(0, p.immune - realSeconds);
            if (p.dead > 0) {
                p.dead = Math.max(0, p.dead - realSeconds);
                if (!p.dead) {
                    p.x = 455;
                    p.y = 282;
                    p.hp = p.attack.maxHp;
                    p.immune = Rift.config.invulnerability;
                    this.visual('ring', p, '#6fffd8', 45, 0.65);
                }
            }
            else {
                this.movePlayer(input, dt);
                p.hp = Math.min(p.attack.maxHp, p.hp + p.attack.regen * realSeconds);
            }
            const pushBlend = -Math.expm1(-15 * dt);
            for (const m of this.mobs) {
                if (m.hp <= 0)
                    continue;
                const d = Rift.enemies[m.type], target = m.type === 'hunter' && !p.dead ? p : this.corePos;
                m.hit = Math.max(0, m.hit - dt);
                m.ice = Math.max(0, m.ice - dt);
                if (m.pushX || m.pushY) {
                    m.x = Rift.clamp(m.x + m.pushX * pushBlend, m.r, Rift.config.world.w - m.r);
                    m.y = Rift.clamp(m.y + m.pushY * pushBlend, m.r, Rift.config.world.h - m.r);
                    m.pushX *= 1 - pushBlend;
                    m.pushY *= 1 - pushBlend;
                    if (Math.abs(m.pushX) + Math.abs(m.pushY) < 0.03)
                        m.pushX = m.pushY = 0;
                }
                let speed = d.speed;
                if (m.type === 'lancer') {
                    m.pulse -= dt;
                    if (m.pulse <= 0)
                        m.pulse = 3.6;
                    if (m.pulse < 0.55)
                        speed *= 2.6;
                }
                else if (m.type === 'spore') {
                    m.pulse -= dt;
                    if (m.pulse <= 0)
                        m.hp = Math.min(m.max, m.hp + m.max * 0.012 * dt);
                }
                const distance = Rift.dist(m, target), stop = target === p ? 10 : 18;
                if (distance > stop && !this.preview) {
                    const step = Math.min(distance - stop, speed *
                        (m.ice ? 1 - Math.min(Rift.config.caps.slow, 0.22 + 0.1 * (p.attack.mods.ice || 0)) : 1) *
                        dt);
                    m.x += ((target.x - m.x) / distance) * step;
                    m.y += ((target.y - m.y) / distance) * step;
                }
                const dmg = d.dmg * (1 + (g.round - 1) * Rift.config.wave.damageGrowth);
                m.attackCD -= dt;
                if (!this.preview) {
                    if (!p.dead && Rift.dist(m, p) < m.r + 11)
                        this.hurtPlayer(dmg * 2);
                    if (Rift.dist(m, this.corePos) < 24 && m.attackCD <= 0) {
                        this.hurtCore(dmg);
                        m.attackCD = 1.2;
                    }
                    if (m.type === 'boss') {
                        m.pulse -= dt;
                        if (m.pulse <= 0) {
                            m.pulse = 5;
                            this.visual('shock', m, '#ff637e', 100, 0.55);
                            if (Rift.dist(m, p) <= 100)
                                this.hurtPlayer(dmg * 2);
                            if (Rift.dist(m, this.corePos) <= 100)
                                this.hurtCore(dmg);
                        }
                    }
                }
            }
            this.grid.rebuild(this.mobs);
            this.fireCD -= dt;
            if (p.dead)
                this.beams.length = 0;
            else if (this.fireCD <= 0) {
                const target = this.grid.closest(p, p.attack.range);
                if (target || p.attack.mods.saw) {
                    this.engine.fire(target);
                    this.fireCD = 1 / p.attack.rate;
                }
                else
                    this.beams.length = 0;
            }
            this.engine.step(dt);
            this.mobs = this.mobs.filter((m) => m.hp > 0);
            for (const f of this.fx)
                f.life -= dt;
            this.fx = this.fx.filter((f) => f.life > 0);
            if (!this.preview && g.phase === 'battle' && this.next === g.wave.length && !this.mobs.length)
                g.finish(this.kills);
            if (!this.preview && g.phase !== 'battle')
                this.beams.length = 0;
        }
    }
    Rift.Battle = Battle;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    const aim = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    function turn(from, to, limit) {
        const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
        return from + Rift.clamp(diff, -limit, limit);
    }
    class Weapon {
        constructor(b) {
            this.b = b;
        }
        get a() {
            return this.b.g.player.attack;
        }
        fire(target) {
            const b = this.b, p = b.g.player, a = this.a, m = a.mods;
            if (!m.saw)
                b.beams.length = 0;
            if (!target && !m.saw)
                return;
            if (target && (target.x !== p.x || target.y !== p.y))
                b.heading = aim(p, target);
            const root = { id: ++b.attackId, branchesLeft: Rift.config.caps.branches };
            let count = Math.min(Rift.config.caps.raysPerShot, a.shots);
            if (m.radial && (m.saw || !(m.laser || m.chain)))
                count = Math.min(count, Rift.config.caps.projectiles - b.shots.length);
            const axis = m.radial || (target && (!m.saw || m.home)) ? b.heading : -Math.PI / 2;
            if (!m.laser || m.saw)
                b.visual('muzzle', p, '#b5fff8', 12, 0.12);
            for (let i = 0; i < count; i++) {
                const offset = m.radial ? (i * Math.PI * 2) / count : (i - (count - 1) / 2) * 0.105;
                const s = this.shot(p, axis + offset, root, 0, 1);
                if (!s)
                    break;
                this.launch(s, p);
            }
        }
        launch(s, origin) {
            if (!s.orbit && s.kind !== 'bolt')
                this.ray(s, origin);
            else
                this.b.shots.push(s);
        }
        shot(pos, angle, root, depth, power) {
            const b = this.b, a = this.a, m = a.mods;
            if (b.shots.length >= Rift.config.caps.projectiles)
                return;
            const s = {
                x: pos.x,
                y: pos.y,
                a: angle,
                v: a.shotSpeed,
                r: a.size,
                age: 0,
                life: m.back ? Infinity : Math.max(0.65, a.range / a.shotSpeed) * (1.8 + (m.bounce || 0) * 1.8),
                pierce: m.pierce || 0,
                bounce: m.bounce || 0,
                visited: new Set(),
                outboundLeft: a.range,
                returning: false,
                root,
                depth,
                power,
                kind: m.laser ? 'laser' : m.chain ? 'chain' : 'bolt',
            };
            if (m.saw && depth === 0) {
                s.r = a.size * 3;
                const radius = Rift.config.sawOrbitRadius;
                const spin = a.shotSpeed * (1 + 0.25 * (m.saw - 1)) / radius;
                s.v = spin * radius;
                s.orbit = { angle, radius, spin };
                s.life = (2 * Math.PI / spin) * (m.back ? 2 : 1);
                this.moveOrbit(s, 0);
            }
            return s;
        }
        moveOrbit(s, dt) {
            const p = this.b.g.player, o = s.orbit;
            o.angle += o.spin * dt;
            s.x = p.x + Math.cos(o.angle) * o.radius;
            s.y = p.y + Math.sin(o.angle) * o.radius;
            s.a = o.angle + Math.PI / 2;
        }
        beginReturn(s, contact) {
            s.returning = true;
            s.visited.clear();
            s.turnContact = contact;
            s.pierce = this.a.mods.pierce || 0;
            s.life = Infinity;
            s.a = aim(s, this.b.g.player);
        }
        hitTarget(s) {
            if (s.pierce < 0)
                return;
            // A turn inside a hitbox is still the same contact until the shot has left it.
            if (s.turnContact && Rift.dist(s, s.turnContact) > s.r + s.turnContact.r)
                s.turnContact = undefined;
            return this.b.grid.near(s, s.r + 22).find(t => t !== s.turnContact && !s.visited.has(t.id) && Rift.dist(s, t) <= s.r + t.r);
        }
        reflect(s) {
            const { w, h } = Rift.config.world;
            if (s.x <= 0 || s.x >= w) {
                s.a = Math.PI - s.a;
                s.x = 2 * Rift.clamp(s.x, 0, w) - s.x;
            }
            if (s.y <= 0 || s.y >= h) {
                s.a = -s.a;
                s.y = 2 * Rift.clamp(s.y, 0, h) - s.y;
            }
            s.bounce--;
        }
        rayVisual(s, from, to, color, radius, duration, previous, endAnchor = to) {
            const b = this.b;
            if (s.kind === 'laser' && !s.orbit) {
                if (from.x === to.x && from.y === to.y)
                    return previous;
                if (b.beams.length >= Rift.config.caps.particles)
                    return;
                const beam = { from, to: endAnchor, dx: to.x - endAnchor.x, dy: to.y - endAnchor.y,
                    color, radius, previous, continues: false };
                if (this.a.mods.saw)
                    beam.remaining = 1 / this.a.rate;
                if (previous)
                    previous.continues = true;
                b.beams.push(beam);
                return beam;
            }
            else {
                b.visual(s.kind === 'laser' ? 'beam' : 'arc', from, color, radius, duration, { x2: to.x, y2: to.y });
            }
        }
        ray(s, origin) {
            const b = this.b, a = this.a, m = a.mods;
            let budget = m.back ? s.outboundLeft :
                a.range * (1 + 0.12 * (m.shotSpeedPct || 0)) * (1.25 + (m.bounce || 0));
            const stride = m.back ? Math.max(9, (2 * budget + Rift.dist(origin, b.g.player)) / (Rift.config.caps.raySteps - 2)) : 9;
            const hit = s.visited;
            let last = origin;
            let incoming;
            const color = m.laser ? '#fd65de' : '#82eeff';
            const trace = (end = { x: s.x, y: s.y }, anchor = end) => {
                incoming = this.rayVisual(s, last, end, color, s.r, 0.18, incoming, anchor);
                last = end;
            };
            for (let step = 0; budget > 0 && step < Rift.config.caps.raySteps; step++) {
                const d = Math.min(stride, budget);
                budget -= d;
                if (s.returning)
                    s.a = aim(s, b.g.player);
                else if (m.home) {
                    const t = b.grid.closest(s, 110, hit);
                    if (t) {
                        const next = turn(s.a, aim(s, t), 0.02 * m.home);
                        if (Math.abs(next - s.a) > 0.018)
                            trace();
                        s.a = next;
                    }
                }
                s.x += Math.cos(s.a) * d;
                s.y += Math.sin(s.a) * d;
                if (s.x < 0 || s.x > Rift.config.world.w || s.y < 0 || s.y > Rift.config.world.h) {
                    if (s.bounce > 0) {
                        trace({ x: Rift.clamp(s.x, 0, Rift.config.world.w), y: Rift.clamp(s.y, 0, Rift.config.world.h) });
                        this.reflect(s);
                    }
                    else if (!m.back)
                        break;
                }
                const t = this.hitTarget(s);
                if (t) {
                    hit.add(t.id);
                    const splits = m.split && s.depth === 0 && s.root.branchesLeft > 0;
                    const junction = m.laser && (m.chain || splits);
                    if (junction) {
                        trace(t);
                        // Keep the full incoming stroke at a fork, including when piercing or chaining onward.
                        if (splits)
                            incoming = undefined;
                    }
                    this.impact(s, t, junction ? incoming : undefined);
                    if (s.pierce-- <= 0 && !m.back) {
                        if (!junction)
                            trace({ x: s.x, y: s.y }, m.laser ? t : undefined);
                        return;
                    }
                }
                if (m.back && !s.returning && (s.pierce < 0 || budget === 0)) {
                    trace(s.pierce < 0 ? t : undefined);
                    incoming = undefined;
                    this.beginReturn(s, t);
                    budget = Rift.dist(s, b.g.player);
                }
            }
            trace(s.returning && budget === 0 ? b.g.player : undefined);
        }
        step(dt) {
            const b = this.b, a = this.a, m = a.mods, p = b.g.player, existing = b.shots.length;
            if (m.saw && b.beams.length)
                b.beams = b.beams.filter(beam => beam.remaining !== undefined && (beam.remaining -= dt) > 0);
            for (let i = 0; i < existing; i++) {
                const s = b.shots[i];
                s.life -= dt;
                s.age += dt;
                if (s.life <= 0)
                    continue;
                if (m.back && s.orbit && !s.returning && s.age > s.life)
                    this.beginReturn(s);
                if (m.home && !s.returning && !s.orbit) {
                    const target = b.grid.closest(s, a.range * 0.75, s.visited);
                    if (target)
                        s.a = turn(s.a, aim(s, target), dt * (1.25 + m.home));
                }
                let remaining = s.v * dt;
                const stride = remaining / Math.max(1, Math.ceil(remaining / (s.r + 6)));
                while (remaining > 1e-9 && s.life > 0) {
                    const orbiting = s.orbit && !s.returning;
                    const boomerang = m.back && !orbiting;
                    let distance = Math.min(remaining, stride);
                    if (boomerang) {
                        if (s.returning)
                            s.a = aim(s, p);
                        distance = Math.min(distance, s.returning ? Rift.dist(s, p) : s.outboundLeft);
                    }
                    remaining -= distance;
                    if (orbiting) {
                        const { w, h } = Rift.config.world;
                        const inside = s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= h;
                        this.moveOrbit(s, distance / s.v);
                        if (s.bounce > 0 && inside && (s.x < 0 || s.x > w || s.y < 0 || s.y > h)) {
                            s.bounce--;
                            s.visited.clear();
                        }
                    }
                    else {
                        s.x += Math.cos(s.a) * distance;
                        s.y += Math.sin(s.a) * distance;
                        if (boomerang && !s.returning)
                            s.outboundLeft -= distance;
                    }
                    if (!s.orbit && (s.x <= 0 || s.x >= 1000 || s.y <= 0 || s.y >= 500)) {
                        if (s.bounce > 0) {
                            this.reflect(s);
                            s.visited.clear();
                        }
                        else if (!boomerang) {
                            s.life = 0;
                            break;
                        }
                    }
                    const t = this.hitTarget(s);
                    if (t) {
                        s.visited.add(t.id);
                        this.impact(s, t);
                        s.pierce--;
                        if (s.pierce < 0 && !m.back)
                            s.life = 0;
                    }
                    if (m.back) {
                        if (!s.returning && (s.pierce < 0 || (!orbiting && s.outboundLeft < 1e-9)))
                            this.beginReturn(s, t);
                        else if (s.returning && Rift.dist(s, p) < 1e-9)
                            s.life = 0;
                    }
                }
            }
            b.shots = b.shots.filter((s) => s.life > 0);
        }
        applyStatus(t) {
            const m = this.a.mods;
            if (m.ice)
                t.ice = 2;
        }
        impact(s, t, incoming) {
            const b = this.b, a = this.a, m = a.mods;
            const hitPower = s.power * (s.returning ? 0.5 : 1);
            const crit = b.g.rng() < a.crit, power = a.damage *
                hitPower *
                (m.laser ? 1 + 0.2 * m.laser : 1) *
                (crit ? a.critDamage : 1);
            b.damage(t, power, crit);
            if (t.hp > 0)
                b.push(t, s.a, a.knockback * s.power);
            this.applyStatus(t);
            b.visual('hit', t, m.laser ? '#fc88e4' : '#82f6f5', 12, 0.16);
            if (m.blast) {
                const radius = 24 + 11 * m.blast;
                b.visual('boom', t, '#ffa466', radius, 0.3);
                for (const other of b.grid.near(t, radius)) {
                    b.damage(other, power * (0.24 + 0.1 * m.blast));
                    this.applyStatus(other);
                }
            }
            if (m.chain) {
                let cur = t;
                let previous = incoming;
                const seen = new Set([t.id]);
                for (let i = 0; i < Math.min(Rift.config.caps.chains, m.chain + 1); i++) {
                    const to = b.grid.closest(cur, 85 + 8 * m.chain, seen);
                    if (!to)
                        break;
                    seen.add(to.id);
                    previous = this.rayVisual(s, cur, to, '#9beeff', 3, 0.21, previous);
                    b.damage(to, power * 0.72);
                    this.applyStatus(to);
                    cur = to;
                }
            }
            if (m.split && s.depth === 0) {
                const count = Math.min(s.root.branchesLeft, 1 + m.split);
                for (let i = 0; i < count; i++) {
                    const side = i % 2 === 0 ? -1 : 1;
                    const angle = s.a + side * Math.PI / 2;
                    const child = this.shot(t, angle, s.root, 1, hitPower * 0.5);
                    if (!child)
                        break;
                    child.visited.add(t.id);
                    s.root.branchesLeft--;
                    this.launch(child, t);
                }
            }
        }
    }
    Rift.Weapon = Weapon;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    Rift.spriteCache = new Map();
    const actorIcons = new Set(['core', 'player', ...Object.keys(Rift.enemies)]);
    const themes = {
        copper: ['#542a23', '#854731', '#b46845', '#dc9365', '#f9c29a'],
        gold: ['#663126', '#b36729', '#e7a439', '#ffcf57', '#fff1ad'],
        violet: ['#352052', '#693985', '#a366c8', '#d28ef6', '#fde5ff'],
        blue: ['#1d335c', '#36538f', '#5f91ca', '#8acafa', '#def7ff'],
        aqua: ['#183c53', '#24657d', '#409fa7', '#6fe0d2', '#dcfff0'],
        green: ['#273b2e', '#497550', '#74ad6e', '#abe48c', '#e2ffbd'],
        red: ['#522e45', '#91515c', '#d67a72', '#ffa387', '#ffe7b4'],
        silver: ['#30314f', '#5b6282', '#8995b0', '#c5d2e3', '#f6fffd'],
    };
    function palette(id) {
        const c = Rift.cards[id];
        if (!c)
            return 'violet';
        if (c.icon === 'copper')
            return 'copper';
        if (c.icon === 'coins' || c.icon === 'chest')
            return 'gold';
        if (c.icon === 'silver' || c.icon === 'sword' || c.icon === 'tools' || c.icon === 'saw')
            return 'silver';
        if (c.icon === 'flame' || c.icon === 'heart' || c.icon === 'blast')
            return 'red';
        if (c.icon === 'potion' || c.icon === 'leaf' || c.icon === 'arrows' || c.icon === 'vortex')
            return 'green';
        if (c.icon === 'book' || c.icon === 'ice' || c.icon === 'scope')
            return 'blue';
        if (c.category === '능력 강화' || c.icon === 'bolt' || c.icon === 'wing' || c.icon === 'multi')
            return 'aqua';
        return 'violet';
    }
    Rift.palette = palette;
    const textureNames = [
        'copper',
        'coins',
        'silver',
        'crystal',
        'book',
        'vortex',
        'sword',
        'ring',
        'bolt',
        'shield',
        'lens',
        'eye',
        'clock',
        'chest',
        'potion',
        'flame',
        'ice',
        'laser',
        'saw',
        'multi',
        'wing',
        'heart',
        'tools',
        'arrows',
        'blast',
    ];
    const aliases = {
        shard: 'crystal',
        orb: 'crystal',
        leaf: 'wing',
        spark: 'blast',
        spear: 'multi',
    };
    const imageCache = new Map(), artUrls = new Map();
    function itemPath(icon) {
        if (actorIcons.has(icon))
            return './assets/actors/' + icon + '.png';
        const key = aliases[icon] || icon;
        return textureNames.includes(key) ? './assets/items/' + key + '.png' : '';
    }
    function pixelSprite(icon, theme) {
        const key = icon + '-' + theme, existing = Rift.spriteCache.get(key);
        if (existing)
            return existing;
        const c = document.createElement('canvas');
        c.width = c.height = 32;
        const ctx = c.getContext('2d'), p = themes[theme] || themes.violet;
        ctx.strokeStyle = p[2];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(16, 16, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = p[4];
        for (const [x, y, w, h] of [
            [15, 2, 2, 9],
            [15, 22, 2, 9],
            [2, 15, 9, 2],
            [22, 15, 9, 2],
            [14, 14, 4, 4],
        ])
            ctx.fillRect(x, y, w, h);
        Rift.spriteCache.set(key, c);
        return c;
    }
    function art(icon, theme = 'violet') {
        const url = itemPath(icon);
        if (url)
            return url;
        const k = icon + theme;
        if (!artUrls.has(k))
            artUrls.set(k, pixelSprite(icon, theme).toDataURL());
        return artUrls.get(k);
    }
    Rift.art = art;
    function sprite(icon, theme = 'violet') {
        const url = itemPath(icon);
        if (url) {
            let img = imageCache.get(url);
            if (!img) {
                img = new Image();
                img.src = url;
                imageCache.set(url, img);
            }
            if (img.complete && img.naturalWidth)
                return img;
        }
        return pixelSprite(icon, theme);
    }
    Rift.sprite = sprite;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    // Leave room on both ends of short segments for consecutive bends.
    function beamInset(beam) {
        const dx = beam.to.x + beam.dx - beam.from.x, dy = beam.to.y + beam.dy - beam.from.y;
        const length = Math.hypot(dx, dy);
        const fraction = length > 0 ? Math.min(0.4, 32 / length) : 0;
        return { x: dx * fraction, y: dy * fraction };
    }
    function appendBeamPath(path, beam) {
        const { from, to, previous } = beam;
        const inset = beamInset(beam);
        if (previous) {
            const entry = beamInset(previous);
            path.moveTo(from.x - entry.x, from.y - entry.y);
            path.quadraticCurveTo(from.x, from.y, from.x + inset.x, from.y + inset.y);
        }
        else
            path.moveTo(from.x, from.y);
        path.lineTo(to.x + beam.dx - (beam.continues ? inset.x : 0), to.y + beam.dy - (beam.continues ? inset.y : 0));
    }
    Rift.appendBeamPath = appendBeamPath;
    class Field {
        moveFromScreen(x, y) {
            return this.quarterTurn ? { x: y, y: -x } : { x, y };
        }
        constructor(canvas) {
            this.bg = new Image();
            this.time = 0;
            this.zoom = 1.025;
            this.quarterTurn = false;
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.bg.src = './assets/arena-topdown.png';
            for (const icon of ['core', 'player', 'saw', ...Object.keys(Rift.enemies)])
                Rift.sprite(icon);
        }
        draw(g, b, dt) {
            const canvas = this.canvas, c = this.ctx, width = canvas.clientWidth, height = canvas.clientHeight;
            if (!width || !height)
                return;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
                canvas.width = Math.round(width * dpr);
                canvas.height = Math.round(height * dpr);
            }
            this.time += dt;
            this.quarterTurn = height > width;
            const angle = this.quarterTurn ? Math.PI / 2 : 0, w = this.quarterTurn ? height : width, h = this.quarterTurn ? width : height;
            this.zoom += ((g.phase === 'prep' ? 1.025 : 1) - this.zoom) * Math.min(1, dt * 3);
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            c.imageSmoothingEnabled = false;
            c.save();
            c.translate(width / 2, height / 2);
            c.rotate(angle);
            c.scale(this.zoom, this.zoom);
            c.translate(-w / 2, -h / 2);
            // The painted socket sits at 47.1% of the map height. Anchor it to the core.
            const dockY = 0.471;
            if (this.bg.complete && this.bg.naturalWidth) {
                const scale = Math.max(w / this.bg.naturalWidth, h / (2 * dockY * this.bg.naturalHeight));
                const iw = this.bg.naturalWidth * scale, ih = this.bg.naturalHeight * scale;
                c.drawImage(this.bg, (w - iw) / 2, h / 2 - dockY * ih, iw, ih);
            }
            else {
                c.fillStyle = '#203d37';
                c.fillRect(0, 0, w, h);
            }
            const sx = Math.min(w / Rift.config.world.w, h / Rift.config.world.h), sy = sx, unit = sx;
            const x = (n) => w / 2 + (n - Rift.config.world.w / 2) * sx, y = (n) => h / 2 + (n - Rift.config.world.h / 2) * sy;
            function shadow(px, py, r) {
                c.fillStyle = '#08191480';
                c.beginPath();
                c.arc(px + unit, py + 2 * unit, r, 0, Math.PI * 2);
                c.fill();
            }
            function bar(px, py, wide, v, color, offset) {
                c.save();
                c.translate(px, py);
                c.rotate(-angle);
                c.fillStyle = '#102126';
                c.fillRect(-wide / 2 - 1, offset - 1, wide + 2, 4);
                c.fillStyle = color;
                c.fillRect(-wide / 2, offset, Rift.clamp(v, 0, 1) * wide, 2);
                c.restore();
            }
            const cx = x(500), cy = y(250), pulse = 1 + 0.025 * Math.sin(this.time * 2.5);
            c.save();
            c.translate(cx, cy);
            const glow = c.createRadialGradient(0, 0, 3 * unit, 0, 0, 52 * unit);
            glow.addColorStop(0, b?.coreFlash ? '#ff587dcc' : '#ffd36b9c');
            glow.addColorStop(0.55, '#ffcb542b');
            glow.addColorStop(1, '#ffc74400');
            c.fillStyle = glow;
            c.fillRect(-52 * unit, -52 * unit, 104 * unit, 104 * unit);
            const coreSize = 68 * unit * pulse;
            c.drawImage(Rift.sprite('core'), -coreSize / 2, -coreSize / 2, coreSize, coreSize);
            c.restore();
            if (g.core < Rift.config.coreHp)
                bar(cx, cy, 47 * unit, g.core / Rift.config.coreHp, '#b3daa8', 36 * unit);
            const p = b?.g.player || g.player, px = x(p.x), py = y(p.y);
            if (!p.dead) {
                const size = 35 * unit, step = b?.moving ? Math.sin(this.time * 19) * unit : 0;
                shadow(px, py, 12 * unit);
                c.save();
                c.translate(px, py);
                c.rotate((b?.heading ?? -0.65) + Math.PI / 2);
                if (p.immune > 0 && Math.sin(this.time * 36) > 0)
                    c.globalAlpha = 0.5;
                c.drawImage(Rift.sprite('player'), -size / 2 + step * 0.45, -size / 2, size, size);
                c.restore();
                if (g.phase === 'prep' || p.hp < p.attack.maxHp)
                    bar(px, py, 22 * unit, p.hp / p.attack.maxHp, '#9ff5db', 23 * unit);
            }
            else {
                c.save();
                c.translate(px, py);
                c.rotate(-angle);
                c.font = 'bold 12px Consolas, sans-serif';
                c.textAlign = 'center';
                c.fillStyle = '#ffbbcd';
                c.fillText('부활 ' + Math.ceil(p.dead) + '초', 0, 0);
                c.restore();
            }
            if (b) {
                for (const m of b.mobs) {
                    const mx = x(m.x), my = y(m.y), sz = (m.type === 'boss' ? 57 : m.type === 'swarm' ? 17 : 2 * m.r + (m.type === 'armor' ? 5 : 8)) * unit;
                    const target = m.type === 'hunter' && !p.dead ? p : b.corePos;
                    shadow(mx, my, m.r * unit);
                    c.save();
                    c.translate(mx, my);
                    c.rotate(Math.atan2(target.y - m.y, target.x - m.x) + Math.PI / 2);
                    if (m.hit)
                        c.filter = 'brightness(2.1)';
                    else if (m.type === 'lancer' && m.pulse < 0.85)
                        c.filter = 'brightness(1.5)';
                    c.drawImage(Rift.sprite(m.type), -sz / 2, -sz / 2, sz, sz);
                    c.restore();
                    if (m.hp < m.max || m.type === 'boss')
                        bar(mx, my, sz * 0.72, m.hp / m.max, '#fc88ae', -sz * 0.55);
                    if (m.ice) {
                        c.fillStyle = '#77daff';
                        c.fillRect(mx - 5, my - sz * 0.45 - 5, 3 * unit, 4 * unit);
                        c.strokeStyle = '#88deff';
                        c.lineWidth = 2 * unit;
                        c.beginPath();
                        c.moveTo(mx - 9 * unit, my - unit);
                        c.lineTo(mx - 5 * unit, my + 3 * unit);
                        c.lineTo(mx + 6 * unit, my + 3 * unit);
                        c.lineTo(mx + 10 * unit, my - 2 * unit);
                        c.stroke();
                    }
                    if (m.type === 'boss' && m.pulse < 1) {
                        c.strokeStyle = '#ff6d8199';
                        c.setLineDash([5, 5]);
                        c.beginPath();
                        c.ellipse(mx, my, 100 * sx, 100 * sy, 0, 0, Math.PI * 2);
                        c.stroke();
                        c.setLineDash([]);
                    }
                }
                for (const s of b.shots) {
                    c.save();
                    const radius = Math.max(2, s.r * unit);
                    c.translate(x(s.x), y(s.y));
                    if (s.orbit) {
                        c.rotate(s.age * 10);
                        const size = radius * 2.4;
                        c.drawImage(Rift.sprite('saw', 'silver'), -size / 2, -size / 2, size, size);
                    }
                    else {
                        c.rotate(Math.atan2(Math.sin(s.a) * sy, Math.cos(s.a) * sx));
                        c.fillStyle = '#58e4d48a';
                        c.fillRect(-radius * 3, -radius * 0.52, radius * 3.5, radius);
                        c.fillStyle = '#b9fff7';
                        c.fillRect(-radius, -radius * 0.6, radius * 2, radius * 1.2);
                    }
                    c.restore();
                }
                function drawRay(xx, yy, tx, ty, color, radius, arcSeed) {
                    c.beginPath();
                    c.moveTo(xx, yy);
                    if (arcSeed !== undefined)
                        for (let i = 1; i < 5; i++) {
                            const frac = i / 5;
                            c.lineTo(xx + (tx - xx) * frac + Math.sin(i * 4 + arcSeed * 12) * 5, yy + (ty - yy) * frac + Math.cos(i * 7 + arcSeed * 5) * 6);
                        }
                    c.lineTo(tx, ty);
                    c.strokeStyle = c.shadowColor = color;
                    c.shadowBlur = 9;
                    c.lineWidth = radius * unit;
                    c.stroke();
                    c.shadowBlur = 0;
                    c.lineWidth = 1;
                    c.strokeStyle = '#fff3ff';
                    c.stroke();
                }
                if (b.beams.length) {
                    c.save();
                    c.translate(x(0), y(0));
                    c.scale(unit, unit);
                    c.lineCap = 'round';
                    const groups = new Map();
                    for (const beam of b.beams) {
                        const key = beam.color + '/' + beam.radius;
                        let group = groups.get(key);
                        if (!group) {
                            group = { path: new Path2D(), color: beam.color, width: Math.max(2, beam.radius) };
                            groups.set(key, group);
                        }
                        appendBeamPath(group.path, beam);
                    }
                    const core = new Path2D();
                    c.shadowBlur = 9;
                    for (const { path, color, width } of groups.values()) {
                        c.strokeStyle = c.shadowColor = color;
                        c.lineWidth = width;
                        c.stroke(path);
                        core.addPath(path);
                    }
                    c.shadowBlur = 0;
                    c.strokeStyle = '#fff3ff';
                    c.lineWidth = 1 / unit;
                    c.stroke(core);
                    c.restore();
                }
                for (const f of b.fx) {
                    const q = f.life / f.max, xx = x(f.x), yy = y(f.y);
                    c.save();
                    c.globalAlpha = Math.min(1, q * 2);
                    c.strokeStyle = c.fillStyle = f.color;
                    if (f.kind === 'text') {
                        c.font = 'bold ' + Math.max(10, f.r * unit) + 'px Consolas,monospace';
                        c.textAlign = 'center';
                        c.lineWidth = 2.8;
                        c.strokeStyle = '#20162a';
                        c.translate(xx, yy);
                        c.rotate(-angle);
                        const fy = -(16 + (1 - q) * 24) * unit;
                        c.strokeText(f.label, 0, fy);
                        c.fillText(f.label, 0, fy);
                    }
                    else if (f.kind === 'beam' || f.kind === 'arc') {
                        const arc = f.kind === 'arc';
                        drawRay(xx, yy, x(f.x2), y(f.y2), f.color, arc ? 2 : Math.max(2, f.r), arc ? f.seed : undefined);
                    }
                    else if (['ring', 'boom', 'shock'].includes(f.kind)) {
                        c.beginPath();
                        c.ellipse(xx, yy, Math.max(0.2, f.r * sx * (1 - q * 0.83)), Math.max(0.2, f.r * sy * (1 - q * 0.83)), 0, 0, Math.PI * 2);
                        c.lineWidth = 1 + q * 2;
                        c.stroke();
                        if (f.kind === 'boom') {
                            c.globalAlpha = q * 0.27;
                            c.fill();
                        }
                    }
                    else
                        for (let i = 0; i < 8; i++) {
                            const ang = i * 0.785 + f.seed, r = f.r * (1 - q) * unit;
                            c.fillRect(xx + Math.cos(ang) * r, yy + Math.sin(ang) * r, 2 + q * 2, 2 + q * 2);
                        }
                    c.restore();
                }
            }
            c.restore();
        }
    }
    Rift.Field = Field;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    const paths = {
        book: 'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14',
        sound: 'M3 9h4l5-4v14l-5-4H3z M15 8q5 4 0 8 M18 5q8 7 0 14',
        mute: 'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
        settings: 'M9 3h6l1 3 3 1 2 3-2 2 2 3-2 3-3 1-1 2H9l-1-3-3-1-2-3 2-2-2-3 2-3 3-1z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
        help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9q0-4 4-3 5 2 0 6l-1 1v1 M12 17v1',
        shop: 'M2 4h3l3 11h11l3-8H6 M8 19h2m7 0h2',
        cards: 'M6 5l11-2 3 14 M4 7h12v14H4z M7 10h6 M7 13h5',
        hand: 'M3 10l5-3 5 12-5 2z M8 5l6-2 4 14 M15 4l5-1 2 13',
        layer: 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
        shield: 'M12 2l8 3v6q0 6-8 11-8-5-8-11V5z M9 12l2 2 5-6',
        aim: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M9 12h6m-3-3v6',
        heart: 'M12 21 3 12Q-1 3 7 3q3 0 5 4 2-4 5-4 8 0 4 9z',
        sword: 'm3 21 5-5m-3-2 5 5 M8 14 18 3h3v4l-10 10z',
        bolt: 'm13 2-9 12h7l-1 8 10-13h-8z',
        speed: 'M2 8h8M1 12h5m-2 4h4 M12 5l8 7-8 7m-4-8 4 1-4 4',
        range: 'M2 18 18 2m-7 1h9v9 M3 11v9h9',
        star: 'm12 2 2 7 7 3-7 2-2 8-3-8-7-2 7-3z',
        build: 'm13 2-8 11h6l-1 9 10-14h-8z',
        wave: 'M2 13h4l3-9 5 16 3-11 2 4h3',
        play: 'M7 4l13 8-13 8z',
        pause: 'M7 4v16M17 4v16',
        time: 'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v6l4 2',
        keyboard: 'M2 5h20v14H2z M5 9h1m2 0h1m2 0h1m2 0h1m2 0h1M6 14h2m2 0h8',
        arrow: 'M4 12h16m-6-6 6 6-6 6',
        chevron: 'm9 5 7 7-7 7',
        user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 21v-2q0-5 9-5t9 5v2',
        chip: 'M5 5h14v14H5z M8 1v4m4-4v4m4-4v4M8 19v4m4-4v4m4-4v4 M1 8h4m-4 4h4m-4 4h4m14-8h4m-4 4h4m-4 4h4',
        box: 'm3 7 9-4 9 4v11l-9 4-9-4z m0 0 9 5 9-5m-9 5v10',
        terminal: 'M3 4h18v16H3z M6 8l4 4-4 4m6 0h5',
        close: 'm5 5 14 14m0-14L5 19',
        list: 'M4 6h2m3 0h12 M4 12h2m3 0h12 M4 18h2m3 0h12',
        coin: 'M6 3h12l4 4v10l-4 4H6l-4-4V7z M10 7h5v10h-5z',
        flag: 'M4 22V3h16l-3 5 3 5H4',
        lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3',
        mouse: 'M5 11a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0z M12 4v6',
        flasks: 'M9 3h6m-5 0v6l-6 10q0 2 2 2h12q2 0 2-2L14 9V3 M7 15h10',
    };
    Rift.ic = (name, size = 16) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || paths.star}"/></svg>`;
    const glyphs = {
        N: '10001110011100110101100111001110001',
        E: '11111100001000011110100001000011111',
        O: '01110110111001110011100111101101110',
        B: '11110100111001111110100111001111110',
        A: '01110110111001111111100111001110011',
        S: '01111110001100001110000110001111110',
        T: '11111001100011000110001100011000110',
        I: '11111001100011000110001100011011111',
    };
    function wordmark() {
        let path1 = '', path2 = '', x = 0;
        for (const ch of 'NEON BASTION') {
            if (ch === ' ') {
                x += 3;
                continue;
            }
            [...glyphs[ch]].forEach((v, i) => {
                if (v === '1') {
                    const seg = 'M' + (x + (i % 5)) + ' ' + Math.floor(i / 5) + 'h1v1h-1z';
                    if (x < 24)
                        path1 += seg;
                    else
                        path2 += seg;
                }
            });
            x += 6;
        }
        return `<svg class="wordmark" viewBox="0 0 ${x - 1} 7" role="img" aria-label="NEON BASTION" shape-rendering="crispEdges"><path fill="#f6f2ff" d="${path1}"/><path fill="#92decb" d="${path2}"/></svg>`;
    }
    Rift.wordmark = wordmark;
    Rift.crest = `<svg class="crest" viewBox="0 0 38 42" aria-hidden="true" shape-rendering="crispEdges"><path fill="#387a74" d="m1 14 7 3 6 10 5 4 5-4 6-10 7-3-3 13-9 8-6 6-6-6-9-8z"/><path fill="#9de7d6" d="m1 13 7 3 6 11-8-6zm36 0-7 3-6 11 8-6zM19 0l10 12-10 15L9 12z"/><path fill="#e1fff0" d="m19 2 1 11-9-1z"/><path fill="#548e8c" d="m20 13 8-1-9 14z"/></svg>`;
    Rift.pad = (n) => String(n).padStart(2, '0');
    Rift.timeStr = (t) => Math.floor(t / 60) + ':' + Rift.pad(Math.floor(t % 60));
    Rift.miniCoin = '<i class="mini-coin" aria-hidden="true"></i>';
    Rift.button = (action, content, cls = '', label = '') => `<button type="button" class="${cls}" data-act="${action}" ${label ? 'aria-label="' + label + '" title="' + label + '"' : ''}>${content}</button>`;
    function cardColor(c) {
        if (c.icon === 'silver')
            return 'silver';
        if (c.tags.includes('재화') && c.icon === 'coins')
            return 'gold';
        return Rift.palette(c.id);
    }
    Rift.cardColor = cardColor;
    const colors = {
        copper: '#d68c64',
        gold: '#e9b75f',
        silver: '#adc5e4',
        blue: '#86b8ed',
        violet: '#be88eb',
        aqua: '#79cbbd',
        green: '#90c892',
        red: '#e49f8d',
    };
    function tile(id, context, index, price) {
        if (!id)
            return '<div class="empty-card">빈 슬롯</div>';
        const c = Rift.cards[id], t = cardColor(c), shop = context === 'shop', passive = !c.use.length;
        const fixed = shop && index < Rift.config.shop.fixed.length;
        const effect = c.usage || c.passive;
        const brief = [...effect].length <= 13 ? effect : passive ? '보유 효과' : '사용 효과';
        return `<button type="button" class="card ${shop ? 'store-card' : 'hand-card'}${passive ? ' passive' : ''}" data-act="${context}" data-index="${index}" data-card="${id}" style="--card:${colors[t]};--seq:${Math.min(index, 7)}" aria-haspopup="dialog" aria-label="${fixed ? '고정 상품 · ' : ''}${c.name} · ${shop ? price + '골드' : effect} · 상세 보기">
      <span class="card-head"><strong>${c.name}</strong>${fixed ? '<span class="fixed-mark" title="고정 상품">' + Rift.ic('lock', 11) + '</span>' : ''}</span>
      <span class="card-art"><img src="${Rift.art(c.icon, Rift.palette(id))}" alt="" draggable="false"></span>
      ${shop ? '<b class="price">' + Rift.miniCoin + price + '</b>' : '<span class="effect-line">' + brief + '</span>'}</button>`;
    }
    Rift.tile = tile;
    function cardTags(card) {
        const badges = card.tags.map(tag => `<span class="tag" data-tag="${tag}">${tag}</span>`).join('');
        return `<span class="card-tags" role="group" aria-label="카드 태그">${badges}</span>`;
    }
    Rift.cardTags = cardTags;
    function detailed(id) {
        const c = Rift.cards[id], m = Object.keys(c.held)[0];
        return `<div class="detail-name"><img src="${Rift.art(c.icon, Rift.palette(id))}" alt=""><div><small>${c.category}</small><strong>${c.name}</strong></div><b>${Rift.miniCoin} ${c.cost}</b></div>${cardTags(c)}<p><em>사용</em>${c.usage || '사용 효과 없음'}</p><p><em>보유</em>${c.passive || '보유 효과 없음'}</p>${m ? '<p><em>중첩</em>' + (Rift.modDetails[m] || '장당 ' + c.passive) + '</p>' : ''}`;
    }
    Rift.detailed = detailed;
    function tone(enabled, freq, kind = 'sine') {
        if (!enabled)
            return;
        try {
            const ctx = audioCtx || (audioCtx = new AudioContext());
            void ctx.resume();
            const osc = ctx.createOscillator(), gain = ctx.createGain();
            osc.type = kind;
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.68, ctx.currentTime + 0.09);
            gain.gain.setValueAtTime(0.035, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.13);
        }
        catch { }
    }
    Rift.tone = tone;
    let audioCtx;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    class App {
        constructor() {
            this.g = new Rift.Game();
            this.battle = null;
            this.preview = null;
            this.modal = '';
            this.inventory = 'all';
            this.sound = false;
            this.paused = false;
            this.chosen = [];
            this.amount = 0;
            this.lastChoice = null;
            this.keys = new Set();
            this.touch = { x: 0, y: 0 };
            this.devEnabled = false;
            this.detailId = '';
            this.previousGold = 0;
            this.focusTrigger = null;
            this.lastTime = performance.now();
            this.acc = 0;
            this.lastHud = 0;
            this.toastUntil = 0;
            this.previousRects = new Map();
            this.lastShotAudio = 0;
            this.heardShot = 0;
            this.detailTarget = null;
            this.tick = () => {
                const now = performance.now();
                const dt = (now - this.lastTime) / 1000;
                this.lastTime = now;
                const g = this.g, phase = g.phase;
                if (this.simulating) {
                    this.acc += dt;
                    const tickRate = 60 * Rift.config.combatPace * g.speed;
                    const realSeconds = 1 / tickRate;
                    const waveSeconds = realSeconds * g.speed;
                    // Replay delayed ticks at their normal size. Keep any remaining time for the next callback.
                    const deadline = now + (document.hidden ? 50 : 14);
                    const steps = Math.floor(this.acc * tickRate);
                    for (let i = 0; i < steps; i++) {
                        this.acc -= realSeconds;
                        if (g.phase === 'clear')
                            g.advance(realSeconds);
                        else if (g.phase === 'battle' && this.battle) {
                            const x = Number(this.keys.has('d') || this.keys.has('arrowright')) -
                                Number(this.keys.has('a') || this.keys.has('arrowleft')) +
                                this.touch.x, y = Number(this.keys.has('s') || this.keys.has('arrowdown')) -
                                Number(this.keys.has('w') || this.keys.has('arrowup')) +
                                this.touch.y;
                            this.battle.step(waveSeconds, this.field.moveFromScreen(x, y), realSeconds);
                        }
                        else if (this.preview) {
                            this.preview.step(waveSeconds, undefined, realSeconds);
                            if (!this.preview.mobs.length)
                                this.targets(this.preview);
                            if (this.preview.elapsed >= 5) {
                                this.preview = null;
                                this.fieldChrome();
                                this.overlay();
                            }
                        }
                        if (!this.simulating) {
                            this.acc = 0;
                            break;
                        }
                        if ((i + 1) % 60 === 0 && performance.now() >= deadline)
                            break;
                    }
                }
                if (phase !== g.phase) {
                    if (g.phase === 'prep') {
                        this.battle = null;
                        this.togglePanel('market', true);
                        this.togglePanel('hand', true);
                    }
                    this.render();
                }
                else if (!document.hidden && g.phase !== 'prep' && now - this.lastHud > 160) {
                    this.hud();
                    this.fieldChrome();
                    this.overlay();
                    this.lastHud = now;
                }
                if (document.hidden) {
                    this.syncBackgroundTimer();
                    return;
                }
                if (this.sound &&
                    this.battle &&
                    this.battle.attackId !== this.heardShot &&
                    now - this.lastShotAudio > 150) {
                    this.heardShot = this.battle.attackId;
                    this.lastShotAudio = now;
                    Rift.tone(true, 200, 'triangle');
                }
                if (now > this.toastUntil)
                    this.el('toast').classList.remove('show');
                this.field.draw(g, this.preview || this.battle, Math.min(dt, 0.1));
            };
            this.frame = () => {
                if (!document.hidden)
                    this.tick();
                requestAnimationFrame(this.frame);
            };
            this.el('app').innerHTML = `<header class="topbar">
        <div class="brand">${Rift.crest}${Rift.wordmark()}</div><div id="hud" class="hud"></div>
        <nav class="top-actions" aria-label="게임 메뉴">${Rift.button('codex', Rift.ic('book'), 'tool square', '전체 카드 도감')}${Rift.button('sound', Rift.ic('mute'), 'tool square', '사운드 켜기')}${Rift.button('settings', Rift.ic('settings'), 'tool square', '설정')}</nav>
      </header>
      <main class="arena" aria-label="전투 필드">
        <canvas id="field" aria-label="네온 전초기지 전투 필드"></canvas>
        <div id="arena-overlay"></div>
        <nav class="field-tools" aria-label="전장 정보">
          ${Rift.button('stats', Rift.ic('user', 19), 'field-tool', '플레이어 정보')}${Rift.button('wave', Rift.ic('wave', 19), 'field-tool', '웨이브 정보')}
          ${Rift.button('preview', Rift.ic('aim', 19), 'field-tool prep-only', '시험 공격')}
        </nav>
        <section id="market" class="float-panel market prep-only" aria-label="상점">
          <div class="panel-head">${this.foldButton('market', 'shop', '상점', 'shop-row')}
            ${Rift.button('reroll-shop', '새로고침 · ' + Rift.config.shop.rerollCost + ' G', 'mini-btn', '상점 새로고침 · ' + Rift.config.shop.rerollCost + '골드')}</div>
          <div id="shop-row" class="shop-row"></div>
        </section>
        <div class="lower-dock prep-only">
          ${Rift.button('start', Rift.ic('play', 17) + '전투 시작', 'start-btn')}
          <section id="hand" class="float-panel hand-panel" aria-label="손패"></section>
        </div>
        <div id="battle-strip" class="battle-strip" hidden></div>
      </main>
      <div id="modal-root"></div><div id="tip" role="tooltip"></div><div id="toast" role="status" aria-live="polite"></div><div id="flies" aria-hidden="true"></div>`;
            this.field = new Rift.Field(this.el('field'));
            this.bind();
            this.render();
            requestAnimationFrame(this.frame);
        }
        el(id) {
            return document.getElementById(id);
        }
        bind() {
            document.addEventListener('click', (e) => {
                if (e.target.classList.contains('shade') && !this.g.choice) {
                    this.close();
                    return;
                }
                const el = e.target.closest('[data-act]');
                if (!el || el.hasAttribute('disabled'))
                    return;
                if (el.dataset.card && !this.modal && this.g.ready) {
                    this.detailId = el.dataset.card;
                    this.detailTarget = { act: el.dataset.act, index: Number(el.dataset.index) };
                    this.open('detail');
                    return;
                }
                this.action(el.dataset.act, el);
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    if (this.g.choice)
                        return;
                    if (this.modal) {
                        this.close();
                        return;
                    }
                    if (this.g.phase === 'battle')
                        this.action('pause');
                    return;
                }
                if (e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey)
                    return;
                if (e.key === 'F2') {
                    e.preventDefault();
                    if (!this.g.choice) {
                        this.devEnabled = true;
                        this.open('debug');
                    }
                    return;
                }
                if (this.modal || this.g.choice)
                    return;
                const k = e.key.toLowerCase();
                if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k) &&
                    this.g.phase === 'battle') {
                    e.preventDefault();
                    this.keys.add(k);
                }
                if (!e.repeat && /^[1-9]$/.test(k) && this.g.ready) {
                    const c = this.g.player.zones.hand[+k - 1];
                    if (c)
                        this.activateHand(c.uid);
                }
                if (k === ' ' && this.g.phase === 'battle' && e.target.tagName !== 'BUTTON') {
                    e.preventDefault();
                    if (!e.repeat)
                        this.action('pause');
                }
            });
            document.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
            document.addEventListener('pointerover', (e) => {
                const el = e.target.closest('[data-card]');
                if (el && e.pointerType !== 'touch')
                    this.tooltip(el);
            });
            document.addEventListener('pointerout', (e) => {
                if (e.target.closest('[data-card]'))
                    this.hideTip();
            });
            document.addEventListener('focusin', (e) => {
                const t = e.target;
                if (t.matches('[data-card]:focus-visible'))
                    this.tooltip(t);
            });
            document.addEventListener('focusout', () => this.hideTip());
            window.addEventListener('scroll', () => this.hideTip(), true);
            let origin = null;
            const field = this.el('field');
            field.addEventListener('pointerdown', (e) => {
                if (this.g.phase === 'battle') {
                    origin = { x: e.clientX, y: e.clientY };
                    field.setPointerCapture(e.pointerId);
                }
            });
            field.addEventListener('pointermove', (e) => {
                if (origin)
                    this.touch = { x: (e.clientX - origin.x) / 25, y: (e.clientY - origin.y) / 25 };
            });
            const release = () => {
                origin = null;
                this.touch = { x: 0, y: 0 };
            };
            field.addEventListener('pointerup', release);
            field.addEventListener('pointercancel', release);
            field.addEventListener('lostpointercapture', release);
            const releaseInput = () => {
                this.keys.clear();
                release();
            };
            window.addEventListener('blur', releaseInput);
            document.addEventListener('visibilitychange', () => {
                if (document.hidden)
                    releaseInput();
                this.syncBackgroundTimer();
                this.tick();
            });
            document.addEventListener('change', (e) => {
                const target = e.target;
                if (target.id === 'dbg-card')
                    this.detailId = target.value;
            });
        }
        tooltip(el) {
            if (this.g.choice)
                return;
            const tip = this.el('tip');
            tip.innerHTML = Rift.detailed(el.dataset.card);
            tip.style.display = 'block';
            const r = el.getBoundingClientRect();
            const top = r.bottom + 8 + tip.offsetHeight < innerHeight ? r.bottom + 8 : r.top - tip.offsetHeight - 8;
            tip.style.left =
                Rift.clamp(r.left + r.width / 2 - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8) + 'px';
            tip.style.top = Math.max(8, top) + 'px';
        }
        hideTip() {
            this.el('tip').style.display = 'none';
        }
        toast(msg) {
            this.el('toast').textContent = msg;
            this.el('toast').classList.add('show');
            this.toastUntil = performance.now() + 2100;
        }
        open(name) {
            if (!this.modal)
                this.focusTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            this.modal = name;
            this.keys.clear();
            this.touch = { x: 0, y: 0 };
            this.hideTip();
            this.renderModal();
            this.syncBackgroundTimer();
        }
        close() {
            if (this.g.choice)
                return;
            this.hideTip();
            this.modal = '';
            this.lastTime = performance.now();
            this.renderModal();
            this.syncBackgroundTimer();
            if (this.focusTrigger?.isConnected)
                this.focusTrigger.focus({ preventScroll: true });
            this.focusTrigger = null;
        }
        render() {
            const prep = this.g.phase === 'prep';
            document.body.classList.toggle('combat', !prep);
            this.hud();
            if (prep) {
                this.market();
                this.hand();
            }
            this.fieldChrome();
            this.overlay();
            this.renderModal();
            this.flush();
            this.hideTip();
            this.syncBackgroundTimer();
        }
        foldButton(panel, icon, title, contentId) {
            return `<button type="button" class="fold" data-act="fold-${panel}" aria-controls="${contentId}" aria-expanded="true">${Rift.ic(icon, 16)}<strong>${title}</strong>${Rift.ic('chevron', 12)}</button>`;
        }
        togglePanel(panel, forced) {
            const root = this.el(panel), toggle = root.querySelector('.fold');
            const open = forced ?? toggle.getAttribute('aria-expanded') !== 'true';
            toggle.setAttribute('aria-expanded', String(open));
            this.el(toggle.getAttribute('aria-controls')).hidden = !open;
            root.classList.toggle('folded', !open);
            this.hideTip();
        }
        hud() {
            const g = this.g, p = g.player, prep = g.phase === 'prep', hp = Math.ceil(g.core);
            this.el('hud').innerHTML =
                `<div class="wave-hud" aria-label="웨이브 ${g.round} / ${Rift.config.rounds}"><span>WAVE</span><strong>${Rift.pad(g.round)}</strong><small>/ ${Rift.pad(Rift.config.rounds)}</small></div>
        <div class="core-hud" aria-label="코어 체력 ${hp} / ${Rift.config.coreHp}">${Rift.ic('shield', 17)}<div class="meter"><i style="width:${(hp / Rift.config.coreHp) * 100}%"></i></div><b>${hp}<small> / ${Rift.config.coreHp}</small></b></div>
        <div class="hud-end">${prep ? `<div class="wallet ${p.gold !== this.previousGold ? 'changed' : ''}" aria-label="보유 골드 ${p.gold}">${Rift.miniCoin}<strong><b>${p.gold}</b> G</strong></div>` : `<div class="pilot-hp" aria-label="플레이어 체력">${Rift.ic('heart', 15)}${Math.ceil(p.hp)}<small>/ ${p.attack.maxHp}</small></div>`}
        ${g.phase === 'battle' ? Rift.button('pause', Rift.ic(this.paused ? 'play' : 'pause'), 'tool square', this.paused ? '계속하기' : '일시정지') : ''}</div>`;
            this.previousGold = p.gold;
        }
        market() {
            const g = this.g, market = this.el('market');
            const row = market.querySelector('.shop-row');
            market.querySelector('[data-act="reroll-shop"]').disabled = !g.canRerollShop;
            g.shop.forEach((id, i) => {
                const old = row.children[i], price = id ? g.cost(id) : 0;
                if (old?.dataset.card === id &&
                    old.querySelector('.price')?.textContent === String(price) &&
                    !g.events.some((e) => e.type === 'buy' && e.from === 'shop' + i))
                    return;
                const html = Rift.tile(id, 'shop', i, price);
                if (old)
                    old.outerHTML = html;
                else
                    row.insertAdjacentHTML('beforeend', html);
                row.children[i]?.animate([
                    { opacity: 0.4, transform: 'translateY(-4px)' },
                    { opacity: 1, transform: 'none' },
                ], { duration: 220 });
            });
        }
        hand() {
            const z = this.g.player.zones;
            const pile = (zone) => `<button data-act="pile" data-zone="${zone}" class="pile ${zone}" aria-label="${Rift.zoneNames[zone]} 보기">
        <span class="cardback"><i></i>${Rift.ic(zone === 'deck' ? 'layer' : 'cards', 17)}</span><strong>${zone === 'deck' ? '덱' : '버림'} <b>${z[zone].length}</b></strong></button>`;
            const panel = this.el('hand');
            if (!panel.firstChild) {
                panel.innerHTML = `<div class="panel-head">${this.foldButton('hand', 'hand', '손패', 'hand-body')}
        <div class="hand-tools">${Rift.button('usecoins', Rift.miniCoin + '재화 사용', 'mini-btn')}${Rift.button('inventory', Rift.ic('layer', 15), 'tool square', '전체 카드 영역')}</div></div>
        <div id="hand-body" class="hand-body">${pile('deck')}<div class="hand-scroll"><div class="hand-row"></div></div>${pile('discard')}</div>`;
                this.bindHandDrag(panel.querySelector('.hand-scroll'));
            }
            for (const zone of ['deck', 'discard']) {
                const node = panel.querySelector('.pile.' + zone);
                node.querySelector('strong b').textContent = String(z[zone].length);
                node.setAttribute('aria-label', Rift.zoneNames[zone] + ' ' + z[zone].length + '장 보기');
            }
            const row = panel.querySelector('.hand-row'), nodes = new Map();
            row.querySelectorAll('.card').forEach((n) => nodes.set(Number(n.dataset.index), n));
            row.querySelector('.empty-hand')?.remove();
            z.hand.forEach((c, i) => {
                const n = nodes.get(c.uid);
                if (n && n.dataset.card === c.id) {
                    if (row.children[i] !== n)
                        row.insertBefore(n, row.children[i] || null);
                    nodes.delete(c.uid);
                }
                else {
                    row.insertAdjacentHTML('beforeend', Rift.tile(c.id, 'hand', c.uid));
                    row.lastElementChild.style.setProperty('--seq', String(i));
                }
            });
            nodes.forEach((n) => n.remove());
            if (!z.hand.length)
                row.innerHTML = '<span class="empty-hand">손패를 모두 사용했습니다.</span>';
        }
        bindHandDrag(scroll) {
            let drag = null;
            const finish = () => {
                drag = null;
                scroll.classList.remove('dragging');
            };
            scroll.addEventListener('dragstart', (e) => e.preventDefault());
            scroll.addEventListener('pointerdown', (e) => {
                // Touch uses the browser's native horizontal scrolling and tap cancellation.
                if (e.pointerType === 'touch' || !e.isPrimary || e.button !== 0 || scroll.scrollWidth <= scroll.clientWidth)
                    return;
                drag = { id: e.pointerId, x: e.clientX, left: scroll.scrollLeft };
            });
            window.addEventListener('pointermove', (e) => {
                if (!drag || e.pointerId !== drag.id)
                    return;
                if (!(e.buttons & 1))
                    return finish();
                const dx = e.clientX - drag.x;
                if (!scroll.hasPointerCapture(e.pointerId)) {
                    if (Math.abs(dx) < 6)
                        return;
                    // Release the gesture on the strip so dragging across a card cannot play it.
                    scroll.setPointerCapture(e.pointerId);
                    scroll.classList.add('dragging');
                    this.hideTip();
                }
                scroll.scrollLeft = drag.left - dx;
            });
            const endPointer = (e) => {
                if (e.pointerId === drag?.id)
                    finish();
            };
            window.addEventListener('pointerup', endPointer);
            window.addEventListener('pointercancel', endPointer);
            window.addEventListener('blur', finish);
        }
        fieldChrome() {
            const g = this.g, b = this.battle, strip = this.el('battle-strip');
            const test = document.querySelector('[data-act="preview"]');
            test.setAttribute('aria-pressed', String(!!this.preview));
            test.title = this.preview ? '시험 종료' : '시험 공격';
            test.setAttribute('aria-label', test.title);
            strip.hidden = g.phase !== 'battle' || !b;
            if (!strip.hidden && b)
                strip.innerHTML = `<span aria-label="경과 시간">${Rift.ic('time', 14)} ${Rift.timeStr(b.elapsed)}</span><span aria-label="웨이브 처치 수">${Rift.ic('wave', 14)} ${b.kills} / ${g.wave.length}</span>`;
        }
        overlay() {
            const g = this.g, b = this.battle;
            let html = '';
            if (g.phase === 'clear' || g.phase === 'won' || g.phase === 'lost') {
                const loss = g.phase === 'lost', o = g.outcome;
                html =
                    '<div class="result"><small>WAVE ' +
                        Rift.pad(g.round) +
                        '</small><strong>' +
                        (loss ? '코어 파괴' : g.phase === 'won' ? '최종 방어 성공' : '웨이브 클리어') +
                        '</strong><p>처치 ' +
                        (loss ? b?.kills : o.kills) +
                        ' · 코어 피해 ' +
                        Math.ceil(loss ? g.roundCore - g.core : o.coreDamage) +
                        ' · 남은 체력 ' +
                        Math.ceil(g.core) +
                        '</p>' +
                        (g.phase === 'clear'
                            ? '<span>다음 라운드 준비 중…</span>'
                            : Rift.button('reset', '새 게임', 'primary')) +
                        '</div>';
            }
            if (g.phase === 'battle' && this.paused)
                html =
                    '<div class="center-msg"><small>일시정지</small>' +
                        Rift.button('pause', Rift.ic('play') + ' 계속하기', 'primary') +
                        '</div>';
            if (g.phase === 'battle' && !this.paused)
                html =
                    '<div class="wave-progress"><i style="width:' +
                        ((b?.kills || 0) / g.wave.length) * 100 +
                        '%"></i></div>';
            if (this.preview && g.phase === 'prep')
                html = '<div class="test-flag"><i></i>시험 공격</div>';
            this.el('arena-overlay').innerHTML = html;
        }
        captureCards() {
            this.previousRects.clear();
            document
                .querySelectorAll('.hand-card')
                .forEach((n) => this.previousRects.set(n.dataset.index, n.getBoundingClientRect()));
        }
        activateHand(uid) {
            this.captureCards();
            const c = this.g.player.zones.hand.find((v) => v.uid === uid);
            if (!c)
                return;
            if (!Rift.cards[c.id].use.length) {
                this.detailId = c.id;
                this.detailTarget = null;
                this.open('detail');
                return;
            }
            if (this.g.play(uid)) {
                Rift.tone(this.sound, c.id === 'coin' ? 820 : 540);
                this.render();
            }
        }
        action(act, el) {
            const g = this.g, p = g.player, index = Number(el?.dataset.index);
            if (g.choice && !['choose', 'amount', 'confirm'].includes(act))
                return;
            if (this.modal && !g.choice && el && !el.closest('#modal-root'))
                return;
            this.captureCards();
            switch (act) {
                case 'fold-market':
                    this.togglePanel('market');
                    break;
                case 'fold-hand':
                    this.togglePanel('hand');
                    break;
                case 'reroll-shop':
                    if (g.rerollShop())
                        this.render();
                    break;
                case 'shop':
                    if (!g.ready)
                        return;
                    if (!g.buy(index)) {
                        this.toast('구매하려면 ' + Math.max(0, g.cost(g.shop[index]) - p.gold) + '골드가 더 필요합니다.');
                        return;
                    }
                    Rift.tone(this.sound, 960);
                    this.render();
                    break;
                case 'hand':
                    this.activateHand(index);
                    break;
                case 'usecoins':
                    if (!g.ready)
                        return;
                    {
                        const cash = p.zones.hand.filter((c) => Rift.cards[c.id].tags.includes('재화') && Rift.cards[c.id].use.every((e) => e.op === 'gold'));
                        if (!cash.length) {
                            this.toast('바로 사용할 재화 카드가 없습니다.');
                            return;
                        }
                        cash.forEach((c) => g.play(c.uid));
                        Rift.tone(this.sound, 920);
                        this.render();
                        break;
                    }
                case 'start':
                    if (g.start()) {
                        this.lastTime = performance.now();
                        this.acc = 0;
                        this.preview = null;
                        this.battle = new Rift.Battle(g);
                        this.heardShot = 0;
                        this.paused = false;
                        Rift.tone(this.sound, 320, 'triangle');
                        for (const e of g.events.filter((e) => e.type === 'move' && e.to === 'discard'))
                            this.fly(e.from === 'hand' ? '.hand-row' : '[data-act="inventory"]', '.pile.discard', e.id, 0, this.previousRects.get(String(e.uid)));
                        this.render();
                    }
                    break;
                case 'pause':
                    if (g.phase === 'battle') {
                        this.paused = !this.paused;
                        this.lastTime = performance.now();
                        this.keys.clear();
                        this.render();
                    }
                    break;
                case 'sound':
                    this.sound = !this.sound;
                    this.el('app')
                        .querySelectorAll('[data-act="sound"]')
                        .forEach((n) => {
                        n.title = this.sound ? '사운드 끄기' : '사운드 켜기';
                        n.setAttribute('aria-label', n.title);
                        n.innerHTML = Rift.ic(this.sound ? 'sound' : 'mute');
                    });
                    Rift.tone(this.sound, 600);
                    break;
                case 'preview':
                    this.testAttack();
                    break;
                case 'reset':
                    if (['lost', 'won'].includes(g.phase))
                        this.reset();
                    else
                        this.open('reset');
                    break;
                case 'reset-yes':
                    this.reset();
                    break;
                case 'close':
                    this.close();
                    break;
                case 'inventory':
                case 'areas':
                    this.inventory = act === 'areas' ? 'used' : 'all';
                    this.open('inventory');
                    break;
                case 'pile':
                case 'tab':
                    this.inventory = el.dataset.zone;
                    this.open('inventory');
                    break;
                case 'help':
                case 'settings':
                case 'stats':
                case 'codex':
                    this.open(act);
                    break;
                case 'inspect-card':
                    if (el)
                        this.tooltip(el);
                    break;
                case 'wave':
                    this.open('wave');
                    break;
                case 'detail-do': {
                    const t = this.detailTarget;
                    if (!t)
                        return;
                    this.close();
                    this.detailTarget = null;
                    const node = document.querySelector('[data-act="' + t.act + '"][data-index="' + t.index + '"]');
                    if (node)
                        this.action(t.act, node);
                    break;
                }
                case 'debug':
                    this.devEnabled = true;
                    this.open('debug');
                    break;
                case 'choose': {
                    const ch = g.choice, pos = this.chosen.indexOf(index);
                    if (pos >= 0)
                        this.chosen.splice(pos, 1);
                    else if (ch.max === 1)
                        this.chosen = [index];
                    else if (this.chosen.length < ch.max)
                        this.chosen.push(index);
                    this.renderModal();
                    break;
                }
                case 'confirm':
                    if (g.resolver.choose(this.chosen, this.amount)) {
                        this.chosen = [];
                        this.amount = 0;
                        this.render();
                    }
                    break;
                case 'amount':
                    this.amount = index;
                    this.renderModal();
                    break;
                default:
                    if (act.startsWith('dbg-'))
                        Rift.debugAction(this, act);
                    break;
            }
        }
        reset() {
            this.g = new Rift.Game();
            this.battle = this.preview = null;
            this.modal = '';
            this.paused = false;
            this.keys.clear();
            this.chosen = [];
            this.togglePanel('market', true);
            this.togglePanel('hand', true);
            this.render();
        }
        testAttack() {
            if (!this.g.ready)
                return;
            if (this.preview) {
                this.preview = null;
                this.render();
                return;
            }
            const sim = new Rift.Game();
            sim.player = JSON.parse(JSON.stringify(this.g.player));
            sim.player.dead = 0;
            sim.invincible = true;
            const b = new Rift.Battle(sim);
            b.preview = true;
            this.preview = b;
            this.acc = 0;
            this.lastTime = performance.now();
            this.targets(b);
            this.render();
        }
        targets(b) {
            const p = b.g.player;
            const dx = p.x > Rift.config.world.w / 2 ? -1 : 1;
            const dy = p.y > Rift.config.world.h / 2 ? -1 : 1;
            for (let i = 0; i < 4; i++) {
                const angle = i * Math.PI / 6;
                const offsetX = p.attack.mods.saw ? Rift.config.sawOrbitRadius * Math.cos(angle) : 100 + (i % 2) * 37;
                const offsetY = p.attack.mods.saw ? Rift.config.sawOrbitRadius * Math.sin(angle) : 20 + i * 25;
                b.spawn('grunt', { x: p.x + dx * offsetX, y: p.y + dy * offsetY });
            }
        }
        renderModal() {
            Rift.drawModal(this);
        }
        flush() {
            const events = this.g.events.splice(0), prep = this.g.phase === 'prep';
            for (const e of events) {
                if (e.type === 'notice')
                    this.toast(e.text);
                if (e.type === 'shuffle' && prep) {
                    const pile = document.querySelector('.pile.deck');
                    pile?.animate([{ transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], { duration: 350 });
                }
                if (e.type === 'buy') {
                    this.toast(Rift.cards[e.id].name + ' 구매 · 버린 더미로 이동');
                    this.fly('[data-act="shop"][data-index="' + e.from.slice(4) + '"]', '.pile.discard', e.id);
                }
                if (e.type === 'move' && e.id && prep) {
                    const ref = (s) => s === 'deck'
                        ? '.pile.deck'
                        : s === 'discard'
                            ? '.pile.discard'
                            : s === 'hand'
                                ? '.hand-row'
                                : '[data-act="inventory"]';
                    const target = e.to === 'hand' ? '[data-act="hand"][data-index="' + e.uid + '"]' : ref(e.to);
                    this.fly(ref(e.from), target, e.id, events.indexOf(e) * 22, e.from === 'hand' ? this.previousRects.get(String(e.uid)) : undefined);
                }
            }
            if (this.preview)
                this.preview.g.player.attack = this.g.player.attack;
        }
        fly(from, to, id, delay = 0, origin) {
            if (matchMedia('(prefers-reduced-motion: reduce)').matches)
                return;
            const a = origin || document.querySelector(from)?.getBoundingClientRect(), b = document.querySelector(to)?.getBoundingClientRect();
            if (!a || !b || !a.width || !b.width)
                return;
            const img = document.createElement('img');
            img.src = Rift.art(Rift.cards[id].icon, Rift.palette(id));
            img.className = 'fly';
            const sx = a.left + a.width / 2 - 14, sy = a.top + a.height / 2 - 14;
            img.style.left = sx + 'px';
            img.style.top = sy + 'px';
            this.el('flies').append(img);
            const ani = img.animate([
                { opacity: 0, transform: 'scale(.6)' },
                { opacity: 0.88, offset: 0.2 },
                {
                    opacity: 0,
                    transform: 'translate(' +
                        (b.left + b.width / 2 - 14 - sx) +
                        'px,' +
                        (b.top + b.height / 2 - 14 - sy) +
                        'px) scale(.7)',
                },
            ], { duration: 350, delay: Math.min(260, delay), fill: 'both' });
            ani.onfinish = () => img.remove();
        }
        get simulating() {
            return !this.paused && !this.modal && !this.g.choice &&
                ((this.g.phase === 'battle' && !!this.battle) || this.g.phase === 'clear' || !!this.preview);
        }
        syncBackgroundTimer() {
            if (document.hidden && this.simulating) {
                this.backgroundTimer ?? (this.backgroundTimer = window.setInterval(this.tick, 250));
            }
            else if (this.backgroundTimer !== undefined) {
                window.clearInterval(this.backgroundTimer);
                this.backgroundTimer = undefined;
            }
        }
    }
    Rift.App = App;
})(Rift || (Rift = {}));
var Rift;
(function (Rift) {
    const esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    function drawModal(app) {
        const g = app.g, p = g.player, z = p.zones, ch = g.choice, root = app.el('modal-root');
        let title = '', body = '';
        if (ch) {
            if (app.lastChoice !== ch) {
                app.chosen = [];
                app.amount = 0;
                app.lastChoice = ch;
            }
            title = Rift.choiceTitles[ch.effect.action || ch.effect.op];
            const e = ch.effect;
            const shopChoice = e.op === 'alchemyShop';
            body = shopChoice
                ? `<p class="modal-intro">기본 가격 ${e.n}골드 이하 · 1장 무료 구매</p>`
                : `<p class="modal-intro"><b>${Rift.cards[ch.source.id].name}</b> · ${Rift.cards[ch.source.id].usage}</p>`;
            if (e.op === 'spend')
                body +=
                    '<div class="amounts">' +
                        Array.from({ length: ch.max + 1 }, (_, n) => `<button data-act="amount" data-index="${n}" class="${app.amount === n ? 'selected' : ''}">${Rift.miniCoin}${n}</button>`).join('') +
                        '</div>';
            else {
                const options = shopChoice
                    ? g.shop.flatMap((id, index) => id ? [{ id, index }] : [])
                    : ch.options.map(c => ({ id: c.id, index: c.uid }));
                body +=
                    (e.action === 'order' ? '<p class="helper">다음에 뽑을 카드부터 차례로 선택하세요.</p>' : '') +
                        '<div class="choose-list">' +
                        options
                            .map(({ id, index }) => {
                            const i = app.chosen.indexOf(index);
                            const card = Rift.cards[id];
                            const tags = e.filter === 'money' || e.filter === 'active' ? Rift.cardTags(card) : '';
                            const price = shopChoice || e.action === 'alchemy' ? ` · ${card.cost} G` : '';
                            return `<button data-act="choose" data-index="${index}" class="choose-item ${i >= 0 ? 'selected' : ''}" ${ch.eligible.includes(index) ? '' : 'disabled'}><img src="${Rift.art(card.icon, Rift.palette(id))}" alt=""><span><b>${card.name}${price}</b><small>${card.usage || card.passive}</small>${tags}</span><em>${i < 0 ? '◇' : i + 1}</em></button>`;
                        })
                            .join('') +
                        '</div>';
            }
            const valid = e.op === 'spend' || app.chosen.length >= ch.min, destructive = ['remove', 'salvage', 'alchemy', 'sacrifice'].includes(e.action);
            let confirmLabel = '선택 확정';
            if (destructive)
                confirmLabel = '선택한 카드 영구 제거';
            if (e.action === 'forge')
                confirmLabel = '선택한 카드 변환';
            if (shopChoice)
                confirmLabel = app.chosen.length ? '무료 구매' : '구매 건너뛰기';
            const target = e.action === 'alchemy' && ch.options.find(c => c.uid === app.chosen[0]);
            if (target && !g.shop.some(id => id && Rift.cards[id].cost <= Rift.cards[target.id].cost + 1))
                body += '<p class="helper">구매 가능한 상품이 없어 선택한 카드만 제거됩니다.</p>';
            body +=
                '<div class="dialog-bottom"><span>' +
                    (e.op === 'spend' ? app.amount + '골드' : app.chosen.length + ' / ' + ch.max + '장 선택') +
                    '</span><button class="primary" data-act="confirm" ' +
                    (valid ? '' : 'disabled') +
                    '>' +
                    confirmLabel +
                    '</button></div>';
        }
        else if (!app.modal) {
            root.innerHTML = '';
            document.body.classList.remove('has-modal');
            return;
        }
        else if (app.modal === 'codex') {
            const all = Object.values(Rift.cards);
            title = '전체 카드 도감 · ' + all.length + '종';
            body = Array.from(new Set(all.map(c => c.category)), category => {
                const entries = all.filter(c => c.category === category).map(c => `<button class="codex-card" data-act="inspect-card" data-card="${c.id}" aria-describedby="tip"><img src="${Rift.art(c.icon, Rift.palette(c.id))}" alt=""><span>${c.name}</span></button>`).join('');
                return `<section class="codex-group"><h3>${category}</h3><div class="codex-grid">${entries}</div></section>`;
            }).join('');
        }
        else if (app.modal === 'inventory') {
            title = '카드 영역';
            const current = app.inventory, all = current === 'all' ? Rift.owned(p) : z[current];
            const groups = {};
            all.forEach((c) => (groups[c.id] = (groups[c.id] || 0) + 1));
            body =
                '<div class="tabs">' +
                    ['all', ...Rift.activeZones, 'removed']
                        .map((k) => `<button class="${k === current ? 'active' : ''}" data-act="tab" data-zone="${k}">${k === 'all' ? '전체' : Rift.zoneNames[k]} <b>${k === 'all' ? Rift.owned(p).length : z[k].length}</b></button>`)
                        .join('') +
                    '</div>';
            body +=
                '<div class="catalog">' +
                    Object.keys(groups)
                        .sort((a, b) => Rift.cards[a].name.localeCompare(Rift.cards[b].name))
                        .map((id) => `<div class="catalog-card">${Rift.detailed(id)}<div class="copies">× ${groups[id]}</div></div>`)
                        .join('') +
                    '</div>' +
                    (!all.length ? '<p class="empty-list">이 영역에 카드가 없습니다.</p>' : '');
        }
        else if (app.modal === 'stats') {
            title = '플레이어 능력치';
            const a = p.attack;
            const rows = [
                ['체력', Math.ceil(p.hp) + ' / ' + a.maxHp],
                ['이동속도', (a.speed * Rift.config.combatPace * g.speed).toFixed(0)],
                ['공격력', +a.damage.toFixed(1)],
                ['초당 공격', +(a.rate * Rift.config.combatPace * g.speed).toFixed(2)],
                ['사거리', +a.range.toFixed(1)],
                ['투사체 속도', +(a.shotSpeed * Rift.config.combatPace * g.speed).toFixed(1)],
                ['넉백 거리', a.knockback],
                ['투사체 크기', +a.size.toFixed(2)],
                ['투사체 수', a.shots],
                ['치명타 확률', Math.round(a.crit * 100) + '%'],
                ['치명타 피해', a.critDamage + '배'],
                ['피해 감소', Math.round(a.resist * 100) + '%'],
                ['초당 체력 회복', a.regen],
            ];
            const breakdown = (v) => Object.entries(v).length
                ? Object.entries(v)
                    .map(([k, n]) => '<span class="tag">' + Rift.statLabels[k] + ' ' + Rift.valueText(k, n) + '</span>')
                    .join('')
                : '<span class="muted">없음</span>';
            body =
                '<div class="stats-grid">' +
                    rows.map(([s, n]) => '<div><span>' + s + '</span><b>' + n + '</b></div>').join('') +
                    '</div><h3>공격 형태 · ' +
                    a.form +
                    '</h3><h4>보유 강화</h4>' +
                    breakdown(a.held) +
                    '<h4>이번 웨이브 강화</h4>' +
                    breakdown(p.temp) +
                    '<h4>다음 라운드 예약</h4><p>추가 드로우 ' +
                    (p.pending.draw || 0) +
                    '장 · 골드 +' +
                    (p.pending.gold || 0) +
                    '</p><p>대기 중인 메아리 ' +
                    p.echo +
                    '회 · 대기 중인 시간 역행 ' +
                    p.rewind +
                    '회</p>';
        }
        else if (app.modal === 'help') {
            title = '플레이 가이드';
            body = `<div class="guide">
      <h3>${Rift.ic('shield')} 코어 방어</h3><p>플레이어를 조작해 중앙의 코어를 ${Rift.config.rounds}라운드까지 지키세요. 코어의 피해는 다음 라운드에도 유지됩니다.</p>
      <h3>${Rift.ic('cards')} 준비 단계</h3><p>매 라운드 5장을 뽑습니다. 동전을 눌러 골드를 얻고 상점 카드를 구매하세요. 남은 골드는 전투를 시작하면 사라집니다.</p>
      <p>카드를 누르면 태그와 효과를 확인하고 구매하거나 사용할 수 있습니다. 보유 효과는 구매한 순간부터 적용되며 같은 카드를 모으면 중첩됩니다.</p>
      <h3>${Rift.ic('aim')} 전투 단계</h3><p>WASD 또는 방향키로 이동합니다. 터치 화면에서는 전장을 누른 채 끌어 이동하세요. 사거리 안에서 가장 가까운 적을 자동으로 공격합니다.</p>
      <p>모든 예정 적을 처치하면 다음 라운드가 시작됩니다. 플레이어는 쓰러진 뒤 ${Rift.config.respawn}초 후 부활합니다. 첫 보스는 ${Rift.config.wave.firstBossRound}라운드에 등장하고, 이후 ${Rift.config.wave.bossEvery}라운드마다 등장합니다.</p>
      <h3>${Rift.ic('keyboard')} 단축키</h3><p>1–9 손패 사용 · Space 전투 일시정지 · Esc 창 닫기 · F2 개발자 패널</p></div>`;
        }
        else if (app.modal === 'settings') {
            title = '게임 설정';
            body =
                '<div class="settings-list"><div><span>효과음</span>' +
                    Rift.button('sound', Rift.ic(app.sound ? 'sound' : 'mute'), 'tool square', '효과음 전환') +
                    '</div><div><span>조작 및 게임 규칙</span>' +
                    Rift.button('help', Rift.ic('help') + ' 도움말', 'small-btn') +
                    '</div><div><span>개발자 테스트</span>' +
                    Rift.button('debug', Rift.ic('terminal') + ' 패널 열기', 'small-btn') +
                    '</div><div><span>현재 게임</span>' +
                    Rift.button('reset', '처음부터 시작', 'small-btn') +
                    '</div></div>';
        }
        else if (app.modal === 'reset') {
            title = '게임을 초기화할까요?';
            body =
                '<p>현재 덱과 라운드 진행 기록이 사라집니다.</p><div class="dialog-bottom">' +
                    Rift.button('close', '취소', 'small-btn') +
                    Rift.button('reset-yes', '초기화', 'primary') +
                    '</div>';
        }
        else if (app.modal === 'detail') {
            title = '카드 상세';
            body = '<div class="big-detail">' + Rift.detailed(app.detailId) + '</div>';
            const t = app.detailTarget;
            if (t?.act === 'shop') {
                const price = g.cost(app.detailId);
                body +=
                    '<div class="dialog-bottom"><span>보유 ' +
                        p.gold +
                        '골드</span><button data-act="detail-do" class="primary" ' +
                        (price > p.gold ? 'disabled' : '') +
                        '>' +
                        price +
                        '골드로 구매</button></div>';
            }
            if (t?.act === 'hand' && Rift.cards[app.detailId].use.length) {
                const card = p.zones.hand.find((c) => c.uid === t.index);
                const disabled = card && g.canPlay(card) ? '' : ' disabled';
                body += `<div class="dialog-bottom"><button data-act="detail-do" class="primary"${disabled}>카드 사용</button></div>`;
            }
        }
        else if (app.modal === 'wave') {
            title = '웨이브 ' + Rift.pad(g.round) + ' 적 구성';
            const battle = app.battle, pending = g.wave.slice(battle?.next || 0);
            const summary = battle
                ? `생존 ${battle.mobs.length} · 등장 예정 ${pending.length} · 처치 ${battle.kills}`
                : `등장 예정 ${pending.length}마리 · 마지막 등장 ${Rift.timeStr(g.wave[g.wave.length - 1].time / g.speed)}`;
            body =
                '<p>' +
                    summary +
                    '</p><div class="catalog">' +
                    Object.keys(Rift.enemies)
                        .filter((k) => g.wave.some((e) => e.type === k) || battle?.mobs.some((m) => m.type === k))
                        .map((k) => {
                        const remaining = pending.filter((e) => e.type === k).length;
                        const count = battle
                            ? `생존 ${battle.mobs.filter((m) => m.type === k).length} · 예정 ${remaining}`
                            : '×' + remaining;
                        return `<div class="catalog-card"><div class="detail-name"><img src="${Rift.art(k)}" alt=""><div><small>${Rift.enemies[k].role}</small><strong>${Rift.enemies[k].name}</strong></div><b>${count}</b></div></div>`;
                    })
                        .join('') +
                    '</div>';
        }
        else if (app.modal === 'debug') {
            title = '개발자 테스트';
            body = debugPanel(app);
        }
        const wide = app.modal === 'debug' || app.modal === 'codex';
        root.innerHTML = `<div class="shade"><section class="dialog ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-head"><h2>${Rift.ic(ch ? 'hand' : app.modal === 'debug' ? 'terminal' : app.modal === 'codex' ? 'book' : 'layer')}${title}</h2>${ch ? '' : Rift.button('close', Rift.ic('close'), 'tool square', '닫기')}</div><div class="dialog-content">${body}</div></section></div>`;
        document.body.classList.add('has-modal');
        const dialog = root.querySelector('.dialog');
        const slider = dialog.querySelector('#dbg-enemy-count');
        if (slider) {
            const output = dialog.querySelector('#dbg-enemy-count-value');
            const showCount = () => {
                const value = slider.valueAsNumber;
                output.value = `${value}배 · ${Rift.waveCounts(g.round, value).total}마리`;
                slider.setAttribute('aria-valuetext', output.value);
            };
            slider.oninput = showCount;
            slider.onchange = () => {
                g.setEnemyCountMultiplier(slider.valueAsNumber);
                slider.value = String(g.enemyCountMultiplier);
                showCount();
            };
            showCount();
        }
        dialog.tabIndex = -1;
        dialog.focus({ preventScroll: true });
        dialog.onkeydown = (ev) => {
            if (ev.key !== 'Tab')
                return;
            const els = dialog.querySelectorAll('button:not(:disabled),select,input,textarea');
            if (!els.length)
                return;
            if (ev.shiftKey && (document.activeElement === els[0] || document.activeElement === dialog)) {
                ev.preventDefault();
                els[els.length - 1].focus();
            }
            else if (!ev.shiftKey && document.activeElement === els[els.length - 1]) {
                ev.preventDefault();
                els[0].focus();
            }
        };
    }
    Rift.drawModal = drawModal;
    function debugPanel(app) {
        const g = app.g, p = g.player, z = p.zones, prep = g.ready, card = app.detailId || 'laser';
        const bs = (a, l, enabled = true) => '<button data-act="dbg-' +
            a +
            '" class="small-btn" ' +
            (enabled ? '' : 'disabled') +
            '>' +
            l +
            '</button>';
        const fl = (id, n, max) => `<input type="number" id="${id}" min="1" max="${max}" value="${n}">`;
        const { min, max, step } = Rift.config.wave.countMultiplier;
        return `<div class="debug-section"><h3>카드 및 재화</h3><div class="debug-line"><select id="dbg-card">${Object.values(Rift.cards)
            .map((c) => '<option value="' + c.id + '" ' + (c.id === card ? 'selected' : '') + '>' + c.name + '</option>')
            .join('')}</select>${fl('dbg-n', 1, 99)}${bs('gain', '버린 더미에 획득', prep)}${bs('money', '골드 추가', prep)}</div>
      <div class="debug-line"><select id="dbg-remove">${Rift.activeZones.flatMap((k) => z[k].map((c) => '<option value="' + k + '-' + c.uid + '">' + Rift.zoneNames[k] + ' · ' + Rift.cards[c.id].name + ' #' + c.uid + '</option>')).join('')}</select>${bs('remove', '선택 인스턴스 제거', prep)}</div>
      <label>테스트 손패 · 카드 ID 또는 이름을 쉼표로 구분<input id="dbg-hand" value="${z.hand.map((c) => c.id).join(', ')}"></label><div>${bs('hand', '손패 적용', prep)}</div>
      <label>덱 순서 · 다음 드로우부터 인스턴스 번호 입력<input id="dbg-order" value="${z.deck.map((c) => c.uid).join(', ')}"></label><div class="debug-line">${bs('order', '순서 적용', prep)}${bs('shuffle', '덱 셔플', prep)}${bs('draw', '강제 드로우', prep)}${bs('shop', '상점 갱신', prep)}</div></div>
      <div class="debug-section"><h3>웨이브 및 전투</h3><div class="debug-line"><span>라운드</span>${fl('dbg-round', g.round, Rift.config.rounds)}${bs('round', '이동')}<span>게임 속도</span><select id="dbg-speed">${[0.5, 1, 2, 5, 10, 20].map((n) => '<option ' + (g.speed === n ? 'selected' : '') + '>' + n + '</option>').join('')}</select>${bs('speed', '배속 적용')}</div>
      <div class="debug-density">
        <label for="dbg-enemy-count">몹 수 배율</label>
        <output id="dbg-enemy-count-value" for="dbg-enemy-count"></output>
        <input id="dbg-enemy-count" type="range" min="${min}" max="${max}" step="${step}" value="${g.enemyCountMultiplier}" ${prep ? '' : 'disabled'}>
      </div>
      <div class="debug-line"><select id="dbg-mob">${Object.entries(Rift.enemies)
            .map(([k, v]) => '<option value="' + k + '">' + v.name + '</option>')
            .join('')}</select>${bs('spawn', '전투 중 소환', g.phase === 'battle')}${bs('preview', '공격 조합 시험', prep)}</div>
      <div class="debug-line">${bs('core', '코어 회복')}${bs('heal', '플레이어 회복')}${bs('god', '무적 ' + (g.invincible ? '켜짐' : '꺼짐'))}${Rift.button('reset', '전체 초기화', 'small-btn')}</div></div>`;
    }
    function debugAction(app, act) {
        if (!app.devEnabled || app.modal !== 'debug' || app.g.choice)
            return;
        const g = app.g, p = g.player, z = p.zones;
        const val = (id) => app.el('dbg-' + id).value.trim(), amt = (id, cap) => Rift.clamp(Math.floor(Number(val(id)) || 1), 1, cap);
        const card = val('card'), n = amt('n', 99);
        app.detailId = card;
        switch (act) {
            case 'dbg-gain':
                for (let i = 0; i < n; i++)
                    g.gain(card);
                break;
            case 'dbg-money':
                p.gold += n;
                g.rebuild();
                break;
            case 'dbg-remove': {
                const [zone, uid] = val('remove').split('-');
                const c = z[zone]?.find((c) => c.uid === Number(uid));
                if (c)
                    g.move(c, zone, 'removed');
                break;
            }
            case 'dbg-hand': {
                const ids = val('hand')
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((t) => Rift.cards[t]?.id || Object.values(Rift.cards).find((c) => c.name === t)?.id);
                if (ids.some((id) => !id)) {
                    app.toast('카드 ID 또는 이름을 확인하세요.');
                    return;
                }
                for (const c of [...z.hand])
                    g.move(c, 'hand', 'discard');
                for (const id of ids) {
                    const group = ['deck', 'discard'].find((s) => z[s].some((c) => c.id === id));
                    if (group)
                        g.move(z[group].find((c) => c.id === id), group, 'hand');
                    else
                        g.gain(id, 'hand');
                }
                break;
            }
            case 'dbg-order': {
                const ids = val('order')
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map(Number);
                if (ids.length !== z.deck.length ||
                    new Set(ids).size !== ids.length ||
                    ids.some((uid) => !z.deck.some((c) => c.uid === uid))) {
                    app.toast('현재 덱의 모든 인스턴스 번호를 한 번씩 입력하세요.');
                    return;
                }
                z.deck = ids.map((uid) => z.deck.find((c) => c.uid === uid));
                break;
            }
            case 'dbg-shuffle':
                g.shuffleDeck();
                break;
            case 'dbg-draw':
                g.draw(n);
                break;
            case 'dbg-shop':
                g.refresh();
                break;
            case 'dbg-round': {
                const round = amt('round', Rift.config.rounds);
                for (const k of ['hand', 'used'])
                    for (const c of [...z[k]])
                        g.move(c, k, 'discard');
                g.round = round;
                g.core = Math.max(1, g.core);
                g.beginRound();
                app.battle = app.preview = null;
                app.paused = false;
                break;
            }
            case 'dbg-speed':
                g.speed = Number(val('speed'));
                break;
            case 'dbg-spawn':
                if (g.phase === 'battle')
                    app.battle?.spawn(val('mob'));
                break;
            case 'dbg-core':
                g.core = Rift.config.coreHp;
                break;
            case 'dbg-heal':
                p.dead = 0;
                p.hp = p.attack.maxHp;
                break;
            case 'dbg-god':
                g.invincible = !g.invincible;
                break;
            case 'dbg-preview':
                app.close();
                app.testAttack();
                return;
        }
        app.render();
        app.toast('테스트 설정을 적용했습니다.');
    }
    Rift.debugAction = debugAction;
})(Rift || (Rift = {}));
if (typeof document !== 'undefined')
    window.addEventListener('DOMContentLoaded', () => new Rift.App());
