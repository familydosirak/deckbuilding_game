namespace Rift {
  export type Instance = { uid: number; id: string; bought: number };
  export type Point = { x: number; y: number };
  export type Player = {
    zones: Record<Zone, Instance[]>;
    gold: number;
    hp: number;
    temp: Values;
    pending: Values;
    discount: number;
    echo: number;
    rewind: number;
    x: number;
    y: number;
    dead: number;
    immune: number;
    attack: Attack;
  };
  export type Attack = typeof config.base & { form: string; held: Values; mods: Values };
  export type Choice = {
    effect: Effect;
    source: Instance;
    options: Instance[];
    eligible: number[];
    min: number;
    max: number;
  };
  export type GameEvent = {
    type: string;
    from?: string;
    to?: string;
    id?: string;
    uid?: number;
    text?: string;
  };
  export function owned(p: Player) {
    return activeZones.flatMap((z) => p.zones[z]);
  }
  export function isPureUpgrade(c: Instance) {
    return cards[c.id].tags.includes('순수 강화');
  }
  export function buildAttack(p: Player): Attack {
    const held: Values = {};
    const quantities: Values = {};
    for (const instance of owned(p)) quantities[instance.id] = (quantities[instance.id] || 0) + 1;
    for (const id of Object.keys(quantities).sort()) {
      for (const [stat, amount] of Object.entries(cards[id].held)) {
        held[stat] = (held[stat] || 0) + amount * quantities[id];
      }
    }
    const m = { ...held };
    for (const [k, v] of Object.entries(p.temp)) m[k] = (m[k] || 0) + v;
    const v = (k: string) => m[k] || 0,
      b = config.base;
    const form = m.laser ? (m.chain ? '연쇄 광선' : '레이저') : m.chain ? '연쇄 번개' : '투사체';
    return {
      ...b,
      damage: (b.damage + v('damage') + p.gold * v('damagePerGold')) *
        (1 + v('damagePct')) * multishotDamageFactor(v('multiDamage')),
      rate: b.rate * (1 + v('ratePct')),
      maxHp: b.maxHp + v('maxHp'),
      size: b.size * (1 + v('sizePct')),
      range: b.range * (1 + v('rangePct')),
      shotSpeed: b.shotSpeed * (1 + v('shotSpeedPct')),
      knockback: b.knockback + v('knockback'),
      speed: b.speed * (1 + v('speedPct')),
      shots: b.shots + v('shots'),
      crit: Math.min(config.caps.crit, b.crit + v('crit')),
      resist: Math.min(config.caps.resist, b.resist + v('resist')),
      regen: b.regen + v('regen'),
      form: m.saw ? '회전 ' + form : form === '투사체' ? '기본 투사체' : form,
      held,
      mods: m,
    };
  }
  export class Game {
    phase: Phase = 'prep';
    round = 1;
    core = config.coreHp;
    shop: string[] = [];
    wave: Entry[] = [];
    enemyCountMultiplier = 1;
    uid = 0;
    choice: Choice | null = null;
    resolving = false;
    events: GameEvent[] = [];
    player: Player;
    resolver: EffectResolver;
    outcome = { kills: 0, coreDamage: 0 };
    timer = 0;
    roundCore = config.coreHp;
    rng: () => number;
    speed = 2;
    invincible = false;
    constructor(rng = Math.random) {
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
        attack: null as unknown as Attack,
      };
      this.resolver = new EffectResolver(this);
      for (const [id, n] of Object.entries(config.startDeck))
        for (let i = 0; i < n; i++) this.gain(id, 'deck');
      this.shuffleDeck();
      this.beginRound();
    }
    get ready() {
      return this.phase === 'prep' && !this.resolving && !this.choice;
    }
    setEnemyCountMultiplier(value: number) {
      const { min, max, step } = config.wave.countMultiplier;
      if (!this.ready || value < min || value > max || !Number.isInteger((value - min) / step)) return false;
      if (this.enemyCountMultiplier !== value) this.wave = schedule(this.round, this.rng, value);
      this.enemyCountMultiplier = value;
      return true;
    }
    emit(event: GameEvent) {
      this.events.push(event);
    }
    gain(id: string, z: Zone = 'discard', bought = 0) {
      const c = { id, uid: ++this.uid, bought };
      this.player.zones[z].push(c);
      this.rebuild();
      return c;
    }
    move(c: Instance, from: Zone, to: Zone) {
      const src = this.player.zones[from],
        i = src.indexOf(c);
      if (i < 0) return;
      src.splice(i, 1);
      if (to === 'deck') this.player.zones.deck.unshift(c);
      else this.player.zones[to].push(c);
      this.emit({ type: 'move', from, to, id: c.id, uid: c.uid });
      if (to === 'removed') this.rebuild();
    }
    rebuild() {
      const p = this.player,
        old = p.attack?.maxHp || config.base.maxHp;
      p.attack = buildAttack(p);
      p.hp = Math.max(0, Math.min(p.attack.maxHp, p.hp + Math.max(0, p.attack.maxHp - old)));
    }
    shuffleDeck() {
      this.player.zones.deck = shuffled(this.player.zones.deck, this.rng);
      this.emit({ type: 'shuffle' });
    }
    draw(n = 1) {
      const z = this.player.zones;
      for (let i = 0; i < n; i++) {
        if (!z.deck.length) {
          if (!z.discard.length) break;
          z.deck = z.discard.splice(0);
          this.shuffleDeck();
        }
        this.move(z.deck[0], 'deck', 'hand');
      }
    }
    pool() {
      return Object.values(cards).filter(
        (c) =>
          c.sale &&
          c.weight > 0 &&
          !config.shop.fixed.includes(c.id) &&
          (!config.shopPool || config.shopPool.includes(c.id)),
      );
    }
    roll() {
      const pool = this.pool();
      if (!pool.length) return '';
      let r = this.rng() * pool.reduce((a, c) => a + c.weight, 0);
      return (pool.find((c) => (r -= c.weight) < 0) || pool[pool.length - 1]).id;
    }
    refresh() {
      this.shop = [
        ...config.shop.fixed,
        ...Array.from({ length: config.shop.randomSlots }, () => this.roll()),
      ];
    }
    get canRerollShop() {
      return this.ready && this.player.gold >= config.shop.rerollCost && this.pool().length > 0;
    }
    rerollShop() {
      if (!this.canRerollShop) return false;
      this.refresh();
      this.player.gold -= config.shop.rerollCost;
      if (this.player.temp.damagePerGold) this.rebuild();
      return true;
    }
    cost(id: string) {
      return Math.max(0, cards[id].cost - this.player.discount);
    }
    buy(slot: number) {
      const id = this.shop[slot];
      if (!this.ready || !id || this.player.gold < this.cost(id)) return false;
      this.player.gold -= this.cost(id);
      this.player.discount = 0;
      this.collectShopCard(slot);
      return true;
    }
    collectShopCard(slot: number) {
      const id = this.shop[slot];
      const c = this.gain(id, 'discard', this.round);
      if (slot >= config.shop.fixed.length) this.shop[slot] = this.roll();
      this.emit({ type: 'buy', id, uid: c.uid, from: 'shop' + slot, to: 'discard' });
    }
    canPlay(c: Instance) {
      const hand = this.player.zones.hand;
      return this.ready && hand.includes(c) && cards[c.id].use.length > 0 &&
        (c.id !== 'sacrifice' || hand.some(isPureUpgrade));
    }
    play(uid: number) {
      const c = this.player.zones.hand.find((x) => x.uid === uid);
      if (!c || !this.canPlay(c)) return false;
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
      if (Object.values(p.pending).some(Boolean)) this.emit({ type: 'notice', text: '예약 효과 발동' });
      this.draw(config.handSize + (p.pending.draw || 0));
      p.pending = {};
      this.refresh();
      this.wave = schedule(this.round, this.rng, this.enemyCountMultiplier);
      this.roundCore = this.core;
    }
    start() {
      if (!this.ready) return false;
      const p = this.player;
      for (const z of ['hand', 'used'] as Zone[]) for (const c of [...p.zones[z]]) this.move(c, z, 'discard');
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
    finish(kills: number) {
      if (this.phase !== 'battle') return;
      this.outcome = { kills, coreDamage: Math.max(0, this.roundCore - this.core) };
      this.player.temp = {};
      this.rebuild();
      this.phase = this.round >= config.rounds ? 'won' : 'clear';
      this.timer = config.clearTime;
    }
    advance(dt: number) {
      if (this.phase !== 'clear') return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.round++;
        this.beginRound();
      }
    }
  }
}
