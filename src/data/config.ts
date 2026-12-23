namespace Rift {
  export type Phase = 'prep' | 'battle' | 'clear' | 'lost' | 'won';
  export type Zone = 'deck' | 'hand' | 'used' | 'discard' | 'reserve' | 'removed';
  export const activeZones: Zone[] = ['deck', 'hand', 'used', 'discard', 'reserve'];
  export const zoneNames: Record<Zone, string> = {
    deck: '드로우 덱',
    hand: '손패',
    used: '사용 영역',
    discard: '버린 더미',
    reserve: '보관 영역',
    removed: '영구 제거',
  };
  export const config = {
    rounds: 40,
    combatPace: 1.7,
    handSize: 5,
    coreHp: 300,
    respawn: 5,
    invulnerability: 0.8,
    world: { w: 1000, h: 500 },
    startDeck: { coin: 7, mana: 3 } as Record<string, number>,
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
      bossEvery: 5,
      healthGrowth: 0.064,
      damageGrowth: 0.04,
    },
    shopPool: null as string[] | null,
    shop: { fixed: ['silver', 'gold', 'mana'], randomSlots: 5, rerollCost: 1 },
    clearTime: 3,
  };
  export const enemies = {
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
  export type Species = keyof typeof enemies;
  export type Entry = { type: Species; time: number };
  export const waveBands: { from: number; weights: Partial<Record<Species, number>> }[] = [
    { from: 1, weights: { grunt: 0.43, runner: 0.19, swarm: 0.38 } },
    { from: 3, weights: { grunt: 0.32, runner: 0.18, swarm: 0.41, armor: 0.09 } },
    { from: 5, weights: { grunt: 0.28, runner: 0.15, armor: 0.10, swarm: 0.42, hunter: 0.05 } },
    { from: 11, weights: { grunt: 0.21, runner: 0.14, armor: 0.14, swarm: 0.41, hunter: 0.10 } },
    { from: 21, weights: { grunt: 0.17, runner: 0.13, armor: 0.14, swarm: 0.31, hunter: 0.10, lancer: 0.15 } },
    { from: 26, weights: { grunt: 0.14, runner: 0.10, armor: 0.12, swarm: 0.29, hunter: 0.10, lancer: 0.16, bastion: 0.09 } },
    { from: 31, weights: { grunt: 0.10, runner: 0.09, armor: 0.10, swarm: 0.22, hunter: 0.10, lancer: 0.17, bastion: 0.10, spore: 0.12 } },
    { from: 36, weights: { grunt: 0.08, runner: 0.06, armor: 0.07, swarm: 0.18, hunter: 0.10, lancer: 0.19, bastion: 0.15, spore: 0.17 } },
  ];
  export function shuffled<T>(values: T[], rng = Math.random): T[] {
    const a = [...values];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  export function stageCountMultiplier(round: number) {
    return round > 30 ? 1.25 : round > 20 ? 1 : 0.75;
  }
  export function waveCounts(round: number, countMultiplier = stageCountMultiplier(round)) {
    const w = config.wave;
    const bosses = round % w.bossEvery === 0 ? 1 : 0;
    const base = Math.round((w.firstCount + w.growth * (round - 1) + bosses) * w.baseMultiplier);
    return { bosses, total: Math.max(bosses, Math.round(base * countMultiplier)) };
  }
  export function schedule(round: number, rng = Math.random, countMultiplier = stageCountMultiplier(round)): Entry[] {
    const w = config.wave,
      counts = waveCounts(round, countMultiplier),
      total = counts.total - counts.bosses,
      types: Species[] = [];
    const band = waveBands.filter((b) => b.from <= round).slice(-1)[0];
    for (const [type, weight] of Object.entries(band.weights))
      for (let i = 0; i < Math.floor(total * weight!); i++) types.push(type as Species);
    while (types.length < total) types.push('grunt');
    const seq = shuffled(types, rng);
    // Small squads enter together. Scheduled reinforcements keep the wave alive.
    const span = Math.min(116, w.firstDuration + (round - 1) * w.durationGrowth);
    const squadOffset = (i: number) => Math.floor(i / w.squadSize) * w.squadSize + (i % w.squadSize) * 0.23;
    const lastOffset = total > 1 ? squadOffset(total - 1) : 1;
    const result: Entry[] = seq.map((type, i) => ({
      type,
      time: span * (squadOffset(i) / lastOffset),
    }));
    if (counts.bosses) result.push({ type: 'boss', time: span });
    return result;
  }
}
