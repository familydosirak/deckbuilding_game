namespace Rift {
  const esc = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  export function drawModal(app: App) {
    const g = app.g,
      p = g.player,
      z = p.zones,
      ch = g.choice,
      root = app.el('modal-root');
    let title = '',
      body = '';
    if (ch) {
      if (app.lastChoice !== ch) {
        app.chosen = [];
        app.amount = 0;
        app.lastChoice = ch;
      }
      title = choiceTitles[ch.effect.action || ch.effect.op];
      const e = ch.effect;
      const shopChoice = e.op === 'alchemyShop';
      body = shopChoice
        ? `<p class="modal-intro">기본 가격 ${e.n}골드 이하 · 1장 무료 구매</p>`
        : `<p class="modal-intro"><b>${cards[ch.source.id].name}</b> · ${cards[ch.source.id].usage}</p>`;
      if (e.op === 'spend')
        body +=
          '<div class="amounts">' +
          Array.from(
            { length: ch.max + 1 },
            (_, n) =>
              `<button data-act="amount" data-index="${n}" class="${app.amount === n ? 'selected' : ''}">${miniCoin}${n}</button>`,
          ).join('') +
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
              const card = cards[id];
              const tags = e.filter === 'money' || e.filter === 'active' ? cardTags(card) : '';
              const price = shopChoice || e.action === 'alchemy' ? ` · ${card.cost} G` : '';
              return `<button data-act="choose" data-index="${index}" class="choose-item ${i >= 0 ? 'selected' : ''}" ${ch.eligible.includes(index) ? '' : 'disabled'}><img src="${art(card.icon, palette(id))}" alt=""><span><b>${card.name}${price}</b><small>${card.usage || card.passive}</small>${tags}</span><em>${i < 0 ? '◇' : i + 1}</em></button>`;
            })
            .join('') +
          '</div>';
      }
      const valid = e.op === 'spend' || app.chosen.length >= ch.min,
        destructive = ['remove', 'salvage', 'alchemy', 'sacrifice'].includes(e.action!);
      let confirmLabel = '선택 확정';
      if (destructive) confirmLabel = '선택한 카드 영구 제거';
      if (e.action === 'forge') confirmLabel = '선택한 카드 변환';
      if (shopChoice) confirmLabel = app.chosen.length ? '무료 구매' : '구매 건너뛰기';
      const target = e.action === 'alchemy' && ch.options.find(c => c.uid === app.chosen[0]);
      if (target && !g.shop.some(id => id && cards[id].cost <= cards[target.id].cost + 1))
        body += '<p class="helper">구매 가능한 상품이 없어 선택한 카드만 제거됩니다.</p>';
      body +=
        '<div class="dialog-bottom"><span>' +
        (e.op === 'spend' ? app.amount + '골드' : app.chosen.length + ' / ' + ch.max + '장 선택') +
        '</span><button class="primary" data-act="confirm" ' +
        (valid ? '' : 'disabled') +
        '>' +
        confirmLabel +
        '</button></div>';
    } else if (!app.modal) {
      root.innerHTML = '';
      document.body.classList.remove('has-modal');
      return;
    } else if (app.modal === 'codex') {
      const all = Object.values(cards);
      title = '전체 카드 도감 · ' + all.length + '종';
      body = Array.from(new Set(all.map(c => c.category)), category => {
        const entries = all.filter(c => c.category === category).map(c =>
          `<button class="codex-card" data-act="inspect-card" data-card="${c.id}" aria-describedby="tip"><img src="${art(c.icon, palette(c.id))}" alt=""><span>${c.name}</span></button>`
        ).join('');
        return `<section class="codex-group"><h3>${category}</h3><div class="codex-grid">${entries}</div></section>`;
      }).join('');
    } else if (app.modal === 'inventory') {
      title = '카드 영역';
      const current = app.inventory,
        all = current === 'all' ? owned(p) : z[current as Zone];
      const groups: Values = {};
      all.forEach((c) => (groups[c.id] = (groups[c.id] || 0) + 1));
      body =
        '<div class="tabs">' +
        ['all', ...activeZones, 'removed']
          .map(
            (k) =>
              `<button class="${k === current ? 'active' : ''}" data-act="tab" data-zone="${k}">${k === 'all' ? '전체' : zoneNames[k as Zone]} <b>${k === 'all' ? owned(p).length : z[k as Zone].length}</b></button>`,
          )
          .join('') +
        '</div>';
      body +=
        '<div class="catalog">' +
        Object.keys(groups)
          .sort((a, b) => cards[a].name.localeCompare(cards[b].name))
          .map(
            (id) =>
              `<div class="catalog-card">${detailed(id)}<div class="copies">× ${groups[id]}</div></div>`,
          )
          .join('') +
        '</div>' +
        (!all.length ? '<p class="empty-list">이 영역에 카드가 없습니다.</p>' : '');
    } else if (app.modal === 'stats') {
      title = '플레이어 능력치';
      const a = p.attack;
      const rows: [string, string | number][] = [
        ['체력', Math.ceil(p.hp) + ' / ' + a.maxHp],
        ['이동속도', (a.speed * config.combatPace * g.speed).toFixed(0)],
        ['공격력', +a.damage.toFixed(1)],
        ['초당 공격', +(a.rate * config.combatPace * g.speed).toFixed(2)],
        ['사거리', +a.range.toFixed(1)],
        ['투사체 속도', +(a.shotSpeed * config.combatPace * g.speed).toFixed(1)],
        ['넉백 거리', a.knockback],
        ['투사체 크기', +a.size.toFixed(2)],
        ['투사체 수', a.shots],
        ['치명타 확률', Math.round(a.crit * 100) + '%'],
        ['치명타 피해', a.critDamage + '배'],
        ['피해 감소', Math.round(a.resist * 100) + '%'],
        ['초당 체력 회복', a.regen],
      ];
      const breakdown = (v: Values) =>
        Object.entries(v).length
          ? Object.entries(v)
              .map(([k, n]) => '<span class="tag">' + statLabels[k] + ' ' + valueText(k, n) + '</span>')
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
    } else if (app.modal === 'help') {
      title = '플레이 가이드';
      body = `<div class="guide">
      <h3>${ic('shield')} 코어 방어</h3><p>플레이어를 조작해 중앙의 코어를 ${config.rounds}라운드까지 지키세요. 코어의 피해는 다음 라운드에도 유지됩니다.</p>
      <h3>${ic('cards')} 준비 단계</h3><p>매 라운드 5장을 뽑습니다. 동전을 눌러 골드를 얻고 상점 카드를 구매하세요. 남은 골드는 전투를 시작하면 사라집니다.</p>
      <p>카드를 누르면 태그와 효과를 확인하고 구매하거나 사용할 수 있습니다. 보유 효과는 구매한 순간부터 적용되며 같은 카드를 모으면 중첩됩니다.</p>
      <h3>${ic('aim')} 전투 단계</h3><p>WASD 또는 방향키로 이동합니다. 터치 화면에서는 전장을 누른 채 끌어 이동하세요. 사거리 안에서 가장 가까운 적을 자동으로 공격합니다.</p>
      <p>모든 예정 적을 처치하면 다음 라운드가 시작됩니다. 플레이어는 쓰러진 뒤 ${config.respawn}초 후 부활합니다. 첫 보스는 ${config.wave.firstBossRound}라운드에 등장하고, 이후 ${config.wave.bossEvery}라운드마다 등장합니다.</p>
      <h3>${ic('keyboard')} 단축키</h3><p>1–9 손패 사용 · Space 전투 일시정지 · Esc 창 닫기 · F2 개발자 패널</p></div>`;
    } else if (app.modal === 'settings') {
      title = '게임 설정';
      body =
        '<div class="settings-list"><div><span>효과음</span>' +
        button('sound', ic(app.sound ? 'sound' : 'mute'), 'tool square', '효과음 전환') +
        '</div><div><span>조작 및 게임 규칙</span>' +
        button('help', ic('help') + ' 도움말', 'small-btn') +
        '</div><div><span>개발자 테스트</span>' +
        button('debug', ic('terminal') + ' 패널 열기', 'small-btn') +
        '</div><div><span>현재 게임</span>' +
        button('reset', '처음부터 시작', 'small-btn') +
        '</div></div>';
    } else if (app.modal === 'reset') {
      title = '게임을 초기화할까요?';
      body =
        '<p>현재 덱과 라운드 진행 기록이 사라집니다.</p><div class="dialog-bottom">' +
        button('close', '취소', 'small-btn') +
        button('reset-yes', '초기화', 'primary') +
        '</div>';
    } else if (app.modal === 'detail') {
      title = '카드 상세';
      body = '<div class="big-detail">' + detailed(app.detailId) + '</div>';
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
      if (t?.act === 'hand' && cards[app.detailId].use.length) {
        const card = p.zones.hand.find((c) => c.uid === t.index);
        const disabled = card && g.canPlay(card) ? '' : ' disabled';
        body += `<div class="dialog-bottom"><button data-act="detail-do" class="primary"${disabled}>카드 사용</button></div>`;
      }
    } else if (app.modal === 'wave') {
      title = '웨이브 ' + pad(g.round) + ' 적 구성';
      const battle = app.battle,
        pending = g.wave.slice(battle?.next || 0);
      const summary = battle
        ? `생존 ${battle.mobs.length} · 등장 예정 ${pending.length} · 처치 ${battle.kills}`
        : `등장 예정 ${pending.length}마리 · 마지막 등장 ${timeStr(g.wave[g.wave.length - 1].time / g.speed)}`;
      body =
        '<p>' +
        summary +
        '</p><div class="catalog">' +
        (Object.keys(enemies) as Species[])
          .filter((k) => g.wave.some((e) => e.type === k) || battle?.mobs.some((m) => m.type === k))
          .map((k) => {
            const remaining = pending.filter((e) => e.type === k).length;
            const count = battle
              ? `생존 ${battle.mobs.filter((m) => m.type === k).length} · 예정 ${remaining}`
              : '×' + remaining;
            return `<div class="catalog-card"><div class="detail-name"><img src="${art(k)}" alt=""><div><small>${enemies[k].role}</small><strong>${enemies[k].name}</strong></div><b>${count}</b></div></div>`;
          })
          .join('') +
        '</div>';
    } else if (app.modal === 'debug') {
      title = '개발자 테스트';
      body = debugPanel(app);
    }
    const wide = app.modal === 'debug' || app.modal === 'codex';
    root.innerHTML = `<div class="shade"><section class="dialog ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dialog-head"><h2>${ic(ch ? 'hand' : app.modal === 'debug' ? 'terminal' : app.modal === 'codex' ? 'book' : 'layer')}${title}</h2>${ch ? '' : button('close', ic('close'), 'tool square', '닫기')}</div><div class="dialog-content">${body}</div></section></div>`;
    document.body.classList.add('has-modal');
    const dialog = root.querySelector<HTMLElement>('.dialog')!;
    const slider = dialog.querySelector<HTMLInputElement>('#dbg-enemy-count');
    if (slider) {
      const output = dialog.querySelector<HTMLOutputElement>('#dbg-enemy-count-value')!;
      const showCount = () => {
        const value = slider.valueAsNumber;
        output.value = `${value}배 · ${waveCounts(g.round, value).total}마리`;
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
      if (ev.key !== 'Tab') return;
      const els = dialog.querySelectorAll<HTMLElement>('button:not(:disabled),select,input,textarea');
      if (!els.length) return;
      if (ev.shiftKey && (document.activeElement === els[0] || document.activeElement === dialog)) {
        ev.preventDefault();
        els[els.length - 1].focus();
      } else if (!ev.shiftKey && document.activeElement === els[els.length - 1]) {
        ev.preventDefault();
        els[0].focus();
      }
    };
  }
  function debugPanel(app: App) {
    const g = app.g,
      p = g.player,
      z = p.zones,
      prep = g.ready,
      card = app.detailId || 'laser';
    const bs = (a: string, l: string, enabled = true) =>
      '<button data-act="dbg-' +
      a +
      '" class="small-btn" ' +
      (enabled ? '' : 'disabled') +
      '>' +
      l +
      '</button>';
    const fl = (id: string, n: number, max: number) =>
      `<input type="number" id="${id}" min="1" max="${max}" value="${n}">`;
    const { min, max, step } = config.wave.countMultiplier;
    return `<div class="debug-section"><h3>카드 및 재화</h3><div class="debug-line"><select id="dbg-card">${Object.values(
      cards,
    )
      .map(
        (c) =>
          '<option value="' + c.id + '" ' + (c.id === card ? 'selected' : '') + '>' + c.name + '</option>',
      )
      .join(
        '',
      )}</select>${fl('dbg-n', 1, 99)}${bs('gain', '버린 더미에 획득', prep)}${bs('money', '골드 추가', prep)}</div>
      <div class="debug-line"><select id="dbg-remove">${activeZones.flatMap((k) => z[k].map((c) => '<option value="' + k + '-' + c.uid + '">' + zoneNames[k] + ' · ' + cards[c.id].name + ' #' + c.uid + '</option>')).join('')}</select>${bs('remove', '선택 인스턴스 제거', prep)}</div>
      <label>테스트 손패 · 카드 ID 또는 이름을 쉼표로 구분<input id="dbg-hand" value="${z.hand.map((c) => c.id).join(', ')}"></label><div>${bs('hand', '손패 적용', prep)}</div>
      <label>덱 순서 · 다음 드로우부터 인스턴스 번호 입력<input id="dbg-order" value="${z.deck.map((c) => c.uid).join(', ')}"></label><div class="debug-line">${bs('order', '순서 적용', prep)}${bs('shuffle', '덱 셔플', prep)}${bs('draw', '강제 드로우', prep)}${bs('shop', '상점 갱신', prep)}</div></div>
      <div class="debug-section"><h3>웨이브 및 전투</h3><div class="debug-line"><span>라운드</span>${fl('dbg-round', g.round, config.rounds)}${bs('round', '이동')}<span>게임 속도</span><select id="dbg-speed">${[0.5, 1, 2, 5, 10, 20].map((n) => '<option ' + (g.speed === n ? 'selected' : '') + '>' + n + '</option>').join('')}</select>${bs('speed', '배속 적용')}</div>
      <div class="debug-density">
        <label for="dbg-enemy-count">몹 수 배율</label>
        <output id="dbg-enemy-count-value" for="dbg-enemy-count"></output>
        <input id="dbg-enemy-count" type="range" min="${min}" max="${max}" step="${step}" value="${g.enemyCountMultiplier}" ${prep ? '' : 'disabled'}>
      </div>
      <div class="debug-line"><select id="dbg-mob">${Object.entries(enemies)
        .map(([k, v]) => '<option value="' + k + '">' + v.name + '</option>')
        .join(
          '',
        )}</select>${bs('spawn', '전투 중 소환', g.phase === 'battle')}${bs('preview', '공격 조합 시험', prep)}</div>
      <div class="debug-line">${bs('core', '코어 회복')}${bs('heal', '플레이어 회복')}${bs('god', '무적 ' + (g.invincible ? '켜짐' : '꺼짐'))}${button('reset', '전체 초기화', 'small-btn')}</div></div>`;
  }
  export function debugAction(app: App, act: string) {
    if (!app.devEnabled || app.modal !== 'debug' || app.g.choice) return;
    const g = app.g,
      p = g.player,
      z = p.zones;
    const val = (id: string) => (app.el('dbg-' + id) as HTMLInputElement).value.trim(),
      amt = (id: string, cap: number) => clamp(Math.floor(Number(val(id)) || 1), 1, cap);
    const card = val('card'),
      n = amt('n', 99);
    app.detailId = card;
    switch (act) {
      case 'dbg-gain':
        for (let i = 0; i < n; i++) g.gain(card);
        break;
      case 'dbg-money':
        p.gold += n;
        g.rebuild();
        break;
      case 'dbg-remove': {
        const [zone, uid] = val('remove').split('-');
        const c = z[zone as Zone]?.find((c) => c.uid === Number(uid));
        if (c) g.move(c, zone as Zone, 'removed');
        break;
      }
      case 'dbg-hand': {
        const ids = val('hand')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t) => cards[t]?.id || Object.values(cards).find((c) => c.name === t)?.id);
        if (ids.some((id) => !id)) {
          app.toast('카드 ID 또는 이름을 확인하세요.');
          return;
        }
        for (const c of [...z.hand]) g.move(c, 'hand', 'discard');
        for (const id of ids) {
          const group = (['deck', 'discard'] as Zone[]).find((s) => z[s].some((c) => c.id === id));
          if (group) g.move(z[group].find((c) => c.id === id)!, group, 'hand');
          else g.gain(id!, 'hand');
        }
        break;
      }
      case 'dbg-order': {
        const ids = val('order')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map(Number);
        if (
          ids.length !== z.deck.length ||
          new Set(ids).size !== ids.length ||
          ids.some((uid) => !z.deck.some((c) => c.uid === uid))
        ) {
          app.toast('현재 덱의 모든 인스턴스 번호를 한 번씩 입력하세요.');
          return;
        }
        z.deck = ids.map((uid) => z.deck.find((c) => c.uid === uid)!);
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
        const round = amt('round', config.rounds);
        for (const k of ['hand', 'used'] as Zone[]) for (const c of [...z[k]]) g.move(c, k, 'discard');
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
        if (g.phase === 'battle') app.battle?.spawn(val('mob') as Species);
        break;
      case 'dbg-core':
        g.core = config.coreHp;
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
}
if (typeof document !== 'undefined') window.addEventListener('DOMContentLoaded', () => new Rift.App());
