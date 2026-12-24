namespace Rift {
  const forgeUpgrades: Record<string, string> = { coin: 'silver', silver: 'gold' };
  export const choiceTitles: Record<string, string> = {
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
  export class EffectResolver {
    private queue: { e: Effect; source: Instance }[] = [];
    private playedDraw = new Set<number>();
    constructor(private g: Game) {}
    reset() {
      this.queue = [];
      this.playedDraw.clear();
    }
    play(source: Instance) {
      const p = this.g.player,
        def = cards[source.id],
        copies = def.tags.includes('복제') ? 0 : p.echo;
      if (!def.tags.includes('복제')) p.echo = 0;
      const rewind = p.rewind > 0;
      if (rewind) p.rewind--;
      if (def.tags.includes('드로우')) this.playedDraw.add(source.uid);
      for (let i = 0; i <= copies; i++) for (const e of def.use) this.queue.push({ e, source });
      if (rewind) this.queue.push({ e: { op: 'returnPlayed', n: 1 }, source });
      this.drain();
    }
    private drain() {
      const g = this.g;
      g.resolving = true;
      while (this.queue.length && !g.choice) {
        const next = this.queue.shift()!;
        this.apply(next.e, next.source);
      }
      g.resolving = !!g.choice;
      g.rebuild();
    }
    private eligible(c: Instance, filter: string | undefined) {
      if (filter === 'pure') return isPureUpgrade(c);
      return filter === 'money'
        ? cards[c.id].tags.includes('재화')
        : filter === 'active'
          ? cards[c.id].tags.includes('사용 효과')
          : filter === 'bought'
            ? c.bought === this.g.round
            : filter === 'forgeable'
              ? c.id in forgeUpgrades
              : true;
    }
    private apply(e: Effect, source: Instance) {
      const g = this.g,
        p = g.player,
        z = p.zones;
      let n = e.n;
      if (e.chance !== undefined && g.rng() >= e.chance) return;
      if (e.if) {
        const yes: Record<string, boolean> = {
          smallDeck: z.deck.length <= 7,
          largeOwned: owned(p).length >= 20,
          rich: p.gold >= 3,
          smallHand: z.hand.length <= 2,
        };
        if (!yes[e.if]) n = e.otherwise || 0;
      }
      if (e.factor === 'pure') n *= z.hand.filter((c) => this.eligible(c, 'pure')).length;
      if (e.factor === 'playedDraw')
        n *= this.playedDraw.size - Number(this.playedDraw.has(source.uid));
      if (e.cap) n = Math.min(n, e.cap);
      switch (e.op) {
        case 'gold':
          p.gold += n;
          break;
        case 'draw':
          g.draw(n);
          break;
        case 'redrawHand': {
          const hand = z.hand.slice();
          for (const card of hand) g.move(card, 'hand', 'discard');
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
          p.temp[e.key!] = (p.temp[e.key!] || 0) + n;
          break;
        case 'next':
          p.pending[e.key!] = (p.pending[e.key!] || 0) + n;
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
            if (hit) break;
          }
          break;
        case 'random':
          for (const c of shuffled(
            z[e.zone!].filter((c) => this.eligible(c, e.filter)),
            g.rng,
          ).slice(0, n))
            g.move(c, e.zone!, e.action as Zone);
          break;
        case 'spend':
          if (p.gold > 0)
            g.choice = { effect: e, source, options: [], eligible: [], min: 0, max: Math.min(n, p.gold) };
          break;
        case 'select': {
          const group = z[e.zone!].slice(0, e.limit || undefined);
          const opts =
            e.zone === 'deck' && !e.limit
              ? group.sort((a, b) => cards[a.id].name.localeCompare(cards[b.id].name) || a.uid - b.uid)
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
    choose(ids: number[], amount = 0) {
      const g = this.g,
        p = g.player,
        ch = g.choice;
      if (!ch) return false;
      const e = ch.effect;
      if (e.op === 'spend') {
        if (!Number.isInteger(amount) || amount < 0 || amount > ch.max) return false;
        p.gold -= amount;
        p.temp[e.key!] = (p.temp[e.key!] || 0) + amount * Number(e.factor);
      } else if (e.op === 'alchemyShop') {
        if (ids.length > 1) return false;
        if (ids.length) {
          const slot = ids[0], id = g.shop[slot];
          if (!ch.eligible.includes(slot) || !id || cards[id].cost > e.n) return false;
          g.collectShopCard(slot);
        }
      } else {
        if (
          ids.length < ch.min ||
          ids.length > ch.max ||
          new Set(ids).size !== ids.length ||
          ids.some((i) => !ch.eligible.includes(i))
        )
          return false;
        const selected = ids.map((i) => ch.options.find((c) => c.uid === i)!);
        if (e.action === 'alchemy') {
          const target = selected[0], limit = cards[target.id].cost + 1;
          g.move(target, 'hand', 'removed');
          const slots = g.shop.flatMap((id, slot) => id && cards[id].cost <= limit ? [slot] : []);
          if (slots.length) {
            g.choice = { effect: { op: 'alchemyShop', n: limit }, source: ch.source,
              options: [], eligible: slots, min: 0, max: 1 };
            return true;
          }
          g.emit({ type: 'notice', text: '현재 상점에 ' + limit + '골드 이하 상품이 없습니다.' });
        } else if (e.action === 'order') {
          p.zones.deck = [...selected, ...p.zones.deck.filter((c) => !ids.includes(c.uid))];
          g.emit({ type: 'notice', text: '덱 위 순서 변경' });
        } else
          for (const c of selected) {
            if (e.action === 'forge') {
              g.move(c, e.zone!, 'removed');
              const upgrade = g.gain(forgeUpgrades[c.id]);
              g.emit({ type: 'move', id: upgrade.id, uid: upgrade.uid, from: 'removed', to: 'discard' });
            } else if (['remove', 'salvage', 'sacrifice'].includes(e.action!)) {
              g.move(c, e.zone!, 'removed');
              if (e.action === 'salvage') p.gold += Math.floor(cards[c.id].cost / 2);
              if (e.action === 'sacrifice') p.gold += 2;
            } else g.move(c, e.zone!, e.action === 'redraw' ? 'discard' : (e.action as Zone));
          }
        if (e.action === 'redraw') g.draw(selected.length);
      }
      g.choice = null;
      this.drain();
      return true;
    }
  }
}
