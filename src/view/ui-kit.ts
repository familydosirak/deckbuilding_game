namespace Rift {
  const paths: Record<string, string> = {
    book: 'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14',
    sound: 'M3 9h4l5-4v14l-5-4H3z M15 8q5 4 0 8 M18 5q8 7 0 14',
    mute: 'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
    settings:
      'M9 3h6l1 3 3 1 2 3-2 2 2 3-2 3-3 1-1 2H9l-1-3-3-1-2-3 2-2-2-3 2-3 3-1z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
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
  export const ic = (name: string, size = 16) =>
    `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || paths.star}"/></svg>`;
  const glyphs: Record<string, string> = {
    N: '10001110011100110101100111001110001',
    E: '11111100001000011110100001000011111',
    O: '01110110111001110011100111101101110',
    B: '11110100111001111110100111001111110',
    A: '01110110111001111111100111001110011',
    S: '01111110001100001110000110001111110',
    T: '11111001100011000110001100011000110',
    I: '11111001100011000110001100011011111',
  };
  export function wordmark() {
    let path1 = '',
      path2 = '',
      x = 0;
    for (const ch of 'NEON BASTION') {
      if (ch === ' ') {
        x += 3;
        continue;
      }
      [...glyphs[ch]].forEach((v, i) => {
        if (v === '1') {
          const seg = 'M' + (x + (i % 5)) + ' ' + Math.floor(i / 5) + 'h1v1h-1z';
          if (x < 24) path1 += seg;
          else path2 += seg;
        }
      });
      x += 6;
    }
    return `<svg class="wordmark" viewBox="0 0 ${x - 1} 7" role="img" aria-label="NEON BASTION" shape-rendering="crispEdges"><path fill="#f6f2ff" d="${path1}"/><path fill="#92decb" d="${path2}"/></svg>`;
  }
  export const crest = `<svg class="crest" viewBox="0 0 38 42" aria-hidden="true" shape-rendering="crispEdges"><path fill="#387a74" d="m1 14 7 3 6 10 5 4 5-4 6-10 7-3-3 13-9 8-6 6-6-6-9-8z"/><path fill="#9de7d6" d="m1 13 7 3 6 11-8-6zm36 0-7 3-6 11 8-6zM19 0l10 12-10 15L9 12z"/><path fill="#e1fff0" d="m19 2 1 11-9-1z"/><path fill="#548e8c" d="m20 13 8-1-9 14z"/></svg>`;
  export const pad = (n: number) => String(n).padStart(2, '0');
  export const timeStr = (t: number) => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60));
  export const miniCoin = '<i class="mini-coin" aria-hidden="true"></i>';
  export const button = (action: string, content: string, cls = '', label = '') =>
    `<button type="button" class="${cls}" data-act="${action}" ${label ? 'aria-label="' + label + '" title="' + label + '"' : ''}>${content}</button>`;
  export function cardColor(c: Card) {
    if (c.icon === 'silver') return 'silver';
    if (c.tags.includes('재화') && c.icon === 'coins') return 'gold';
    return palette(c.id);
  }
  const colors: Record<string, string> = {
    copper: '#d68c64',
    gold: '#e9b75f',
    silver: '#adc5e4',
    blue: '#86b8ed',
    violet: '#be88eb',
    aqua: '#79cbbd',
    green: '#90c892',
    red: '#e49f8d',
  };
  export function tile(id: string, context: string, index: number, price?: number) {
    if (!id) return '<div class="empty-card">빈 슬롯</div>';
    const c = cards[id],
      t = cardColor(c),
      shop = context === 'shop',
      passive = !c.use.length;
    const fixed = shop && index < config.shop.fixed.length;
    const effect = c.usage || c.passive;
    const brief = [...effect].length <= 13 ? effect : passive ? '보유 효과' : '사용 효과';
    return `<button type="button" class="card ${shop ? 'store-card' : 'hand-card'}${passive ? ' passive' : ''}" data-act="${context}" data-index="${index}" data-card="${id}" style="--card:${colors[t]};--seq:${Math.min(index, 7)}" aria-haspopup="dialog" aria-label="${fixed ? '고정 상품 · ' : ''}${c.name} · ${shop ? price + '골드' : effect} · 상세 보기">
      <span class="card-head"><strong>${c.name}</strong>${fixed ? '<span class="fixed-mark" title="고정 상품">' + ic('lock', 11) + '</span>' : ''}</span>
      <span class="card-art"><img src="${art(c.icon, palette(id))}" alt="" draggable="false"></span>
      ${shop ? '<b class="price">' + miniCoin + price + '</b>' : '<span class="effect-line">' + brief + '</span>'}</button>`;
  }
  export function cardTags(card: Card) {
    const badges = card.tags.map(tag => `<span class="tag" data-tag="${tag}">${tag}</span>`).join('');
    return `<span class="card-tags" role="group" aria-label="카드 태그">${badges}</span>`;
  }
  export function detailed(id: string) {
    const c = cards[id],
      m = Object.keys(c.held)[0];
    return `<div class="detail-name"><img src="${art(c.icon, palette(id))}" alt=""><div><small>${c.category}</small><strong>${c.name}</strong></div><b>${miniCoin} ${c.cost}</b></div>${cardTags(c)}<p><em>사용</em>${c.usage || '사용 효과 없음'}</p><p><em>보유</em>${c.passive || '보유 효과 없음'}</p>${m ? '<p><em>중첩</em>' + (modDetails[m] || '장당 ' + c.passive) + '</p>' : ''}`;
  }
  export function tone(enabled: boolean, freq: number, kind: OscillatorType = 'sine') {
    if (!enabled) return;
    try {
      const ctx = audioCtx || (audioCtx = new AudioContext());
      void ctx.resume();
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = kind;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.68, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
    } catch {}
  }
  let audioCtx: AudioContext | undefined;
}
