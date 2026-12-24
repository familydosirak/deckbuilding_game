const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const R = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../dist/game.js'), 'utf8') + '\nRift;');
let tests = 0;
function test(name, fn) {
  fn();
  tests++;
  console.log('PASS ' + name);
}
function seeded(seed) {
  return () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
}
function empty() {
  const g = new R.Game(seeded(12));
  for (const k in g.player.zones) g.player.zones[k] = [];
  g.events = [];
  g.rebuild();
  return g;
}
function play(g, id) {
  const c = g.gain(id, 'hand');
  assert.ok(g.play(c.uid));
  return c;
}
function choose(g, i = 0) {
  const c = g.choice;
  assert.ok(c);
  const count = c.effect.op === 'alchemyShop' ? 1 : c.min;
  assert.ok(g.resolver.choose(c.eligible.slice(i, i + count), 0));
}
function battle(g) {
  assert.ok(g.start());
  assert.equal(g.phase, 'battle');
  return new R.Battle(g);
}
function unique(g) {
  const all = Object.values(g.player.zones).flat();
  assert.equal(new Set(all.map((c) => c.uid)).size, all.length);
}
test('card definitions, weighted shop and configurable pool', () => {
  const g = new R.Game(seeded(7));
  assert.equal(Object.keys(R.cards).length, 75);
  assert.equal(g.pool().length, 70);
  for (const id of ['reserve', 'fire', 'poison', 'repair', 'preorder']) assert.ok(!R.cards[id]);
  assert.equal(g.cost('coin'), 1);
  assert.equal(g.cost('sword'), 5);
  assert.equal(g.cost('alchemy'), 4);
  assert.equal(g.cost('study'), 4);
  assert.equal(g.gain('critical').id, 'critical');
  assert.equal(g.player.attack.crit, 0.2);
  for (const c of Object.values(R.cards)) {
    assert.ok(c.name && c.icon);
    assert.ok(!c.sale || c.cost > 0);
    assert.ok(!('regen' in c.held) && !('resist' in c.held));
    assert.ok(!('speedPct' in c.held) && !('maxHp' in c.held));
    if (c.cost >= 4 && !R.config.shop.fixed.includes(c.id)) assert.ok(c.passive, c.name);
  }
  for (const [stat, amount, ids] of [
    ['damage', 10, ['library', 'greed', 'detect', 'recover', 'alchemy', 'cycle', 'study', 'ledger', 'collector', 'capital', 'capacitor']],
    ['ratePct', 0.1, ['research', 'treasure', 'longinvest', 'insight', 'minimal', 'echo']],
    ['crit', 0.1, ['wisdom', 'refit', 'redraw', 'search', 'regain']],
    ['rangePct', 0.1, ['scan', 'purify', 'forget', 'focus', 'convert']],
  ]) {
    for (const id of ids) assert.deepEqual({ ...R.cards[id].held }, { [stat]: amount }, id);
  }
  R.config.shopPool = ['sword', 'ring'];
  g.refresh();
  assert.equal(g.shop.slice(0, 5).join(','), 'coin,silver,gold,mana,sword');
  assert.ok(g.shop.slice(5).every((c) => c === 'ring'));
  R.config.shopPool = null;
});
test('pure upgrades in hand determine ledger draws and grant gold', () => {
  const g = empty(), p = g.player, z = p.zones;
  assert.ok(g.pool().some(c => c.id === 'ledger' && c.tags.includes('드로우')));
  assert.ok(g.pool().some(c => c.id === 'grant' && c.tags.includes('재화')));
  assert.equal(g.cost('ledger'), 5);
  assert.equal(g.cost('grant'), 3);

  const stock = ['coin', 'sword', 'silver', 'mana', 'mana'].map(id => g.gain(id, 'deck'));
  play(g, 'ledger');
  play(g, 'grant');
  assert.equal(z.hand.length, 0);
  assert.equal(p.gold, 0);

  const grant = g.gain('grant', 'hand');
  for (const id of ['coin', 'coin', 'treasure', 'mana', 'mana', 'ready']) g.gain(id, 'hand');
  const handBefore = Array.from(z.hand);
  play(g, 'ledger');
  assert.deepEqual(Array.from(z.hand), [...handBefore, ...stock.slice(0, 2)]);
  assert.deepEqual(Array.from(z.deck), stock.slice(2));
  assert.ok(g.play(grant.uid));
  assert.equal(p.gold, 3); // Two copies of mana and one sword.
  unique(g);
});
test('draw three, redraw the remaining hand, treasure income and wisdom price', () => {
  const g = empty(), p = g.player, z = p.zones;
  assert.equal(g.cost('wisdom'), 4);
  assert.equal(g.cost('treasure'), 4);
  for (const id of ['redraw', 'research']) {
    assert.ok(g.pool().some(c => c.id === id));
    assert.ok(R.cards[id].tags.includes('드로우'));
  }
  assert.ok(R.cards.treasure.tags.includes('재화'));

  const mana = g.gain('mana', 'deck');
  play(g, 'treasure');
  assert.equal(p.gold, 1);
  assert.equal(z.deck[0], mana);
  const silver = g.gain('silver', 'deck');
  play(g, 'treasure');
  assert.equal(p.gold, 2);
  assert.equal(z.hand[0], silver);
  const draws = [mana, g.gain('sword', 'deck'), g.gain('coin', 'deck')];
  const next = g.gain('gold', 'deck');
  play(g, 'research');
  assert.deepEqual(Array.from(z.hand), [silver, ...draws]);
  assert.equal(z.deck[0], next);

  g.gain('ice', 'hand');
  g.gain('pierce', 'hand');
  const previous = Array.from(z.hand);
  const replacement = [next, ...previous.slice(1).map(() => g.gain('coin', 'deck'))];
  const source = play(g, 'redraw');
  assert.ok(g.ready && z.used.includes(source));
  assert.deepEqual(Array.from(z.discard), previous);
  assert.deepEqual(Array.from(z.hand), replacement);

  const h = empty(), zones = h.player.zones;
  const coin = h.gain('coin', 'deck');
  play(h, 'redraw');
  assert.equal(zones.hand.length, 0);
  assert.equal(zones.deck[0], coin);
  h.draw();
  play(h, 'redraw');
  assert.deepEqual(Array.from(zones.hand), [coin]);
  unique(h);
});
test('fixed stock, free round refresh and one-gold shop rerolls', () => {
  const g = empty(),
    p = g.player;
  const stock = g.shop.join(',');
  p.gold = 34;
  for (const slot of [0, 1, 0, 1, 2, 2, 3, 4, 3, 4]) assert.ok(g.buy(slot));
  assert.equal(p.gold, 0);
  assert.equal(g.shop.join(','), stock);
  assert.equal(p.zones.discard.map((c) => c.id).join(','), 'coin,silver,coin,silver,gold,gold,mana,sword,mana,sword');
  assert.equal(p.attack.damage, R.config.base.damage + 70);
  assert.ok(!g.buy(0));
  assert.equal(g.shop.join(','), stock);
  p.discount = 2;
  assert.equal(g.rerollShop(), false);
  assert.equal(g.shop.join(','), stock);
  p.gold = 1;
  assert.ok(g.rerollShop());
  assert.equal(p.gold, 0);
  assert.equal(p.discount, 2);
  assert.equal(g.shop.length, 10);
  assert.equal(g.shop.slice(0, 5).join(','), 'coin,silver,gold,mana,sword');
  assert.notEqual(g.shop.join(','), stock);
  assert.equal(p.zones.discard.map((c) => c.id).join(','), 'coin,silver,coin,silver,gold,gold,mana,sword,mana,sword');
  for (const refresh of [() => g.refresh(), () => g.beginRound()]) {
    refresh();
    assert.equal(p.gold, 0);
    assert.equal(g.shop.length, 10);
    assert.equal(g.shop.slice(0, 5).join(','), 'coin,silver,gold,mana,sword');
    assert.ok(g.shop.slice(5).every((id) => !R.config.shop.fixed.includes(id)));
  }
  assert.ok(g.start());
  p.gold = 1;
  assert.equal(g.rerollShop(), false);
  assert.equal(p.gold, 1);
});
test('starting 7 coins + 3 mana, draw five, passive stats', () => {
  const g = new R.Game(seeded(7)),
    p = g.player;
  assert.equal(R.owned(p).length, 10);
  assert.equal(p.zones.hand.length, 5);
  assert.equal(R.owned(p).filter((c) => c.id === 'coin').length, 7);
  assert.equal(R.config.base.damage, 60);
  assert.equal(p.attack.damage, 90);
  assert.equal(p.attack.rate, 2.08);
  g.gain('sword');
  assert.equal(p.attack.damage, 115);
  play(g, 'ready');
  assert.equal(p.attack.damage, (115 + 10) * 1.25);
  unique(g);
});
test('gold capacitor locks the final balance into damage for exactly one wave', () => {
  const g = empty(), p = g.player;
  p.gold = 2;
  play(g, 'echo');
  play(g, 'capacitor');
  play(g, 'silver');
  assert.equal(p.attack.damage, 150);
  assert.ok(g.rerollShop());
  assert.equal(p.gold, 3);
  assert.equal(p.attack.damage, 130);
  battle(g);
  assert.equal(p.attack.damage, 130);
  assert.equal(p.gold, 0);
  g.rebuild();
  assert.equal(p.attack.damage, 130);
  g.finish(0);
  assert.equal(p.attack.damage, 70);
  g.advance(R.config.clearTime);
  p.gold = 5;
  battle(g);
  assert.equal(p.attack.damage, 70);
  const h = empty();
  play(h, 'capacitor');
  battle(h);
  assert.equal(h.player.attack.damage, 70);
});
test('used pile excluded from shuffle, cleanup, gold reset and no combat rewards', () => {
  const g = empty(),
    p = g.player;
  p.gold = 1;
  const c = play(g, 'coin');
  g.gain('silver', 'discard');
  g.draw(9);
  assert.equal(p.zones.hand.length, 1);
  assert.ok(!g.play(c.uid));
  assert.equal(p.gold, 2);
  const b = battle(g);
  assert.equal(p.gold, 0);
  assert.equal(p.zones.used.length + p.zones.hand.length, 0);
  g.wave = [];
  b.step(0.01);
  assert.equal(g.phase, 'clear');
  assert.equal(p.gold, 0);
  g.advance(4);
  assert.equal(g.round, 2);
  assert.equal(p.zones.hand.length, 2);
  unique(g);
});
test('shop purchase, immediate replacement, passive gain/removal and purchased-card recovery', () => {
  const g = empty(),
    p = g.player;
  g.shop[5] = 'multi';
  assert.ok(!g.buy(5));
  p.gold = 5;
  assert.ok(g.buy(5));
  assert.equal(p.gold, 0);
  assert.equal(g.shop.length, 10);
  assert.ok(R.cards[g.shop[5]].sale);
  assert.equal(p.attack.shots, 2);
  assert.equal(p.zones.discard[0].bought, 1);
  play(g, 'invest');
  choose(g);
  assert.equal(p.gold, 1);
  assert.equal(p.zones.deck[0].id, 'multi');
  g.draw();
  play(g, 'purify');
  choose(g);
  assert.equal(p.attack.shots, 1);
});
test('deck inspection preserves order, never reshuffles, and locks other actions', () => {
  const g = empty(),
    p = g.player;
  const cards = ['silver', 'ready', 'coin', 'ice'].map((id) => g.gain(id, 'deck'));
  g.gain('gold', 'discard');
  play(g, 'foresight');
  assert.ok(!g.start());
  assert.ok(!g.buy(0));
  assert.ok(!g.resolver.choose([cards[0].uid]));
  assert.ok(g.resolver.choose([cards[2].uid, cards[0].uid, cards[1].uid]));
  assert.equal(p.zones.deck[3], cards[3]);
  play(g, 'search');
  choose(g, 1);
  assert.equal(p.zones.hand[0].id, 'silver');
  assert.equal(p.zones.deck.map((c) => c.id).join(','), 'coin,ready,ice');
  p.zones.deck = [];
  play(g, 'search');
  assert.ok(g.ready);
  assert.equal(p.zones.discard.length, 1);
});
test('forge and alchemy with chosen shop stock, printed price limits and fixed slots', () => {
  const g = empty(),
    p = g.player;
  g.gain('coin', 'hand');
  play(g, 'forge');
  choose(g);
  assert.equal(p.zones.discard[0].id, 'silver');
  const silver = p.zones.discard[0];
  g.move(silver, 'discard', 'hand');
  const gold = g.gain('gold', 'hand');
  play(g, 'forge');
  assert.deepEqual(Array.from(g.choice.eligible), [silver.uid]);
  assert.ok(!g.resolver.choose([gold.uid]));
  assert.ok(g.resolver.choose([silver.uid]));
  assert.equal(p.zones.discard[0].id, 'gold');
  play(g, 'forge');
  assert.ok(g.ready && p.zones.hand.includes(gold));
  g.move(gold, 'hand', 'discard');
  g.shop = [...R.config.shop.fixed, 'laser', 'wisdom', 'wisdom', 'refit', 'ring'];
  const sword = g.gain('sword', 'hand');
  p.discount = 2;
  play(g, 'alchemy');
  const damageWithSword = p.attack.damage;
  assert.ok(g.resolver.choose([sword.uid]));
  assert.ok(p.zones.removed.includes(sword));
  assert.equal(p.attack.damage, damageWithSword - R.cards.sword.held.damage);
  assert.equal(g.choice.effect.n, 6);
  assert.deepEqual(Array.from(g.choice.eligible), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(!g.start() && !g.buy(0) && !g.rerollShop());
  assert.ok(!g.resolver.choose([6, 7]));
  assert.ok(g.resolver.choose([7]));
  const reward = p.zones.discard.at(-1);
  assert.equal(reward.id, 'wisdom');
  assert.equal(reward.bought, g.round);
  assert.equal(p.gold, 0);
  assert.equal(p.discount, 2);
  assert.equal(g.shop[6], 'wisdom');
  assert.ok(g.events.some(e => e.type === 'buy' && e.uid === reward.uid && e.from === 'shop7'));

  g.gain('laser', 'hand');
  g.gain('ring', 'hand');
  play(g, 'echo');
  play(g, 'alchemy');
  choose(g);
  assert.ok(g.resolver.choose([1]));
  assert.equal(p.zones.discard.at(-1).id, 'silver');
  assert.equal(g.shop[1], 'silver');
  choose(g);
  const beforeSkip = p.zones.discard.length;
  assert.ok(g.resolver.choose([]));
  assert.equal(p.zones.discard.length, beforeSkip);
  const coin = g.gain('coin', 'hand');
  play(g, 'alchemy');
  choose(g);
  assert.ok(!g.resolver.choose([1]));
  assert.ok(g.choice.eligible.includes(0) && g.choice.eligible.includes(3));
  assert.ok(g.resolver.choose([]));
  assert.ok(g.ready && p.zones.removed.includes(coin));
  assert.equal(p.zones.discard.length, beforeSkip);
  unique(g);
});
test('stacked next-round draw and gold', () => {
  const g = empty(),
    p = g.player;
  for (let i = 0; i < 15; i++) g.gain('coin', 'deck');
  play(g, 'study');
  play(g, 'prophecy');
  play(g, 'savings');
  play(g, 'longinvest');
  g.start();
  g.beginRound();
  assert.equal(p.zones.hand.length, 8);
  assert.equal(p.gold, 4);
  assert.equal(g.cost('sword'), 5);
  assert.equal(Object.keys(p.pending).length, 0);
});
test('multiple echoes skip other echoes, copy only active effects, separate selection prompts', () => {
  const g = empty(),
    p = g.player;
  g.gain('coin', 'discard');
  g.gain('coin', 'discard');
  g.gain('coin', 'discard');
  play(g, 'echo');
  play(g, 'echo');
  play(g, 'recover');
  choose(g);
  assert.ok(g.choice);
  choose(g);
  assert.ok(g.choice);
  choose(g);
  assert.ok(g.ready);
  assert.equal(p.zones.hand.length, 3);
  assert.equal(p.zones.used.length, 3);
  assert.equal(p.echo, 0);
});
test('no targets, partial effects, forced spending and hand conditions', () => {
  const g = empty(),
    p = g.player;
  play(g, 'regain');
  assert.equal(p.gold, 1);
  const sacrifice = g.gain('sacrifice', 'hand');
  assert.equal(g.play(sacrifice.uid), false);
  assert.ok(p.zones.hand.includes(sacrifice) && g.ready);
  assert.equal(p.gold, 1);
  const sword = g.gain('sword', 'hand');
  assert.ok(g.play(sacrifice.uid));
  assert.ok(g.resolver.choose([sword.uid]));
  assert.equal(p.gold, 3);
  play(g, 'overload');
  assert.ok(!g.resolver.choose([], 4));
  assert.ok(g.resolver.choose([], 2));
  assert.equal(p.gold, 1);
  assert.equal(p.temp.damagePct, 0.3);
  g.gain('sword', 'hand');
  play(g, 'appraise');
  assert.equal(p.gold, 2);
  play(g, 'minimal');
  assert.equal(p.gold, 5);
  play(g, 'recycle');
  assert.ok(g.ready);
});
test('minimal counts only the remaining draw pile, sacrifice filters pure upgrades, and investment pays without a target', () => {
  for (const count of [0, 6, 7, 8, 14]) {
    const g = empty();
    for (let i = 0; i < count; i++) g.gain('coin', 'deck');
    for (const zone of ['hand', 'discard', 'used'])
      for (let i = 0; i < 5; i++) g.gain('coin', zone);
    play(g, 'minimal');
    assert.equal(g.player.gold, count <= 7 ? 3 : 1);
  }
  const g = empty();
  const hybrid = g.gain('flow', 'hand'), pure = g.gain('mana', 'deck');
  g.gain('sword', 'discard');
  play(g, 'echo');
  g.player.rewind = 1;
  const sacrifice = g.gain('sacrifice', 'hand');
  assert.equal(g.play(sacrifice.uid), false);
  assert.equal(g.player.echo, 1);
  assert.equal(g.player.rewind, 1);
  g.draw();
  assert.ok(g.play(sacrifice.uid));
  assert.deepEqual(Array.from(g.choice.eligible), [pure.uid]);
  assert.ok(!g.resolver.choose([hybrid.uid]));
  assert.ok(g.resolver.choose([pure.uid]));
  assert.ok(g.player.zones.removed.includes(pure));
  assert.equal(g.player.gold, 2);
  play(g, 'invest');
  assert.ok(g.ready);
  assert.equal(g.player.gold, 3);
});
test('rewind returns the next played instance after choices, draws and echo copies finish', () => {
  const g = empty(), z = g.player.zones;
  const reserve = play(g, 'reverse');
  const pure = g.gain('mana', 'hand');
  assert.ok(!g.play(pure.uid));
  const draws = ['sword', 'coin'].map(id => g.gain(id, 'deck'));
  const target = play(g, 'exchange');
  assert.ok(z.used.includes(target));
  assert.ok(g.resolver.choose([pure.uid]));
  assert.deepEqual(Array.from(z.hand), draws);
  assert.deepEqual(Array.from(z.deck), [target]);
  assert.ok(z.used.includes(reserve));
  play(g, 'insight');
  assert.ok(z.hand.includes(target), 'rewound draw still counts for insight');
  play(g, 'echo');
  play(g, 'reverse');
  const first = play(g, 'coin'), second = play(g, 'silver');
  assert.deepEqual(Array.from(z.deck), [second, first]);
  play(g, 'reverse');
  battle(g);
  g.finish(0);
  g.advance(R.config.clearTime);
  const afterWave = play(g, 'coin');
  assert.equal(z.deck[0], afterWave);
  unique(g);
});
test('lucky coin pays one or three gold, rolling once per activation including echoes', () => {
  const g = empty();
  const rolls = [0.5, 0.499999, 0, 0.999999];
  g.rng = () => {
    assert.ok(rolls.length, 'unexpected extra roll');
    return rolls.shift();
  };
  play(g, 'lucky');
  assert.equal(g.player.gold, 1);
  for (let i = 0; i < 6; i++) g.gain('coin', 'deck');
  play(g, 'lucky');
  assert.equal(g.player.gold, 4);
  play(g, 'echo');
  play(g, 'lucky');
  assert.equal(g.player.gold, 8);
  assert.equal(rolls.length, 0);
});
test('every card resolves with empty and populated target sets; all instance IDs stay unique', () => {
  for (const c of Object.values(R.cards))
    for (const full of [false, true]) {
      const g = empty();
      if (full)
        for (const z of ['hand', 'deck', 'discard'])
          for (const id of ['coin', 'sword', 'silver', 'exchange']) g.gain(id, z, 1);
      g.player.gold = 4;
      const inst = g.gain(c.id, 'hand');
      if (c.use.length && (c.id !== 'sacrifice' || full)) {
        assert.ok(g.play(inst.uid));
        let limit = 16;
        while (g.choice && limit-- > 0) choose(g);
        assert.ok(g.ready, c.id);
      } else assert.equal(g.play(inst.uid), false);
      unique(g);
    }
});
test('order-independent attack configurations, additive stacking and temporary reset', () => {
  const g = empty(),
    h = empty();
  const ids = ['laser', 'saw', 'chain', 'multi', 'multi', 'pierce', 'pierce', 'home', 'blast'];
  ids.forEach((i) => g.gain(i));
  ids.reverse().forEach((i) => h.gain(i));
  const a = g.player.attack,
    b = h.player.attack;
  assert.equal(a.form, '회전 연쇄 광선');
  assert.equal(a.form, b.form);
  assert.equal(a.shots, 3);
  assert.equal(a.mods.pierce, 2);
  for (const k in a.mods) assert.equal(a.mods[k], b.mods[k]);
  play(g, 'surge');
  assert.equal(g.player.attack.shots, 4);
  const sim = battle(g);
  g.wave = [];
  sim.step(0.01);
  assert.equal(g.player.attack.shots, 3);
});
test('each multishot card compounds hit damage independently of other extra projectiles', () => {
  for (const [copies, hitDamage] of [[0, 100], [1, 80], [2, 64], [3, 51.2]]) {
    const g = empty();
    g.gain('radial');
    play(g, 'ready');
    play(g, 'surge');
    const extra = g.gain('multi', 'hand');
    for (let i = 0; i < copies; i++) g.gain('multi');
    g.move(extra, 'hand', 'removed');
    const b = battle(g), p = g.player;
    const target = b.spawn('armor', { x: p.x + 80, y: p.y });
    b.grid.rebuild(b.mobs);
    b.engine.fire(target);
    assert.equal(b.shots.length, 6 + copies);
    for (let i = 0; i < 40; i++) b.engine.step(1 / 60);
    assert.ok(Math.abs(target.max - target.hp - hitDamage) < 1e-8);
  }
});
test('laser beams track moving endpoints between attack ticks without dealing extra damage', () => {
  const rangeGame = empty(), pilot = rangeGame.player;
  rangeGame.gain('laser');
  assert.equal(pilot.attack.range, 330);
  const extra = rangeGame.gain('laser');
  assert.equal(pilot.attack.range, 440);
  rangeGame.move(extra, 'discard', 'removed');
  assert.equal(pilot.attack.range, 330);
  const rangeBattle = battle(rangeGame);
  rangeBattle.preview = true;
  const distant = rangeBattle.spawn('armor', { x: pilot.x + 331, y: pilot.y });
  rangeBattle.step(1 / 120);
  assert.equal(rangeBattle.attackId, 0);
  distant.x = pilot.x + 329;
  rangeBattle.step(1 / 120);
  assert.equal(distant.max - distant.hp, pilot.attack.damage * 1.2);
  rangeBattle.grid.rebuild([]);
  rangeBattle.engine.fire(distant);
  assert.equal(rangeBattle.beams[0].to.x - pilot.x, 330 * 1.25);
  for (const fast of [false, true]) {
    const g = empty();
    g.gain('laser');
    if (fast) g.gain('ring');
    const b = battle(g), p = g.player;
    b.preview = true;
    const target = b.spawn('boss', { x: p.x + 110, y: p.y });
    const dt = 1 / 120;
    const step = () => b.step(dt / R.config.combatPace, { x: 0, y: 0.2 });
    step();
    const beam = b.beams[0], hp = target.hp;
    assert.equal(b.beams.length, 1);
    assert.equal(beam.from, p);
    assert.equal(beam.to, target);
    assert.equal(target.max - hp, p.attack.damage * 1.2);
    const initialY = beam.from.y, initialX = beam.to.x;
    for (let ticks = 1; ticks * dt < 1 / p.attack.rate; ticks++) {
      step();
      assert.equal(b.beams[0], beam);
      assert.equal(target.hp, hp);
      assert.equal(b.attackId, 1);
    }
    assert.ok(beam.from.y > initialY && beam.to.x > initialX);
    step();
    assert.equal(b.attackId, 2);
    assert.equal(b.beams.length, 1);
    assert.equal(hp - target.hp, p.attack.damage * 1.2);
    target.x = p.x + p.attack.range + 50;
    for (let ticks = 0; ticks <= Math.ceil(1 / (dt * p.attack.rate)); ticks++) step();
    assert.equal(b.beams.length, 0);
    assert.equal(b.attackId, 2);
    target.x = p.x + 80;
    step();
    assert.equal(b.beams.length, 1);
    p.dead = 1;
    step();
    assert.equal(b.beams.length, 0);
  }
});
test('one homing card caps projectile turning at 2.25 radians per second and ray turning at 0.02 per step', () => {
  for (const laser of [false, true]) {
    const g = empty();
    g.gain('home');
    if (laser) g.gain('laser');
    const b = battle(g), p = g.player;
    const initial = b.spawn('armor', { x: p.x + 190, y: p.y });
    const nearer = b.spawn('armor', { x: p.x + 40, y: p.y + 70 });
    b.grid.rebuild([initial, nearer]);
    b.engine.fire(initial);
    if (laser) {
      const segment = b.beams[0];
      assert.ok(segment);
      assert.ok(Math.abs(Math.atan2(segment.to.y + segment.dy - segment.from.y,
        segment.to.x + segment.dx - segment.from.x) - 0.02) < 1e-7);
    } else {
      b.engine.step(1 / 60);
      assert.ok(Math.abs(b.shots[0].a - 2.25 / 60) < 1e-7);
    }
  }
});
test('all eight combinations hit targets and generate matching shots, rays or arcs', () => {
  for (let mask = 0; mask < 8; mask++) {
    const g = empty();
    ['laser', 'saw', 'chain'].forEach((k, i) => {
      if (mask & (1 << i)) g.gain(k);
    });
    const b = battle(g);
    b.preview = true;
    const p = g.player,
      m1 = b.spawn('boss', { x: p.x + R.config.sawOrbitRadius, y: p.y }),
      m2 = b.spawn('boss', { x: p.x + R.config.sawOrbitRadius + 25, y: p.y + 10 });
    b.grid.rebuild(b.mobs);
    b.engine.fire(m1);
    if (mask & 2) {
      assert.ok(b.shots[0].orbit);
      assert.equal(b.shots[0].kind, mask & 1 ? 'laser' : mask & 4 ? 'chain' : 'bolt');
    }
    else if (mask & 1) assert.ok(b.beams.length);
    else if (mask & 4) assert.ok(b.fx.some((f) => f.kind === 'arc'));
    else assert.equal(b.shots[0].kind, 'bolt');
    for (let i = 0; i < 50; i++) b.engine.step(1 / 60);
    assert.ok(m1.hp < m1.max, 'mask ' + mask);
    if (mask & 4) assert.ok(m2.hp < m2.max);
    assert.ok(m1.hp >= 0);
  }
});
test('split rays keep their lightning or laser delivery and hit effects', () => {
  for (const mods of [['chain'], ['laser'], ['chain', 'laser']]) {
    const g = empty();
    for (const id of ['split', ...mods, 'ice']) g.gain(id);
    const b = battle(g), p = g.player;
    const origin = b.spawn('armor', { x: p.x + 65, y: p.y });
    const targets = [-1, 1].map(sign => b.spawn('armor', {
      x: origin.x, y: origin.y + sign * 150,
    }));
    const relay = b.spawn('armor', { x: targets[0].x + 25, y: targets[0].y - 34 });
    b.grid.rebuild(b.mobs);
    b.engine.fire(origin);
    assert.equal(b.shots.length, 0);
    const branches = mods.includes('laser') ? b.beams.filter(s => s.from === origin && s.color === '#fd65de')
      : b.fx.filter(f => f.kind === 'arc' && f.x === origin.x && f.y === origin.y);
    assert.equal(branches.length, 2);
    assert.ok(Math.abs(origin.max - origin.hp - g.player.attack.damage * (mods.includes('laser') ? 1.2 : 1)) < 1e-8);
    assert.ok(targets.every(t => t.hp < t.max && t.ice > 0), mods.join('+'));
    if (mods.includes('chain')) assert.ok(relay.hp < relay.max && relay.ice > 0);
    if (mods.includes('laser')) {
      const pathOf = (beam) => {
        const path = {};
        R.appendBeamPath({
          moveTo: (x, y) => { path.start = [x, y]; },
          quadraticCurveTo: (x, y, tx, ty) => { path.bend = [x, y]; path.exit = [tx, ty]; },
          lineTo: (x, y) => { path.end = [x, y]; },
        }, beam);
        return path;
      };
      const trunk = b.beams.find(beam => beam.from === p && beam.to === origin);
      const entry = pathOf(trunk);
      assert.deepEqual(entry.end, [origin.x, origin.y]);
      for (const [i, branch] of branches.entries()) {
        const path = pathOf(branch);
        assert.deepEqual(path.start, entry.end);
        assert.equal(path.bend, undefined);
        assert.equal(path.end[0], origin.x);
        assert.ok((i ? 1 : -1) * (path.end[1] - origin.y) > 0);
      }
      if (mods.includes('chain')) {
        const link = b.beams.find(beam => beam.from === targets[0] && beam.to === relay);
        assert.equal(link.previous, branches[0]);
        assert.deepEqual(pathOf(link).start, pathOf(branches[0]).end);
      }
      origin.y += 17;
      for (const branch of branches) {
        const path = pathOf(branch);
        assert.deepEqual(path.start, pathOf(trunk).end);
        assert.deepEqual(path.start, [origin.x, origin.y]);
      }
      if (mods.includes('chain')) {
        g.gain('pierce');
        const nearby = b.spawn('armor', { x: origin.x + 45, y: origin.y + 45 });
        b.grid.rebuild(b.mobs);
        b.engine.fire(origin);
        const entry = b.beams.find(beam => beam.from === p && beam.to === origin);
        const outgoing = b.beams.filter(beam => beam.from === origin);
        assert.deepEqual(pathOf(entry).end, [origin.x, origin.y]);
        assert.ok(outgoing.some(beam => beam.to === nearby));
        for (const beam of outgoing) {
          assert.deepEqual(pathOf(beam).start, [origin.x, origin.y]);
          assert.equal(pathOf(beam).bend, undefined);
        }
      }
    }
  }
});
test('saw hits release ordinary side shots, laser rays or lightning instead of more orbiting saws', () => {
  for (const mods of [[], ['laser'], ['chain'], ['laser', 'chain']]) {
    const g = empty();
    for (const id of ['saw', 'split', 'ice', ...mods]) g.gain(id);
    const b = battle(g), p = g.player;
    b.engine.fire();
    const parent = b.shots[0];
    b.engine.step(0.2);
    const dt = 1 / 120;
    const angle = parent.orbit.angle + dt * parent.orbit.spin;
    const enemy = b.spawn('armor', {
      x: p.x + Math.cos(angle) * R.config.sawOrbitRadius,
      y: p.y + Math.sin(angle) * R.config.sawOrbitRadius,
    });
    const heading = angle + Math.PI / 2;
    const sides = [-1, 1].map(side => heading + side * Math.PI / 2);
    const victims = sides.map(a => b.spawn('armor', {
      x: enemy.x + 130 * Math.cos(a), y: enemy.y + 130 * Math.sin(a),
    }));
    b.grid.rebuild(b.mobs);
    b.engine.step(dt);
    const power = p.attack.damage * (mods.includes('laser') ? 1.2 : 1);
    assert.equal(enemy.max - enemy.hp, power);
    if (!mods.length) {
      assert.equal(b.shots.length, 2);
      for (const [i, child] of b.shots.entries()) {
        assert.ok(!child.orbit && child.kind === 'bolt' && child.root === parent.root);
        assert.equal(child.depth, 1);
        assert.equal(child.r, p.attack.size);
        assert.equal(child.v, p.attack.shotSpeed);
        assert.ok(Math.abs(child.a - sides[i]) < 1e-7);
        assert.ok(R.dist(child, enemy) < 1e-7);
      }
      p.x += 45;
      p.y -= 25;
      b.engine.step(0.12);
      for (const [i, child] of b.shots.entries()) {
        assert.ok(Math.abs(child.x - enemy.x - Math.cos(sides[i]) * child.v * 0.12) < 1e-7);
        assert.ok(Math.abs(child.y - enemy.y - Math.sin(sides[i]) * child.v * 0.12) < 1e-7);
      }
      for (let i = 0; i < 100; i++) b.engine.step(dt);
    }
    assert.equal(b.shots.length, 0);
    assert.ok(victims.every(v => v.max - v.hp === power * 0.5 && v.ice > 0));
    assert.equal(enemy.max - enemy.hp, power);
    if (mods.includes('laser')) {
      assert.equal(b.beams.filter(beam => beam.from === enemy).length, 2);
      b.grid.rebuild([]);
      b.engine.fire();
      assert.equal(b.beams.length, 2);
      b.engine.step(1 / p.attack.rate + dt);
      assert.equal(b.beams.length, 0);
    }
  }
  const beamGame = empty();
  beamGame.gain('saw');
  beamGame.gain('laser');
  const beamBattle = battle(beamGame), pilot = beamGame.player;
  beamBattle.engine.fire();
  const tip = beamBattle.shots[0], middle = beamBattle.spawn('armor', { x: pilot.x, y: pilot.y });
  beamBattle.grid.rebuild(beamBattle.mobs);
  for (let i = 0; i < 60; i++) {
    beamBattle.engine.step(1 / 120);
    assert.ok(Math.abs(R.dist(tip, pilot) - R.config.sawOrbitRadius) < 1e-7);
  }
  const onRing = beamBattle.spawn('armor', { x: tip.x, y: tip.y });
  beamBattle.grid.rebuild(beamBattle.mobs);
  beamBattle.engine.step(1 / 120);
  assert.equal(middle.hp, middle.max);
  assert.equal(onRing.max - onRing.hp, pilot.attack.damage * 1.2);
  assert.equal(beamBattle.shots.length, 0);
  const g = empty();
  for (const id of ['saw', 'pierce']) g.gain(id);
  const b = battle(g), p = g.player;
  const mob = b.spawn('boss', { x: p.x + R.config.sawOrbitRadius, y: p.y });
  b.grid.rebuild(b.mobs);
  b.engine.fire(mob);
  for (let i = 0; i < 300; i++) b.engine.step(1 / 120);
  assert.equal(mob.max - mob.hp, p.attack.damage);
});
test('saws auto-fire on cooldown with no target and share the orbit even at a wall', () => {
  for (const [copies, volleys] of [[0, 0], [1, 7], [2, 9]]) {
    const g = empty();
    for (const id of ['laser', 'home', 'bounce', 'back', 'multi']) g.gain(id);
    for (let i = 0; i < copies; i++) g.gain('saw');
    const b = battle(g), p = g.player;
    assert.equal(p.attack.rate, R.config.base.rate * (1 + copies * 0.5));
    g.wave = [{ type: 'grunt', time: 30 }];
    p.x = p.y = 18;
    for (let i = 0; i < 150; i++) {
      b.step(1 / 120, { x: 1, y: 0 });
      for (const s of b.shots) {
        assert.ok(Math.abs(R.dist(s, p) - R.config.sawOrbitRadius) < 1e-7);
        assert.ok(s.orbit.spin > 0);
      }
    }
    assert.equal(b.mobs.length, 0);
    assert.equal(b.attackId, volleys);
    if (copies) {
      p.dead = 1;
      b.fireCD = 0;
      b.step(1 / 120);
      assert.equal(b.attackId, volleys);
    }
  }
});
test('each radial card adds four evenly spaced shots, with the first facing forward', () => {
  for (const [copies, multi] of [[1, 0], [2, 0], [3, 2]]) {
    const g = empty();
    for (let i = 0; i < copies; i++) g.gain('radial');
    for (let i = 0; i < multi; i++) g.gain('multi');
    const b = battle(g), p = g.player;
    const shots = 1 + multi + 4 * copies;
    assert.equal(p.attack.shots, shots);
    const target = b.spawn('armor', { x: p.x + 90, y: p.y });
    for (const heading of [0.25, 2.1, -1.8, -0.4]) {
      b.shots = [];
      target.x = p.x + 90 * Math.cos(heading);
      target.y = p.y + 90 * Math.sin(heading);
      b.engine.fire(target);
      assert.equal(b.shots.length, shots);
      assert.ok(Math.abs(b.heading - heading) < 1e-7);
      b.shots.forEach((s, i) => {
        const expected = heading + i * 2 * Math.PI / shots;
        assert.ok(Math.abs(s.a - expected) < 1e-7);
      });
    }
  }
  const g = empty();
  g.gain('saw');
  g.gain('radial');
  const b = battle(g), p = g.player;
  b.heading = -2.2;
  b.engine.fire();
  assert.equal(b.shots.length, 5);
  b.shots.forEach((s, i) => {
    const angle = -2.2 + i * 2 * Math.PI / 5;
    assert.ok(Math.abs(s.x - p.x - R.config.sawOrbitRadius * Math.cos(angle)) < 1e-7);
    assert.ok(Math.abs(s.y - p.y - R.config.sawOrbitRadius * Math.sin(angle)) < 1e-7);
  });
});
test('derived attack safety, status effects and bounded projectiles', () => {
  const g = empty();
  for (const id of [
    'laser',
    'saw',
    'chain',
    'split',
    'blast',
    'home',
    'ice',
    'multi',
    'bounce',
    'back',
  ])
    g.gain(id);
  const b = battle(g);
  b.preview = true;
  for (let i = 0; i < 36; i++) b.spawn('boss', { x: 450 + (i % 6) * 8, y: 290 + Math.floor(i / 6) * 7 });
  let status = false;
  for (let i = 0; i < 500; i++) {
    b.step(1 / 60);
    assert.ok(b.shots.length <= R.config.caps.projectiles);
    assert.ok(b.shots.every((s) => s.depth <= 1));
    status ||= b.mobs.some((m) => m.ice);
  }
  assert.ok(status);
  assert.ok(b.fx.length <= R.config.caps.particles);
});
test('combat runs at 1.7x while the wave schedule and elapsed clock use active seconds', () => {
  const g = empty(), b = battle(g), p = g.player;
  assert.equal(p.attack.speed, 84);
  assert.equal(p.attack.shotSpeed, 165);
  g.wave = [{ type: 'grunt', time: 1.5 }, { type: 'grunt', time: 20 }];
  const start = p.x;
  const runner = b.spawn('runner', { x: 100, y: 250 });
  for (let i = 0; i < 100; i++) b.step(0.01, { x: 1, y: 0 });
  assert.ok(Math.abs(b.elapsed - 1) < 1e-9);
  assert.ok(p.x - start > 135 && p.x - start < 142.8);
  assert.ok(Math.abs(runner.x - 100 - R.enemies.runner.speed * 1.7) < 1e-8);
  assert.equal(b.next, 0);
  b.step(0.51);
  assert.equal(b.next, 1);
  b.hurtPlayer(1000);
  g.invincible = true; // Keep the core alive while comparing real and accelerated clocks.
  for (let i = 0; i < 200; i++) b.step(0.1, undefined, 0.01);
  assert.equal(b.next, 2);
  assert.ok(Math.abs(b.elapsed - 3.51) < 1e-8);
  assert.ok(Math.abs(p.dead - 3) < 1e-8);
});
test('player accelerates, coasts, stops at walls, and keeps position across waves', () => {
  const g = empty(), b = battle(g), p = g.player, start = p.x;
  g.wave = [{ type: 'grunt', time: 500 }];
  const step = 1 / 102;
  b.step(step, { x: 1, y: 0 });
  const first = p.x - start;
  assert.ok(first > 0 && first < 0.7);
  for (let i = 0; i < 80; i++) b.step(step, { x: 1, y: 0 });
  const release = p.x;
  for (let i = 0; i < 100; i++) b.step(step);
  assert.ok(p.x > release + 4 && p.x < release + 12);
  assert.equal(b.moving, false);
  p.y = 15;
  for (let i = 0; i < 40; i++) b.step(step, { x: 0, y: -1 });
  assert.equal(p.y, 14);
  const end = [p.x, p.y];
  g.wave = [];
  b.step(step);
  g.advance(R.config.clearTime);
  assert.equal(g.round, 2);
  assert.deepEqual([p.x, p.y], end);
  battle(g).step(step);
  assert.deepEqual([p.x, p.y], end);
});
test('direct hits push along the shot, coils stack, and heavy enemies resist', () => {
  function displacement(type, coils) {
    const g = empty();
    for (let i = 0; i < coils; i++) g.gain('repulse');
    const b = battle(g), p = g.player;
    b.preview = true;
    b.fireCD = 100;
    const target = b.spawn(type, { x: p.x - 60, y: p.y });
    const start = target.x;
    b.grid.rebuild(b.mobs);
    b.engine.fire(target);
    for (let i = 0; i < 140; i++) b.step(1 / 102);
    assert.ok(target.hp < target.max && Math.abs(target.y - p.y) < 0.01);
    return start - target.x;
  }
  assert.ok(Math.abs(displacement('grunt', 0) - 8) < 0.05);
  assert.ok(Math.abs(displacement('grunt', 2) - 16) < 0.05);
  assert.ok(displacement('bastion', 2) < displacement('grunt', 1));
});
test('enemy health, core damage, late charge bursts and interrupted regeneration', () => {
  for (const [type, hp, damage] of [
    ['grunt', 210, 3], ['runner', 120, 2], ['armor', 760, 6],
    ['swarm', 90, 1.6], ['hunter', 290, 8], ['boss', 3700, 12],
    ['lancer', 320, 4.5], ['bastion', 1400, 11], ['spore', 630, 5.5],
  ]) {
    const g = empty(), b = battle(g);
    g.wave = [];
    const m = b.spawn(type, { x: b.corePos.x + 18, y: b.corePos.y });
    g.player.x = m.x;
    g.player.y = m.y;
    assert.equal(m.hp, hp);
    b.step(1 / 102);
    assert.equal(g.core, R.config.coreHp - damage);
    assert.equal(g.player.hp, g.player.attack.maxHp - 2 * damage);
  }
  const g = empty(), b = battle(g);
  g.wave = [];
  b.fireCD = 100;
  const lancer = b.spawn('lancer', { x: 800, y: 250 });
  const spore = b.spawn('spore', { x: 850, y: 310 });
  lancer.pulse = 1;
  b.step(1 / 102);
  const normalStep = 800 - lancer.x;
  lancer.pulse = 0.5;
  const before = lancer.x;
  b.step(1 / 102);
  assert.ok(before - lancer.x > 2 * normalStep);
  b.damage(spore, 100);
  for (let i = 0; i < 100; i++) b.step(1 / 102);
  assert.equal(spore.hp, spore.max - 100);
  for (let i = 0; i < 60; i++) b.step(1 / 102);
  assert.ok(spore.hp > spore.max - 100 && spore.hp <= spore.max);
});
test('death, five-second respawn, hunter retarget and core destruction', () => {
  const g = empty(),
    b = battle(g),
    p = g.player;
  g.wave = [{ type: 'grunt', time: 999 }];
  b.hurtPlayer(1000);
  assert.equal(p.dead, 5);
  const m = b.spawn('hunter', { x: 850, y: 400 }),
    d = R.dist(m, b.corePos);
  b.step(0.1, { x: 1, y: 0 });
  assert.ok(R.dist(m, b.corePos) < d);
  for (let i = 0; i < 300; i++) b.step(1 / 60);
  assert.equal(p.dead, 0);
  assert.equal(p.hp, p.attack.maxHp);
  b.hurtCore(999);
  assert.equal(g.phase, 'lost');
});
test('wave completion requires empty schedule and no living enemies; final victory', () => {
  const g = empty();
  g.round = R.config.rounds;
  const b = battle(g);
  g.wave = [{ type: 'grunt', time: 140 }];
  b.step(120);
  assert.equal(g.phase, 'battle');
  b.step(20.01);
  assert.equal(b.mobs.length, 1);
  assert.equal(g.phase, 'battle');
  b.damage(b.mobs[0], 999);
  b.step(0.01);
  assert.equal(g.phase, 'won');
  assert.equal(g.player.gold, 0);
});
test('forty wave schedules, late enemies, boss cadence and full spawn spans', () => {
  assert.equal(R.config.rounds, 40);
  for (let r = 1; r <= R.config.rounds; r++) {
    const q = R.schedule(r, seeded(r));
    const bossCount = Number([10, 20, 30, 40].includes(r));
    const base = Math.round(1.5 * (48 + (r - 1) * 4 + bossCount));
    const density = r <= 20 ? 0.75 : 1;
    assert.equal(q.length, Math.round(base * density));
    assert.ok(q.at(-1).time >= 90 && q.at(-1).time <= 120);
    assert.equal(q.filter((e) => e.type === 'boss').length, bossCount);
    if (bossCount) assert.equal(q.at(-1).type, 'boss');
    assert.ok(q.every((e, i) => !i || e.time >= q[i - 1].time));
    for (const [type, from] of [['lancer', 21], ['bastion', 26], ['spore', 31]])
      assert.equal(q.some(e => e.type === type), r >= from);
  }
});
test('enemy count scales from the base wave, persists between rounds and locks at launch', () => {
  const g = new R.Game(seeded(27));
  const deckAndShop = JSON.stringify([g.player.zones, g.player.gold, g.shop]);
  assert.equal(g.speed, 2);
  assert.equal(g.enemyCountMultiplier, 1);
  assert.equal(g.wave.length, 54);
  const stages = new R.Game(seeded(9));
  for (const [round, count] of [[20, 141], [21, 192], [30, 248], [31, 252], [40, 308]]) {
    stages.round = round;
    stages.beginRound();
    assert.equal(stages.enemyCountMultiplier, 1);
    assert.equal(stages.wave.length, count);
  }
  for (const scale of [2, 0.5, 3.25, 19.75, 20, 1]) {
    assert.ok(g.setEnemyCountMultiplier(scale));
    assert.equal(g.wave.length, Math.round(54 * scale));
  }
  assert.equal(JSON.stringify([g.player.zones, g.player.gold, g.shop]), deckAndShop);
  const { min, max, step } = R.config.wave.countMultiplier;
  for (const [round, bossCount] of [[1, 0], [5, 0], [10, 1], [15, 0], [20, 1], [40, 1]]) {
    const base = R.schedule(round, seeded(9), 1);
    for (let scale = min; scale <= max; scale += step) {
      const wave = R.schedule(round, seeded(9), scale);
      assert.equal(wave.length, Math.round(base.length * scale));
      assert.equal(wave.filter(e => e.type === 'boss').length, bossCount);
      assert.ok(Math.abs(wave.at(-1).time - base.at(-1).time) < 1e-9);
    }
  }
  for (const invalid of [0.25, 0.6, 20.25, NaN, Infinity]) {
    assert.ok(!g.setEnemyCountMultiplier(invalid));
    assert.equal(g.enemyCountMultiplier, 1);
  }
  assert.ok(g.setEnemyCountMultiplier(0.75));
  const scheduled = g.wave;
  assert.ok(g.start());
  assert.ok(!g.setEnemyCountMultiplier(2));
  assert.equal(g.phase, 'battle');
  assert.ok(!g.setEnemyCountMultiplier(3));
  assert.equal(g.wave, scheduled);
  g.finish(g.wave.length);
  g.advance(R.config.clearTime);
  assert.equal(g.round, 2);
  assert.equal(g.wave.length, 44);
});
test('sequential search, partial redraw, per-instance insight and conditional deck sizes', () => {
  const g = empty(),
    p = g.player;
  ['sword', 'ice', 'silver', 'laser'].forEach((id) => g.gain(id, 'deck'));
  play(g, 'scan');
  assert.equal(p.zones.hand[0].id, 'silver');
  assert.equal(p.zones.discard.map((c) => c.id).join(','), 'sword,ice');
  assert.equal(p.zones.deck[0].id, 'laser');
  play(g, 'refit');
  assert.ok(g.resolver.choose([]));
  assert.equal(p.zones.hand.length, 1);
  const chosen = g.gain('mana', 'hand');
  play(g, 'refit');
  assert.ok(g.resolver.choose([chosen.uid]));
  assert.ok(p.zones.hand.some((c) => c.id === 'laser'));
  for (let i = 0; i < 24; i++) g.gain('coin', 'deck');
  play(g, 'flow');
  const before = p.zones.hand.length;
  play(g, 'insight');
  assert.equal(p.zones.hand.length, before + 3);
  play(g, 'collector');
  assert.equal(p.gold, 4);
  play(g, 'minimal');
  assert.equal(p.gold, 5);
  unique(g);
});
test('boomerangs turn at displayed range and reset hit allowance on the way back', () => {
  assert.equal(R.cards.back.name, '부메랑');
  for (const extended of [false, true]) {
    const g = empty();
    g.gain('back');
    g.gain('pierce');
    if (extended) {
      g.gain('longshot');
      g.gain('accel');
    }
    const b = battle(g), p = g.player;
    p.x = extended ? 900 : 400;
    const near = b.spawn('armor', { x: p.x + 55, y: p.y });
    b.grid.rebuild(b.mobs);
    b.engine.fire(near);
    const shot = b.shots[0], range = p.attack.range;
    b.engine.step((range - 1) / shot.v);
    assert.ok(Math.abs(shot.x - p.x - (range - 1)) < 1e-7);
    assert.equal(shot.returning, false);
    assert.equal(near.max - near.hp, p.attack.damage);
    b.engine.step(1 / shot.v);
    assert.equal(shot.returning, true);
    assert.ok(Math.abs(shot.x - p.x - range) < 1e-7);
    b.engine.step((range - 30) / shot.v);
    assert.ok(Math.abs(near.max - near.hp - p.attack.damage * 1.5) < 1e-7);
    p.y += 25;
    b.engine.step(R.dist(shot, p) / shot.v + 0.01);
    assert.equal(b.shots.length, 0);
    assert.ok(R.dist(shot, p) < 1e-7);
  }
  for (const form of ['laser', 'chain']) {
    const g = empty();
    for (const id of [form, 'longshot', 'back', 'pierce']) g.gain(id);
    const b = battle(g), p = g.player;
    const near = b.spawn('armor', { x: p.x + 42, y: p.y });
    b.grid.rebuild(b.mobs);
    b.engine.fire(near);
    const tip = p.x + p.attack.range;
    if (form === 'laser') {
      const outward = b.beams.find(beam => beam.from === p);
      assert.ok(Math.abs(outward.to.x + outward.dx - tip) < 1e-7 && !outward.continues);
      assert.ok(b.beams.some(beam => beam.from === outward.to && beam.to === p));
    } else {
      assert.ok(b.fx.some(f => f.kind === 'arc' && Math.abs(f.x2 - tip) < 1e-7));
      assert.ok(b.fx.some(f => f.kind === 'arc' && Math.abs(f.x - tip) < 1e-7 && f.x2 === p.x));
    }
    const power = p.attack.damage * (form === 'laser' ? 1.2 : 1);
    assert.ok(Math.abs(near.max - near.hp - power * 1.5) < 1e-7);
  }
});
test('boomerangs reverse on the first unpierced hit and deal half damage on the return', () => {
  for (const form of ['bolt', 'laser', 'chain']) {
    for (const pierce of [0, 1, 2]) {
      const g = empty();
      g.gain('back');
      g.gain('back');
      if (form !== 'bolt') g.gain(form);
      for (let i = 0; i < 5; i++) g.gain('longshot');
      for (let i = 0; i < pierce; i++) g.gain('pierce');
      const b = battle(g), p = g.player;
      const enemies = [60, 170, 280, 390].map(distance =>
        b.spawn('armor', { x: p.x + distance, y: p.y }));
      b.grid.rebuild(enemies);
      b.engine.fire(enemies[0]);
      const stop = enemies[pierce];
      if (form === 'bolt') {
        const bolt = b.shots[0];
        for (let i = 0; !bolt.returning && i < 600; i++) b.engine.step(1 / 120);
        assert.ok(bolt.returning && R.dist(bolt, stop) <= bolt.r + stop.r + 2);
        for (let i = 0; b.shots.length && i < 600; i++) b.engine.step(1 / 120);
        assert.equal(b.shots.length, 0);
        assert.ok(R.dist(bolt, p) < 1e-7);
      } else if (form === 'laser') {
        assert.ok(b.beams.some(beam => beam.from === p && beam.to === stop));
        assert.ok(b.beams.some(beam => beam.from === stop && beam.to === p));
      } else {
        assert.ok(b.fx.some(f => f.kind === 'arc' && f.x === stop.x && f.x2 === p.x));
      }
      const base = p.attack.damage * (form === 'laser' ? 1.2 : 1);
      for (const [i, enemy] of enemies.entries()) {
        const expected = i < pierce ? 1.5 : i === pierce ? 1 : 0;
        assert.ok(Math.abs(enemy.max - enemy.hp - base * expected) < 1e-7);
      }
    }
  }
  const g = empty();
  g.gain('back');
  g.gain('saw');
  const b = battle(g), p = g.player;
  const outer = b.spawn('armor', { x: p.x, y: p.y - R.config.sawOrbitRadius });
  const inner = b.spawn('armor', { x: p.x, y: p.y - 35 });
  b.grid.rebuild(b.mobs);
  b.engine.fire();
  const saw = b.shots[0];
  b.engine.step(1 / 120);
  assert.ok(saw.returning);
  for (let i = 0; i < 100; i++) b.engine.step(1 / 120);
  assert.equal(outer.max - outer.hp, p.attack.damage);
  assert.equal(inner.max - inner.hp, p.attack.damage * 0.5);
  assert.equal(b.shots.length, 0);
});
test('piercing, split provenance, omnidirectional count, bounce and returning trajectory', () => {
  const g = empty();
  g.gain('pierce');
  g.gain('split');
  const b = battle(g);
  b.preview = true;
  const p = g.player;
  const first = b.spawn('armor', { x: p.x + 34, y: p.y }),
    second = b.spawn('armor', { x: p.x + 70, y: p.y });
  b.grid.rebuild(b.mobs);
  b.engine.fire(first);
  for (let i = 0; i < 30; i++) b.engine.step(1 / 60);
  assert.ok(first.hp < first.max && second.hp < second.max);
  assert.ok(b.shots.some((s) => s.depth === 1));
  const branches = b.shots.filter(s => s.depth === 1);
  assert.equal(branches.length, 4); // Two hits, each with a left and a right branch.
  for (const [i, branch] of branches.entries()) {
    assert.ok(Math.abs(branch.a - (i % 2 ? 1 : -1) * Math.PI / 2) < 1e-7);
  }
  assert.ok(b.shots.every((s) => s.root.id === 1));
  const h = empty();
  h.gain('radial');
  h.gain('bounce');
  h.gain('back');
  const sim = battle(h);
  sim.preview = true;
  h.player.x = 982;
  const target = sim.spawn('armor', { x: 999, y: h.player.y });
  sim.grid.rebuild(sim.mobs);
  sim.engine.fire(target);
  assert.equal(sim.shots.length, 5);
  const bolt = sim.shots[0];
  sim.mobs = [];
  sim.grid.rebuild([]);
  for (let i = 0; i < 9; i++) sim.engine.step(1 / 60);
  assert.equal(bolt.bounce, 0);
  assert.ok(Math.cos(bolt.a) < 0);
  for (let i = 0; i < 60; i++) sim.engine.step(1 / 60);
  assert.ok(!bolt.returning);
  for (let i = 0; i < 12; i++) sim.engine.step(1 / 60);
  assert.ok(bolt.returning);
});
test('invulnerability window, persistent core damage and fresh round player health', () => {
  const g = empty(),
    b = battle(g),
    p = g.player;
  b.hurtPlayer(20);
  b.hurtPlayer(20);
  assert.equal(p.hp, 80);
  b.hurtCore(49);
  g.wave = [];
  b.step(0.01);
  g.advance(4);
  assert.equal(p.hp, p.attack.maxHp);
  assert.equal(g.core, 251);
});
function campaign(seed, strategy) {
  const g = new R.Game(seeded(seed));
  let expectedRound = 1;
  while (g.phase === 'prep') {
    assert.equal(g.round, expectedRound++);
    assert.ok(g.round <= R.config.rounds);
    const p = g.player;
    for (let step = 0; ; step++) {
      assert.ok(step < 200, 'stalled preparation in round ' + g.round);
      if (g.choice) {
        choose(g);
        continue;
      }
      const active = p.zones.hand.find((c) => g.canPlay(c));
      if (active) {
        assert.ok(g.play(active.uid));
        continue;
      }
      const choices = g.shop
        .map((id, i) => ({ id, i, c: R.cards[id] }))
        .filter((o) => o.id && g.cost(o.id) <= p.gold);
      if (!choices.length) break;
      const score = ({ id, c }) => {
        if (strategy === 'combat')
          return c.category === '공격 변형' ? 35 : c.held.damage ? 25 : !c.use.length ? 20 : 0;
        if (g.round < 9 && ['silver', 'gold', 'lucky', 'collector', 'minimal', 'greed'].includes(id))
          return 50;
        if (['multi', 'saw', 'chain', 'laser', 'blast', 'ice', 'sword', 'ring'].includes(id))
          return 40;
        if (c.held.damage || c.tags.includes('드로우') || c.tags.includes('재화')) return 20;
        return c.use.length === 0 ? 12 : 5;
      };
      choices.sort((a, b) => score(b) - score(a));
      assert.ok(g.buy(choices[0].i));
    }
    assert.ok(g.ready);
    const b = battle(g);
    const waveStep = 1 / (60 * R.config.combatPace);
    const maxTicks = Math.ceil(300 / waveStep);
    for (let tick = 0; g.phase === 'battle' && tick < maxTicks; tick++) {
      // Guard just below the core, using exactly the same movement and auto-attack rules.
      const near = b.grid.closest(b.corePos, 260);
      const goal = near
        ? { x: 500 + (near.x - 500) * 0.34, y: 250 + (near.y - 250) * 0.34 }
        : { x: 488, y: 260 };
      const len = R.dist(p, goal);
      b.step(waveStep, len > 4 ? { x: goal.x - p.x, y: goal.y - p.y } : { x: 0, y: 0 });
    }
    assert.notEqual(g.phase, 'battle', 'stalled wave');
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(p.hp >= 0 && p.hp <= p.attack.maxHp);
    assert.ok(g.core >= 0 && g.core <= R.config.coreHp);
    if (g.phase === 'clear') g.advance(R.config.clearTime + 0.1);
    unique(g);
  }
  assert.ok(g.phase === 'won' || g.phase === 'lost', 'unexpected end state: ' + g.phase);
}
test('autoplay smoke check for stalls, invalid state and duplicate cards', () => {
  const seeds = (process.env.CAMPAIGN_SEEDS || '718,1223').split(',').slice(0, 2);
  for (const [i, value] of seeds.entries()) {
    const seed = Number(value);
    assert.ok(value.trim() && Number.isSafeInteger(seed), 'invalid campaign seed: ' + value);
    campaign(seed, i === 0 ? 'balanced' : 'combat');
    console.log('  Autoplay ' + (i + 1) + '/' + seeds.length + ' passed (seed ' + seed + ')');
  }
});
console.log(tests + ' verification groups passed.');
