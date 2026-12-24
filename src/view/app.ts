namespace Rift {
  export class App {
    g = new Game();
    battle: Battle | null = null;
    preview: Battle | null = null;
    field: Field;
    modal = '';
    inventory = 'all';
    sound = false;
    paused = false;
    chosen: number[] = [];
    amount = 0;
    lastChoice: Choice | null = null;
    keys = new Set<string>();
    touch: Point = { x: 0, y: 0 };
    devEnabled = false;
    detailId = '';
    previousGold = 0;
    private focusTrigger: HTMLElement | null = null;
    private lastTime = performance.now();
    private backgroundTimer?: number;
    acc = 0;
    lastHud = 0;
    toastUntil = 0;
    previousRects = new Map<string, DOMRect>();
    lastShotAudio = 0;
    heardShot = 0;
    detailTarget: { act: string; index: number } | null = null;
    constructor() {
      this.el('app').innerHTML = `<header class="topbar">
        <div class="brand">${crest}${wordmark()}</div><div id="hud" class="hud"></div>
        <nav class="top-actions" aria-label="게임 메뉴">${button('codex', ic('book'), 'tool square', '전체 카드 도감')}${button('sound', ic('mute'), 'tool square', '사운드 켜기')}${button('settings', ic('settings'), 'tool square', '설정')}</nav>
      </header>
      <main class="arena" aria-label="전투 필드">
        <canvas id="field" aria-label="네온 전초기지 전투 필드"></canvas>
        <div id="arena-overlay"></div>
        <nav class="field-tools" aria-label="전장 정보">
          ${button('stats', ic('user', 19), 'field-tool', '플레이어 정보')}${button('wave', ic('wave', 19), 'field-tool', '웨이브 정보')}
          ${button('preview', ic('aim', 19), 'field-tool prep-only', '시험 공격')}
        </nav>
        <section id="market" class="float-panel market prep-only" aria-label="상점">
          <div class="panel-head">${this.foldButton('market', 'shop', '상점', 'shop-row')}
            ${button('reroll-shop', '새로고침 · ' + config.shop.rerollCost + ' G', 'mini-btn', '상점 새로고침 · ' + config.shop.rerollCost + '골드')}</div>
          <div id="shop-row" class="shop-row"></div>
        </section>
        <div class="lower-dock prep-only">
          ${button('start', ic('play', 17) + '전투 시작', 'start-btn')}
          <section id="hand" class="float-panel hand-panel" aria-label="손패"></section>
        </div>
        <div id="battle-strip" class="battle-strip" hidden></div>
      </main>
      <div id="modal-root"></div><div id="tip" role="tooltip"></div><div id="toast" role="status" aria-live="polite"></div><div id="flies" aria-hidden="true"></div>`;
      this.field = new Field(this.el('field') as HTMLCanvasElement);
      this.bind();
      this.render();
      requestAnimationFrame(this.frame);
    }
    el(id: string) {
      return document.getElementById(id)!;
    }
    bind() {
      document.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).classList.contains('shade') && !this.g.choice) {
          this.close();
          return;
        }
        const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
        if (!el || el.hasAttribute('disabled')) return;
        if (el.dataset.card && !this.modal && this.g.ready) {
          this.detailId = el.dataset.card;
          this.detailTarget = { act: el.dataset.act!, index: Number(el.dataset.index) };
          this.open('detail');
          return;
        }
        this.action(el.dataset.act!, el);
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (this.g.choice) return;
          if (this.modal) {
            this.close();
            return;
          }
          if (this.g.phase === 'battle') this.action('pause');
          return;
        }
        if ((e.target as HTMLElement).matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey)
          return;
        if (e.key === 'F2') {
          e.preventDefault();
          if (!this.g.choice) {
            this.devEnabled = true;
            this.open('debug');
          }
          return;
        }
        if (this.modal || this.g.choice) return;
        const k = e.key.toLowerCase();
        if (
          ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k) &&
          this.g.phase === 'battle'
        ) {
          e.preventDefault();
          this.keys.add(k);
        }
        if (!e.repeat && /^[1-9]$/.test(k) && this.g.ready) {
          const c = this.g.player.zones.hand[+k - 1];
          if (c) this.activateHand(c.uid);
        }
        if (k === ' ' && this.g.phase === 'battle' && (e.target as HTMLElement).tagName !== 'BUTTON') {
          e.preventDefault();
          if (!e.repeat) this.action('pause');
        }
      });
      document.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
      document.addEventListener('pointerover', (e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
        if (el && e.pointerType !== 'touch') this.tooltip(el);
      });
      document.addEventListener('pointerout', (e) => {
        if ((e.target as HTMLElement).closest('[data-card]')) this.hideTip();
      });
      document.addEventListener('focusin', (e) => {
        const t = e.target as HTMLElement;
        if (t.matches('[data-card]:focus-visible')) this.tooltip(t);
      });
      document.addEventListener('focusout', () => this.hideTip());
      window.addEventListener('scroll', () => this.hideTip(), true);
      let origin: Point | null = null;
      const field = this.el('field');
      field.addEventListener('pointerdown', (e) => {
        if (this.g.phase === 'battle') {
          origin = { x: e.clientX, y: e.clientY };
          field.setPointerCapture(e.pointerId);
        }
      });
      field.addEventListener('pointermove', (e) => {
        if (origin) this.touch = { x: (e.clientX - origin.x) / 25, y: (e.clientY - origin.y) / 25 };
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
        if (document.hidden) releaseInput();
        this.syncBackgroundTimer();
        this.tick();
      });
      document.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        if (target.id === 'dbg-card') this.detailId = target.value;
      });
    }
    tooltip(el: HTMLElement) {
      if (this.g.choice) return;
      const tip = this.el('tip');
      tip.innerHTML = detailed(el.dataset.card!);
      tip.style.display = 'block';
      const r = el.getBoundingClientRect();
      const top = r.bottom + 8 + tip.offsetHeight < innerHeight ? r.bottom + 8 : r.top - tip.offsetHeight - 8;
      tip.style.left =
        clamp(r.left + r.width / 2 - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8) + 'px';
      tip.style.top = Math.max(8, top) + 'px';
    }
    hideTip() {
      this.el('tip').style.display = 'none';
    }
    toast(msg: string) {
      this.el('toast').textContent = msg;
      this.el('toast').classList.add('show');
      this.toastUntil = performance.now() + 2100;
    }
    open(name: string) {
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
      if (this.g.choice) return;
      this.hideTip();
      this.modal = '';
      this.lastTime = performance.now();
      this.renderModal();
      this.syncBackgroundTimer();
      if (this.focusTrigger?.isConnected) this.focusTrigger.focus({ preventScroll: true });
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
    foldButton(panel: string, icon: string, title: string, contentId: string) {
      return `<button type="button" class="fold" data-act="fold-${panel}" aria-controls="${contentId}" aria-expanded="true">${ic(icon, 16)}<strong>${title}</strong>${ic('chevron', 12)}</button>`;
    }
    togglePanel(panel: 'market' | 'hand', forced?: boolean) {
      const root = this.el(panel),
        toggle = root.querySelector<HTMLButtonElement>('.fold')!;
      const open = forced ?? toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      this.el(toggle.getAttribute('aria-controls')!).hidden = !open;
      root.classList.toggle('folded', !open);
      this.hideTip();
    }
    hud() {
      const g = this.g,
        p = g.player,
        prep = g.phase === 'prep',
        hp = Math.ceil(g.core);
      this.el('hud').innerHTML =
        `<div class="wave-hud" aria-label="웨이브 ${g.round} / ${config.rounds}"><span>WAVE</span><strong>${pad(g.round)}</strong><small>/ ${pad(config.rounds)}</small></div>
        <div class="core-hud" aria-label="코어 체력 ${hp} / ${config.coreHp}">${ic('shield', 17)}<div class="meter"><i style="width:${(hp / config.coreHp) * 100}%"></i></div><b>${hp}<small> / ${config.coreHp}</small></b></div>
        <div class="hud-end">${prep ? `<div class="wallet ${p.gold !== this.previousGold ? 'changed' : ''}" aria-label="보유 골드 ${p.gold}">${miniCoin}<strong><b>${p.gold}</b> G</strong></div>` : `<div class="pilot-hp" aria-label="플레이어 체력">${ic('heart', 15)}${Math.ceil(p.hp)}<small>/ ${p.attack.maxHp}</small></div>`}
        ${g.phase === 'battle' ? button('pause', ic(this.paused ? 'play' : 'pause'), 'tool square', this.paused ? '계속하기' : '일시정지') : ''}</div>`;
      this.previousGold = p.gold;
    }
    market() {
      const g = this.g,
        market = this.el('market');
      const row = market.querySelector('.shop-row')!;
      market.querySelector<HTMLButtonElement>('[data-act="reroll-shop"]')!.disabled = !g.canRerollShop;
      g.shop.forEach((id, i) => {
        const old = row.children[i] as HTMLElement | undefined,
          price = id ? g.cost(id) : 0;
        if (
          old?.dataset.card === id &&
          old.querySelector('.price')?.textContent === String(price) &&
          !g.events.some((e) => e.type === 'buy' && e.from === 'shop' + i)
        )
          return;
        const html = tile(id, 'shop', i, price);
        if (old) old.outerHTML = html;
        else row.insertAdjacentHTML('beforeend', html);
        row.children[i]?.animate(
          [
            { opacity: 0.4, transform: 'translateY(-4px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 220 },
        );
      });
    }
    hand() {
      const z = this.g.player.zones;
      const pile = (
        zone: 'deck' | 'discard',
      ) => `<button data-act="pile" data-zone="${zone}" class="pile ${zone}" aria-label="${zoneNames[zone]} 보기">
        <span class="cardback"><i></i>${ic(zone === 'deck' ? 'layer' : 'cards', 17)}</span><strong>${zone === 'deck' ? '덱' : '버림'} <b>${z[zone].length}</b></strong></button>`;
      const panel = this.el('hand');
      if (!panel.firstChild) {
        panel.innerHTML = `<div class="panel-head">${this.foldButton('hand', 'hand', '손패', 'hand-body')}
        <div class="hand-tools">${button('usecoins', miniCoin + '재화 사용', 'mini-btn')}${button('inventory', ic('layer', 15), 'tool square', '전체 카드 영역')}</div></div>
        <div id="hand-body" class="hand-body">${pile('deck')}<div class="hand-scroll"><div class="hand-row"></div></div>${pile('discard')}</div>`;
        this.bindHandDrag(panel.querySelector<HTMLElement>('.hand-scroll')!);
      }
      for (const zone of ['deck', 'discard'] as const) {
        const node = panel.querySelector('.pile.' + zone)!;
        node.querySelector('strong b')!.textContent = String(z[zone].length);
        node.setAttribute('aria-label', zoneNames[zone] + ' ' + z[zone].length + '장 보기');
      }
      const row = panel.querySelector('.hand-row')!,
        nodes = new Map<number, HTMLElement>();
      row.querySelectorAll<HTMLElement>('.card').forEach((n) => nodes.set(Number(n.dataset.index), n));
      row.querySelector('.empty-hand')?.remove();
      z.hand.forEach((c, i) => {
        const n = nodes.get(c.uid);
        if (n && n.dataset.card === c.id) {
          if (row.children[i] !== n) row.insertBefore(n, row.children[i] || null);
          nodes.delete(c.uid);
        } else {
          row.insertAdjacentHTML('beforeend', tile(c.id, 'hand', c.uid));
          (row.lastElementChild as HTMLElement).style.setProperty('--seq', String(i));
        }
      });
      nodes.forEach((n) => n.remove());
      if (!z.hand.length) row.innerHTML = '<span class="empty-hand">손패를 모두 사용했습니다.</span>';
    }
    private bindHandDrag(scroll: HTMLElement) {
      let drag: { id: number; x: number; left: number } | null = null;
      const finish = () => {
        drag = null;
        scroll.classList.remove('dragging');
      };
      scroll.addEventListener('dragstart', (e) => e.preventDefault());
      scroll.addEventListener('pointerdown', (e) => {
        // Touch uses the browser's native horizontal scrolling and tap cancellation.
        if (e.pointerType === 'touch' || !e.isPrimary || e.button !== 0 || scroll.scrollWidth <= scroll.clientWidth) return;
        drag = { id: e.pointerId, x: e.clientX, left: scroll.scrollLeft };
      });
      window.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!(e.buttons & 1)) return finish();
        const dx = e.clientX - drag.x;
        if (!scroll.hasPointerCapture(e.pointerId)) {
          if (Math.abs(dx) < 6) return;
          // Release the gesture on the strip so dragging across a card cannot play it.
          scroll.setPointerCapture(e.pointerId);
          scroll.classList.add('dragging');
          this.hideTip();
        }
        scroll.scrollLeft = drag.left - dx;
      });
      const endPointer = (e: PointerEvent) => {
        if (e.pointerId === drag?.id) finish();
      };
      window.addEventListener('pointerup', endPointer);
      window.addEventListener('pointercancel', endPointer);
      window.addEventListener('blur', finish);
    }
    fieldChrome() {
      const g = this.g,
        b = this.battle,
        strip = this.el('battle-strip');
      const test = document.querySelector<HTMLButtonElement>('[data-act="preview"]')!;
      test.setAttribute('aria-pressed', String(!!this.preview));
      test.title = this.preview ? '시험 종료' : '시험 공격';
      test.setAttribute('aria-label', test.title);
      strip.hidden = g.phase !== 'battle' || !b;
      if (!strip.hidden && b)
        strip.innerHTML = `<span aria-label="경과 시간">${ic('time', 14)} ${timeStr(b.elapsed)}</span><span aria-label="웨이브 처치 수">${ic('wave', 14)} ${b.kills} / ${g.wave.length}</span>`;
    }
    overlay() {
      const g = this.g,
        b = this.battle;
      let html = '';
      if (g.phase === 'clear' || g.phase === 'won' || g.phase === 'lost') {
        const loss = g.phase === 'lost',
          o = g.outcome;
        html =
          '<div class="result"><small>WAVE ' +
          pad(g.round) +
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
            : button('reset', '새 게임', 'primary')) +
          '</div>';
      }
      if (g.phase === 'battle' && this.paused)
        html =
          '<div class="center-msg"><small>일시정지</small>' +
          button('pause', ic('play') + ' 계속하기', 'primary') +
          '</div>';
      if (g.phase === 'battle' && !this.paused)
        html =
          '<div class="wave-progress"><i style="width:' +
          ((b?.kills || 0) / g.wave.length) * 100 +
          '%"></i></div>';
      if (this.preview && g.phase === 'prep') html = '<div class="test-flag"><i></i>시험 공격</div>';
      this.el('arena-overlay').innerHTML = html;
    }
    captureCards() {
      this.previousRects.clear();
      document
        .querySelectorAll<HTMLElement>('.hand-card')
        .forEach((n) => this.previousRects.set(n.dataset.index!, n.getBoundingClientRect()));
    }
    activateHand(uid: number) {
      this.captureCards();
      const c = this.g.player.zones.hand.find((v) => v.uid === uid);
      if (!c) return;
      if (!cards[c.id].use.length) {
        this.detailId = c.id;
        this.detailTarget = null;
        this.open('detail');
        return;
      }
      if (this.g.play(uid)) {
        tone(this.sound, c.id === 'coin' ? 820 : 540);
        this.render();
      }
    }
    action(act: string, el?: HTMLElement) {
      const g = this.g,
        p = g.player,
        index = Number(el?.dataset.index);
      if (g.choice && !['choose', 'amount', 'confirm'].includes(act)) return;
      if (this.modal && !g.choice && el && !el.closest('#modal-root')) return;
      this.captureCards();
      switch (act) {
        case 'fold-market':
          this.togglePanel('market');
          break;
        case 'fold-hand':
          this.togglePanel('hand');
          break;
        case 'reroll-shop':
          if (g.rerollShop()) this.render();
          break;
        case 'shop':
          if (!g.ready) return;
          if (!g.buy(index)) {
            this.toast('구매하려면 ' + Math.max(0, g.cost(g.shop[index]) - p.gold) + '골드가 더 필요합니다.');
            return;
          }
          tone(this.sound, 960);
          this.render();
          break;
        case 'hand':
          this.activateHand(index);
          break;
        case 'usecoins':
          if (!g.ready) return;
          {
            const cash = p.zones.hand.filter(
              (c) => cards[c.id].tags.includes('재화') && cards[c.id].use.every((e) => e.op === 'gold'),
            );
            if (!cash.length) {
              this.toast('바로 사용할 재화 카드가 없습니다.');
              return;
            }
            cash.forEach((c) => g.play(c.uid));
            tone(this.sound, 920);
            this.render();
            break;
          }
        case 'start':
          if (g.start()) {
            this.lastTime = performance.now();
            this.acc = 0;
            this.preview = null;
            this.battle = new Battle(g);
            this.heardShot = 0;
            this.paused = false;
            tone(this.sound, 320, 'triangle');
            for (const e of g.events.filter((e) => e.type === 'move' && e.to === 'discard'))
              this.fly(
                e.from === 'hand' ? '.hand-row' : '[data-act="inventory"]',
                '.pile.discard',
                e.id!,
                0,
                this.previousRects.get(String(e.uid)),
              );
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
            .querySelectorAll<HTMLElement>('[data-act="sound"]')
            .forEach((n) => {
              n.title = this.sound ? '사운드 끄기' : '사운드 켜기';
              n.setAttribute('aria-label', n.title);
              n.innerHTML = ic(this.sound ? 'sound' : 'mute');
            });
          tone(this.sound, 600);
          break;
        case 'preview':
          this.testAttack();
          break;
        case 'reset':
          if (['lost', 'won'].includes(g.phase)) this.reset();
          else this.open('reset');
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
          this.inventory = el!.dataset.zone!;
          this.open('inventory');
          break;
        case 'help':
        case 'settings':
        case 'stats':
        case 'codex':
          this.open(act);
          break;
        case 'inspect-card':
          if (el) this.tooltip(el);
          break;
        case 'wave':
          this.open('wave');
          break;
        case 'detail-do': {
          const t = this.detailTarget;
          if (!t) return;
          this.close();
          this.detailTarget = null;
          const node = document.querySelector<HTMLElement>(
            '[data-act="' + t.act + '"][data-index="' + t.index + '"]',
          );
          if (node) this.action(t.act, node);
          break;
        }
        case 'debug':
          this.devEnabled = true;
          this.open('debug');
          break;
        case 'choose': {
          const ch = g.choice!,
            pos = this.chosen.indexOf(index);
          if (pos >= 0) this.chosen.splice(pos, 1);
          else if (ch.max === 1) this.chosen = [index];
          else if (this.chosen.length < ch.max) this.chosen.push(index);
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
          if (act.startsWith('dbg-')) debugAction(this, act);
          break;
      }
    }
    reset() {
      this.g = new Game();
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
      if (!this.g.ready) return;
      if (this.preview) {
        this.preview = null;
        this.render();
        return;
      }
      const sim = new Game();
      sim.player = JSON.parse(JSON.stringify(this.g.player));
      sim.player.dead = 0;
      sim.invincible = true;
      const b = new Battle(sim);
      b.preview = true;
      this.preview = b;
      this.acc = 0;
      this.lastTime = performance.now();
      this.targets(b);
      this.render();
    }
    targets(b: Battle) {
      const p = b.g.player;
      const dx = p.x > config.world.w / 2 ? -1 : 1;
      const dy = p.y > config.world.h / 2 ? -1 : 1;
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI / 6;
        const offsetX = p.attack.mods.saw ? config.sawOrbitRadius * Math.cos(angle) : 100 + (i % 2) * 37;
        const offsetY = p.attack.mods.saw ? config.sawOrbitRadius * Math.sin(angle) : 20 + i * 25;
        b.spawn('grunt', { x: p.x + dx * offsetX, y: p.y + dy * offsetY });
      }
    }
    renderModal() {
      drawModal(this);
    }
    flush() {
      const events = this.g.events.splice(0),
        prep = this.g.phase === 'prep';
      for (const e of events) {
        if (e.type === 'notice') this.toast(e.text!);
        if (e.type === 'shuffle' && prep) {
          const pile = document.querySelector('.pile.deck');
          pile?.animate(
            [{ transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }],
            { duration: 350 },
          );
        }
        if (e.type === 'buy') {
          this.toast(cards[e.id!].name + ' 구매 · 버린 더미로 이동');
          this.fly('[data-act="shop"][data-index="' + e.from!.slice(4) + '"]', '.pile.discard', e.id!);
        }
        if (e.type === 'move' && e.id && prep) {
          const ref = (s: string) =>
            s === 'deck'
              ? '.pile.deck'
              : s === 'discard'
                ? '.pile.discard'
                : s === 'hand'
                  ? '.hand-row'
                  : '[data-act="inventory"]';
          const target = e.to === 'hand' ? '[data-act="hand"][data-index="' + e.uid + '"]' : ref(e.to!);
          this.fly(
            ref(e.from!),
            target,
            e.id,
            events.indexOf(e) * 22,
            e.from === 'hand' ? this.previousRects.get(String(e.uid)) : undefined,
          );
        }
      }
      if (this.preview) this.preview.g.player.attack = this.g.player.attack;
    }
    fly(from: string, to: string, id: string, delay = 0, origin?: DOMRect) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const a = origin || document.querySelector(from)?.getBoundingClientRect(),
        b = document.querySelector(to)?.getBoundingClientRect();
      if (!a || !b || !a.width || !b.width) return;
      const img = document.createElement('img');
      img.src = art(cards[id].icon, palette(id));
      img.className = 'fly';
      const sx = a.left + a.width / 2 - 14,
        sy = a.top + a.height / 2 - 14;
      img.style.left = sx + 'px';
      img.style.top = sy + 'px';
      this.el('flies').append(img);
      const ani = img.animate(
        [
          { opacity: 0, transform: 'scale(.6)' },
          { opacity: 0.88, offset: 0.2 },
          {
            opacity: 0,
            transform:
              'translate(' +
              (b.left + b.width / 2 - 14 - sx) +
              'px,' +
              (b.top + b.height / 2 - 14 - sy) +
              'px) scale(.7)',
          },
        ],
        { duration: 350, delay: Math.min(260, delay), fill: 'both' },
      );
      ani.onfinish = () => img.remove();
    }
    private get simulating() {
      return !this.paused && !this.modal && !this.g.choice &&
        ((this.g.phase === 'battle' && !!this.battle) || this.g.phase === 'clear' || !!this.preview);
    }
    private syncBackgroundTimer() {
      if (document.hidden && this.simulating) {
        this.backgroundTimer ??= window.setInterval(this.tick, 250);
      } else if (this.backgroundTimer !== undefined) {
        window.clearInterval(this.backgroundTimer);
        this.backgroundTimer = undefined;
      }
    }
    private tick = () => {
      const now = performance.now();
      const dt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const g = this.g,
        phase = g.phase;
      if (this.simulating) {
        this.acc += dt;
        const tickRate = 60 * config.combatPace * g.speed;
        const realSeconds = 1 / tickRate;
        const waveSeconds = realSeconds * g.speed;
        // Replay delayed ticks at their normal size. Keep any remaining time for the next callback.
        const deadline = now + (document.hidden ? 50 : 14);
        const steps = Math.floor(this.acc * tickRate);
        for (let i = 0; i < steps; i++) {
          this.acc -= realSeconds;
          if (g.phase === 'clear') g.advance(realSeconds);
          else if (g.phase === 'battle' && this.battle) {
            const x =
                Number(this.keys.has('d') || this.keys.has('arrowright')) -
                Number(this.keys.has('a') || this.keys.has('arrowleft')) +
                this.touch.x,
              y =
                Number(this.keys.has('s') || this.keys.has('arrowdown')) -
                Number(this.keys.has('w') || this.keys.has('arrowup')) +
                this.touch.y;
            this.battle.step(waveSeconds, this.field.moveFromScreen(x, y), realSeconds);
          } else if (this.preview) {
            this.preview.step(waveSeconds, undefined, realSeconds);
            if (!this.preview.mobs.length) this.targets(this.preview);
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
          if ((i + 1) % 60 === 0 && performance.now() >= deadline) break;
        }
      }
      if (phase !== g.phase) {
        if (g.phase === 'prep') {
          this.battle = null;
          this.togglePanel('market', true);
          this.togglePanel('hand', true);
        }
        this.render();
      } else if (!document.hidden && g.phase !== 'prep' && now - this.lastHud > 160) {
        this.hud();
        this.fieldChrome();
        this.overlay();
        this.lastHud = now;
      }
      if (document.hidden) {
        this.syncBackgroundTimer();
        return;
      }
      if (
        this.sound &&
        this.battle &&
        this.battle.attackId !== this.heardShot &&
        now - this.lastShotAudio > 150
      ) {
        this.heardShot = this.battle.attackId;
        this.lastShotAudio = now;
        tone(true, 200, 'triangle');
      }
      if (now > this.toastUntil) this.el('toast').classList.remove('show');
      this.field.draw(g, this.preview || this.battle, Math.min(dt, 0.1));
    };
    frame = () => {
      if (!document.hidden) this.tick();
      requestAnimationFrame(this.frame);
    };
  }
}
