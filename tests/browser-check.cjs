// Optional smoke test using an installed Chromium browser and its DevTools pipe.
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { spawn } = require('node:child_process'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'neon-bastion-browser-'));
const child = spawn(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--user-data-dir=' + profile,
    '--remote-debugging-pipe',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true },
);
let next = 0,
  pending = new Map(),
  buffer = '',
  session,
  errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function call(method, params = {}, sessionId) {
  const id = ++next;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}
child.stdio[4].on('data', (data) => {
  buffer += data.toString();
  let ix;
  while ((ix = buffer.indexOf('\0')) >= 0) {
    const msg = JSON.parse(buffer.slice(0, ix));
    buffer = buffer.slice(ix + 1);
    if (msg.id && pending.has(msg.id)) {
      const job = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) job.reject(new Error(msg.error.message));
      else job.resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown')
      errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  }
});
child.stderr.on('data', (data) => {
  const line = String(data);
  if (/FATAL|Access is denied|액세스가 거부|ERROR.*sandbox/.test(line)) process.stderr.write(line);
});
child.on('exit', (code) => {
  for (const p of pending.values()) p.reject(new Error('Chromium exited ' + code));
  pending.clear();
});
const send = (m, p) => call(m, p, session);
const ev = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails)
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const click = async (selector) => {
  assert.ok(
    await ev(
      '(()=>{const n=document.querySelector(' +
        JSON.stringify(selector) +
        ');if(!n||n.disabled)return false;n.click();return true;})()',
    ),
    selector,
  );
  await wait(35);
};
const act = (a) => click('[data-act="' + a + '"]');
const snapshot = async (name) => {
  if (!process.env.SCREENSHOT_DIR) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(process.env.SCREENSHOT_DIR, name + '.png'), Buffer.from(data, 'base64'));
};
const timeout = setTimeout(() => {
  child.kill();
  process.exitCode = 1;
}, 60000);
(async () => {
  const { targetInfos } = await call('Target.getTargets');
  const page = targetInfos.find((t) => t.type === 'page');
  session = (await call('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  // Repeatable initial shuffle and shop for layout and action checks.
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: '{let n=718;Math.random=()=>((n=(1664525*n+1013904223)>>>0)/4294967296);}',
  });
  await send('Page.navigate', { url: pathToFileURL(path.resolve(__dirname, '../index.html')).href });
  for (let i = 0; i < 100 && !(await ev("document.querySelectorAll('.hand-card').length===5")); i++)
    await wait(60);
  assert.equal(await ev("document.querySelectorAll('.store-card').length"), 10);
  assert.equal(await ev("document.querySelector('.store-card[data-card=coin] .price').textContent"), '1');
  assert.equal(await ev("document.querySelector('.store-card[data-card=sword] .price').textContent"), '5');
  assert.ok(await ev("document.querySelector('.store-card[data-card=mana] .price').textContent === '2'"));
  assert.ok(await ev("document.querySelector('.hand-card[data-card=coin] img').src.endsWith('/copper.png')"));
  assert.equal(await ev("document.querySelectorAll('.hand-card').length"), 5);
  await wait(500);
  assert.ok(await ev(`(() => {
    const game = new Rift.Game(() => 0.5);
    game.gain('laser');
    game.gain('split');
    game.start();
    const b = new Rift.Battle(game), p = game.player;
    const enemy = b.spawn('armor', { x: p.x + 100, y: p.y });
    b.grid.rebuild(b.mobs);
    b.engine.fire(enemy);
    const path = new Path2D();
    for (const beam of b.beams) Rift.appendBeamPath(path, beam);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.lineWidth = 2;
    return ctx.isPointInStroke(path, enemy.x, enemy.y)
      && [-1, 1].every(side => ctx.isPointInStroke(path, enemy.x, enemy.y + side * 8)
        && !ctx.isPointInStroke(path, enemy.x - 8, enemy.y + side * 8));
  })()`), 'both laser branches leave the same impact point at right angles');
  await snapshot('desktop');
  await act('codex');
  assert.equal(await ev("document.querySelectorAll('.codex-card').length"), 75);
  for (const id of ['skin', 'regen', 'dash', 'life', 'fire', 'poison', 'reserve', 'preorder', 'repair'])
    assert.ok(await ev("!document.querySelector('.codex-card[data-card=" + id + "]')"));
  for (const [id, name] of [
    ['research', '심층 연구'], ['redraw', '전면 교체'], ['ledger', '보급 장부'], ['grant', '장비 보조금'],
  ])
    assert.equal(await ev("document.querySelector('.codex-card[data-card=" + id + "]').textContent.trim()"), name);
  assert.ok(await ev("!!document.querySelector('.codex-card[data-card=coin]') && !!document.querySelector('.codex-card[data-card=mana]')"));
  const codexPoint = await ev(`(() => {
    const card = document.querySelector('.codex-card[data-card=repulse]');
    card.scrollIntoView({block:'center'});
    const r = card.getBoundingClientRect();
    return {x:r.x+r.width/2, y:r.y+r.height/2};
  })()`);
  await wait(80);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...codexPoint });
  assert.ok(await ev("document.querySelector('#tip').offsetWidth > 0 && document.querySelector('#tip').textContent.includes('넉백 거리 +4')"));
  await act('close');
  assert.equal(await ev("document.querySelector('#tip').offsetWidth"), 0);
  assert.ok(await ev("!document.querySelector('#enemy-count, #dbg-enemy-count, .arena input[type=range]')"));
  await act('settings');
  await act('debug');
  const slider = "document.querySelector('.dialog #dbg-enemy-count')";
  const density = "document.querySelector('#dbg-enemy-count-value').value";
  assert.deepEqual(
    await ev(`(() => { const s = ${slider}; return [s.type, s.min, s.max, s.step, s.value]; })()`),
    ['range', '0.5', '20', '0.25', '1'],
  );
  const track = await ev(`(() => {
    const s = ${slider};
    s.scrollIntoView({block: 'center'});
    const r = s.getBoundingClientRect();
    return {left: r.left + 7, right: r.right - 7, y: r.top + r.height / 2};
  })()`);
  const mouse = (type, x) => send('Input.dispatchMouseEvent', {
    type, x, y: track.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1,
  });
  await mouse('mousePressed', track.left);
  await mouse('mouseReleased', track.left);
  assert.equal(await ev(density), '0.5배 · 27마리');
  await mouse('mousePressed', track.left);
  await mouse('mouseMoved', (track.left + track.right) / 2);
  await mouse('mouseMoved', track.right);
  assert.equal(await ev(density), '20배 · 1080마리');
  await mouse('mouseReleased', track.right);
  await act('close');
  await act('wave');
  assert.ok(await ev("document.querySelector('.dialog-content').textContent.includes('등장 예정 1080마리')"));
  await act('close');
  assert.equal(
    await ev(
      "Array.from(document.querySelectorAll('.store-card')).slice(0,5).map(c=>c.dataset.card).join(',')",
    ),
    'coin,silver,gold,mana,sword',
  );
  assert.ok(
    await ev(
      "!document.querySelector('.dialog') && !!document.querySelector('.arena #market') && !!document.querySelector('.arena #hand')",
    ),
  );
  for (const info of ['stats', 'wave']) {
    await act(info);
    assert.ok(await ev("!!document.querySelector('.dialog')"));
    await act('close');
  }
  for (const [panel, row] of [
    ['market', 'shop-row'],
    ['hand', 'hand-body'],
  ]) {
    await act('fold-' + panel);
    assert.ok(await ev("document.getElementById('" + row + "').hidden"));
    await act('fold-' + panel);
    assert.ok(await ev("!document.getElementById('" + row + "').hidden"));
  }
  const rerollDisabled = () => ev("document.querySelector('[data-act=reroll-shop]').disabled");
  const wallet = () => ev("Number(document.querySelector('.wallet strong b').textContent)");
  const shopCards = () => ev("Array.from(document.querySelectorAll('.store-card'), c => c.dataset.card)");
  assert.ok(await rerollDisabled());
  await act('usecoins');
  const beforeGold = await wallet(), beforeShop = await shopCards();
  assert.ok(beforeGold > 0 && !(await rerollDisabled()));
  await act('reroll-shop');
  const afterShop = await shopCards();
  assert.equal(await wallet(), beforeGold - 1);
  assert.equal(afterShop.length, 10);
  assert.deepEqual(afterShop.slice(0, 5), ['coin', 'silver', 'gold', 'mana', 'sword']);
  assert.notDeepEqual(afterShop.slice(5), beforeShop.slice(5));
  await act('inventory');
  await click('[data-act="tab"][data-zone="used"]');
  assert.ok(await ev("document.querySelectorAll('.catalog-card').length>0"));
  await act('close');
  await act('settings');
  await act('debug');
  await ev("document.querySelector('#dbg-n').value=30");
  await act('dbg-money');
  await ev("document.querySelector('#dbg-hand').value='sacrifice,mana,sacrifice'");
  await act('dbg-hand');
  await act('close');
  const beforeSacrifice = await wallet();
  await click('.hand-card[data-card=sacrifice]');
  assert.equal(await ev("document.querySelector('[data-act=detail-do]').disabled"), false);
  await act('detail-do');
  await click('.choose-item:not([disabled])');
  await act('confirm');
  assert.equal(await wallet(), beforeSacrifice + 2);
  await click('.hand-card[data-card=sacrifice]');
  assert.equal(await ev("document.querySelector('[data-act=detail-do]').disabled"), true);
  await act('close');
  await send('Input.dispatchKeyEvent', {type:'keyDown', key:'1', code:'Digit1', windowsVirtualKeyCode:49});
  await send('Input.dispatchKeyEvent', {type:'keyUp', key:'1', code:'Digit1', windowsVirtualKeyCode:49});
  assert.equal(await ev("document.querySelectorAll('.hand-card[data-card=sacrifice]').length"), 1);
  assert.equal(await wallet(), beforeSacrifice + 2);
  await act('settings');
  await act('debug');
  await ev("document.querySelector('#dbg-hand').value='regain,coin,mana,greed,alchemy,sword,capacitor'");
  await act('dbg-hand');
  await act('close');
  await click('.store-card');
  const detailTags = () => ev("Array.from(document.querySelectorAll('.big-detail .tag'), t => t.textContent)");
  assert.deepEqual(await detailTags(), ['재화', '사용 효과']);
  await act('detail-do');
  await click('.hand-card[data-card="mana"]');
  assert.deepEqual(await detailTags(), ['순수 강화']);
  assert.ok(await ev("document.querySelector('.big-detail').textContent.includes('공격력 +10')"));
  await act('close');
  await click('.hand-card[data-card="greed"]');
  assert.deepEqual(await detailTags(), ['재화', '사용 효과', '드로우']);
  await act('close');
  await click('.hand-card[data-card="regain"]');
  await act('detail-do');
  assert.ok(await ev("!!document.querySelector('.choose-item:not(:disabled) [data-tag=\"재화\"]')"));
  await click('.choose-item:not([disabled])');
  await act('confirm');
  const swordUid = await ev("document.querySelector('.hand-card[data-card=sword]').dataset.index");
  const balance = await wallet();
  await click('.hand-card[data-card=alchemy]');
  await act('detail-do');
  await click('.choose-item[data-index="' + swordUid + '"]');
  await act('confirm');
  assert.ok(await ev("document.querySelector('.modal-intro').textContent.includes('6골드 이하')"));
  assert.equal(await ev("document.querySelector('.choose-item[data-index=\"1\"]').disabled"), false);
  await click('.choose-item[data-index="0"]');
  await act('confirm');
  assert.equal(await wallet(), balance);
  assert.ok(await ev("!document.querySelector('.hand-card[data-card=sword], .dialog')"));
  await click('.hand-card[data-card=capacitor]');
  await act('detail-do');
  await act('stats');
  assert.ok(await ev("document.querySelector('.dialog-content').textContent.includes('남은 골드당 공격력 +10')"));
  await act('close');
  await act('preview');
  assert.ok(await ev("!!document.querySelector('.test-flag')"));
  await act('preview');
  await ev(`(() => {
    const step = Rift.Battle.prototype.step;
    Rift.Battle.prototype.step = function (...args) {
      window.observedBattle = this;
      Rift.Battle.prototype.step = step;
      return step.apply(this, args);
    };
  })()`);
  await act('start');
  assert.ok(await ev("document.body.classList.contains('combat')"));
  assert.equal(await ev("getComputedStyle(document.querySelector('#hand')).display"), 'none');
  assert.ok(await ev("!document.querySelector('#battle-strip').hidden && document.querySelector('#battle-strip').textContent.includes('/ 1080')"));
  await send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'd',
    code: 'KeyD',
    windowsVirtualKeyCode: 68,
  });
  await wait(300);
  const cover = await call('Target.createTarget', { url: 'about:blank', background: true });
  const switchTo = async (targetId, hidden) => {
    await call('Target.activateTarget', { targetId });
    for (let i = 0; i < 30 && (await ev('document.hidden')) !== hidden; i++) await wait(50);
    assert.equal(await ev('document.hidden'), hidden);
  };
  const elapsed = () => ev('window.observedBattle.elapsed');
  const clockOffset = () => ev('performance.now() / 1000 - window.observedBattle.elapsed');
  const beforeHideOffset = await clockOffset();
  await switchTo(cover.targetId, true);
  const away = await elapsed();
  for (let i = 0; i < 40 && (await elapsed()) < away + 0.8; i++) await wait(100);
  assert.ok((await elapsed()) >= away + 0.8, 'combat advances in the hidden tab');
  const stoppedX = await ev('window.observedBattle.g.player.x');
  await send('Page.setWebLifecycleState', { state: 'frozen' });
  await wait(1250);
  await send('Page.setWebLifecycleState', { state: 'active' });
  await switchTo(page.targetId, false);
  for (let i = 0; i < 40 && Math.abs((await clockOffset()) - beforeHideOffset) > 0.15; i++) await wait(50);
  assert.ok(Math.abs((await clockOffset()) - beforeHideOffset) < 0.15, 'combat accounts for suspended time exactly once');
  assert.ok(Math.abs((await ev('window.observedBattle.g.player.x')) - stoppedX) < 1, 'hidden tab releases held movement');
  assert.ok(await ev("!document.querySelector('.center-msg')"));
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 });
  await act('pause');
  assert.ok(await ev("!!document.querySelector('.center-msg .primary')"));
  const hudTime = "document.querySelector('[aria-label=\"경과 시간\"]').textContent.trim()";
  const pausedTime = await ev(hudTime);
  const pausedCombat = await elapsed();
  await switchTo(cover.targetId, true);
  await wait(1100);
  await switchTo(page.targetId, false);
  assert.equal(await elapsed(), pausedCombat);
  assert.equal(await ev(hudTime), pausedTime);
  await call('Target.closeTarget', { targetId: cover.targetId });
  await act('pause');
  await snapshot('battle');
  await act('settings');
  await act('debug');
  assert.ok(await ev(slider + '.disabled'));
  await ev("document.querySelector('#dbg-round').value=40");
  await act('dbg-round');
  assert.equal(await ev(density), '20배 · 6160마리');
  await ev(slider + '.focus()');
  await send('Input.dispatchKeyEvent', {type:'keyDown', key:'Home', code:'Home', windowsVirtualKeyCode:36});
  await send('Input.dispatchKeyEvent', {type:'keyUp', key:'Home', code:'Home', windowsVirtualKeyCode:36});
  assert.equal(await ev(density), '0.5배 · 154마리');
  await ev("document.querySelector('#dbg-card').value='sword';document.querySelector('#dbg-n').value=60");
  await act('dbg-gain');
  await ev("document.querySelector('#dbg-card').value='longshot';document.querySelector('#dbg-n').value=15");
  await act('dbg-gain');
  await ev("document.querySelector('#dbg-card').value='ring';document.querySelector('#dbg-n').value=30");
  await act('dbg-gain');
  await ev("document.querySelector('#dbg-speed').value='20'");
  await act('dbg-speed');
  await ev("document.querySelector('#dbg-hand').value='laser,chain,multi,repulse'");
  await act('dbg-hand');
  await act('dbg-god');
  await act('close');
  const started = await ev('performance.now()');
  await act('start');
  assert.ok(await ev("!document.querySelector('#battle-strip').hidden"), 'combat starts on click');
  await wait(3200);
  const clock = await ev(`({ now: performance.now(), text: ${hudTime} })`);
  const [minutes, seconds] = clock.text.split(':').map(Number);
  const activeSeconds = (clock.now - started) / 1000;
  assert.ok(Math.abs(minutes * 60 + seconds - activeSeconds) < 1.4, 'HUD follows real time at 20x');
  for (
    let i = 0;
    i < 180 && !(await ev("document.querySelector('.result strong')?.textContent==='최종 방어 성공'"));
    i++
  )
    await wait(100);
  assert.ok(await ev("document.querySelector('.result strong')?.textContent==='최종 방어 성공'"));
  await click('.result [data-act="reset"]');
  await act('settings');
  await act('debug');
  assert.equal(await ev(density), '1배 · 54마리');
  await act('reset');
  await act('reset-yes');
  assert.equal(await ev("document.querySelectorAll('.hand-card').length"), 5);
  for (const [width, height] of [
    [1280, 720],
    [948, 576],
    [667, 375],
    [768, 1024],
    [390, 844],
    [320, 600],
  ]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await wait(120);
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'), 'page overflow at ' + width);
    assert.ok(
      await ev(
        `(()=>{const market=document.querySelector('#market').getBoundingClientRect(), hand=document.querySelector('#hand').getBoundingClientRect(), start=document.querySelector('.start-btn').getBoundingClientRect();return market.top>=0&&market.bottom<start.top&&hand.bottom<=innerHeight+1&&Array.from(document.querySelectorAll('.store-card')).every(c=>{const r=c.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;});})()`,
      ),
      'overlay geometry at ' + width,
    );
    assert.ok(
      await ev(
        `(()=>{const r=document.querySelector('#field').getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.id==='field';})()`,
      ),
      'unobscured core at ' + width,
    );
    if (width === 390) await snapshot('mobile');
    if (width === 948) await snapshot('reference-size');
  }
  await act('wave');
  assert.ok(await ev("document.querySelector('.dialog-head').textContent.includes('적 구성')"));
  await act('close');
  await ev(
    "document.querySelector('.store-card').dispatchEvent(new PointerEvent('click',{bubbles:true,pointerType:'touch'}))",
  );
  assert.ok(await ev("!!document.querySelector('[data-act=detail-do]')"));
  await act('close');
  await act('settings');
  await act('debug');
  await ev("document.querySelector('#dbg-hand').value = Array(12).fill('coin').join(',')");
  await act('dbg-hand');
  await act('close');
  await wait(450);
  const handStrip = "document.querySelector('.hand-scroll')";
  const handCount = "document.querySelectorAll('.hand-card').length";
  assert.ok(await ev(`((s) => s.scrollWidth > s.clientWidth && getComputedStyle(s).scrollbarWidth === 'none')(${handStrip})`));
  const handPoint = () => ev(`(() => {
    const strip = ${handStrip};
    const r = strip.getBoundingClientRect();
    const images = [...strip.querySelectorAll('.card-art img')].map(n => n.getBoundingClientRect());
    const visible = images.find(i => i.left >= r.left + 40 && i.right <= r.right);
    return {x: visible.left + visible.width / 2, y: visible.top + visible.height / 2};
  })()`);
  const point = await handPoint();
  const mouseOnHand = (type, offset) => send('Input.dispatchMouseEvent', {
    type, x: point.x + offset, y: point.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1,
  });
  await mouseOnHand('mousePressed', 0);
  await mouseOnHand('mouseMoved', -12);
  await mouseOnHand('mouseMoved', -40);
  await mouseOnHand('mouseReleased', -40);
  assert.ok(await ev(handStrip + '.scrollLeft >= 39'));
  assert.equal(await ev(handCount), 12);
  await mouseOnHand('mousePressed', 0);
  await mouseOnHand('mouseMoved', 2);
  await mouseOnHand('mouseReleased', 2);
  assert.deepEqual(await detailTags(), ['재화', '사용 효과']);
  await act('detail-do');
  assert.equal(await ev(handCount), 11);

  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  const swipe = await handPoint();
  const touch = (type, x) => send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: swipe.y }],
  });
  const previousScroll = await ev(handStrip + '.scrollLeft');
  await touch('touchStart', swipe.x);
  for (const offset of [12, 28, 44, 60]) {
    await touch('touchMove', swipe.x - offset);
    await wait(45);
  }
  await touch('touchEnd');
  await wait(150);
  assert.ok(await ev(handStrip + '.scrollLeft') > previousScroll);
  assert.equal(await ev(handCount), 11);
  assert.ok(await ev("!document.querySelector('.dialog')"));
  await ev(`(() => {
    const card = ${handStrip}.querySelector('.hand-card:last-child');
    card.scrollIntoView({inline: 'end', block: 'nearest'});
  })()`);
  await wait(350);
  const last = await ev(`(() => {
    const card = document.querySelector('.hand-card:last-child');
    const r = card.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return { x, y, visible: card.contains(document.elementFromPoint(x, y)) };
  })()`);
  assert.ok(last.visible, 'last hand card is reachable');
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: last.x, y: last.y }] });
  await touch('touchEnd');
  await wait(400);
  assert.ok(await ev("!!document.querySelector('[data-act=detail-do]')"), 'tapping a hand card opens its details');
  assert.deepEqual(await detailTags(), ['재화', '사용 효과']);
  await act('close');
  await act('settings');
  await act('debug');
  await ev("document.querySelector('#dbg-hand').value = 'chain,split,saw,laser'");
  await act('dbg-hand');
  await act('close');
  await ev(`(() => {
    const ctx = document.querySelector('#field').getContext('2d');
    const draw = ctx.drawImage;
    window.sawDraws = 0;
    ctx.drawImage = function(img, ...args) {
      if (img.src?.endsWith('/saw.png')) window.sawDraws++;
      return draw.call(this, img, ...args);
    };
  })()`);
  await act('preview');
  await wait(800);
  assert.ok(await ev("!!document.querySelector('.test-flag')"), 'mixed special attack preview renders');
  assert.ok(await ev('window.sawDraws > 1'), 'orbiting laser and lightning attacks draw the saw sprite');
  await act('preview');
  assert.deepEqual(errors, []);
  console.log(
    'PASS Chromium prep, purchase, card choice, inventory, preview, combat, hidden tab, freeze recovery, manual pause, final wave victory, reset, touch details, six responsive sizes, zero runtime exceptions.',
  );
})()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    clearTimeout(timeout);
    if (child.exitCode === null) {
      await call('Browser.close').catch(() => {});
      child.kill();
    }
  });
