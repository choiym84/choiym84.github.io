'use strict';

(() => {
  const field = document.querySelector('#field');
  const context = field.getContext('2d');
  if (!context) return;
  const terrain = document.createElement('canvas');
  const panel = document.querySelector('.start');
  const match = document.querySelector('.match');
  const goal = document.querySelector('.goal');
  const score = document.querySelector('#score');
  const restart = document.querySelector('#restart');
  const directions = document.querySelector('#directions');
  const texture = new Image();
  let game, unit;

  // Draw at the sprite's own resolution, then scale whole pixels to the field.
  const palette = {
    k:'#073931', h:'#0a4133', f:'#ffdaa3', t:'#eeb482', w:'#fffbe3',
    r:'#ff1937', d:'#c42230', g:'#c4d9c1'
  };
  const hair = [
    '...........kk...',
    '..........kk....',
    '....kkkkkkkkk...',
    '...kkhhhhhhhkk..',
    '..kkhhhhhhhhhkk.',
    '.kkhhhhhhhhhhhk.',
    'kkhhhhhhhhhhhhkk'
  ];
  const heads = {
    front: hair.concat([
      '.khhhhhfhfhhhhk.',
      'kkhhffffhfffhhkk',
      '.khffkffffkffhk.',
      '.ktffkffffkfftk.',
      '.ktffkffffkfftk.',
      '..kkffffffffkk..',
      '...kkttttttkk...',
      '....kkkkkkkk....'
    ]),
    back: hair.concat([
      '.khhhhhhhhhhhhk.',
      'kkhhhhhhhhhhhhkk',
      '.khhhhhhhhhhhhk.',
      '.kthhhhhhhhhhtk.',
      '.kthhhhhhhhhhtk.',
      '..kkhhhhhhhhkk..',
      '...kkkkkkkkkk...',
      '....kkkkkkkk....'
    ]),
    right: hair.concat([
      '.khhhhhhhhffhhk.',
      'kkhhhhhhhfffffkk',
      '.khhhhhffffkffk.',
      '.khhhhftfffkffk.',
      '.khhhhftfffkffk.',
      '..kkhhkffffffk..',
      '...kkkttttttk...',
      '....kkkkkkkk....'
    ])
  };
  const shirts = {
    front:['....krrrrrrk....','...krdrrrrdrk...','..kkwkrddrkwkk..','..kffkrrrrkffk..','..kftkrrrrktfk..','...kkkkwwkkkk...','....kwwwwwwk....','....kwwggwwk....','....kkkkkkkk....'],
    back:['....krrrrrrk....','...krdrwwwdrk...','..kkwkrwwrkwkk..','..kffkrrwrkffk..','..kftkrwrrktfk..','...kkkkwwkkkk...','....kwwwwwwk....','....kwwggwwk....','....kkkkkkkk....'],
    right:['....kkrrrrkk....','....krkkrrrk....','....kkrrkrrk....','....kkwwkrrk....','....kkftkrrk....','....kkkkwwwk....','....kwwwwwwk....','....kwwggwwk....','....kkkkkkkk....']
  };
  const cache = new Map();
  function pixels(id, width, height, render) {
    if (cache.has(id)) return cache.get(id);
    const tile = document.createElement('canvas');
    tile.width = width;
    tile.height = height;
    const pen = tile.getContext('2d');
    function stamp(rows, x, y) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] === '.') continue;
          pen.fillStyle = palette[row[i]];
          pen.fillRect(x + i, y + j, 1, 1);
        }
      });
    }
    render(stamp);
    cache.set(id, tile);
    return tile;
  }

  function playerFrame(face, step, kick) {
    const side = face === 'right' || face === 'left';
    const look = side ? 'right' : face;
    return pixels(look + step + kick, 22, 30, stamp => {
      const row = step && !kick ? 0 : 1;
      stamp(heads[look], 3, row);
      stamp(shirts[look], 3, row + 15);
      const shoe = ['.kkkk','.krdk','krrrk','kkkkk'];
      stamp(shoe, 6 - (side ? step * 2 : 0), step < 0 ? 22 : 24);
      if (kick) stamp(['kkkkkk','krrdrk','kkkkkk'], 12, 22);
      else stamp(side ? shoe : shoe.map(s => [...s].reverse().join('')),
        11 + (side ? step * 2 : 0), step > 0 ? 22 : 24);
    });
  }

  const balls = [
    ['...kkkkk...', '..kwkkkwk..', '.kwwwkwwwk.', 'kkwwwwwwwkk', 'kkwwkkkwwkk',
     'kkwkkkkkwkk', 'kgwwkkkwwgk', 'kgwwwwwgggk', '.kkkgggkkk.', '..kkkgkkk..', '...kkkkk...'],
    ['...kkkkk...', '..kkwwwkk..', '.kkwwwwwkk.', 'kkwwkkkwwgk', 'kwwkkkkkwgk',
     'kgwwkkkwggk', 'kkwwwwwwkkk', 'kkkgwwwggkk', '.kgwwkgggk.', '..kgkkkgk..', '...kkkkk...'],
    ['...kkkkk...', '..kwkkkwk..', '.kwwkkkwwk.', 'kgwwwwwwwgk', 'kkgwwwwwkkk',
     'kkkwwkwwkkk', 'kgwwkkkwwgk', 'kgwwkkkgggk', '.kkgwwwgkk.', '..kkgggkk..', '...kkkkk...']
  ].map((rows, i) => pixels('ball' + i, 11, 11, stamp => stamp(rows,0,0)));

  function drawTerrain() {
    terrain.width = field.width;
    terrain.height = field.height;
    const bg = terrain.getContext('2d');
    bg.imageSmoothingEnabled = false;
    const w = field.width, h = field.height;
    const full = Math.round(243 * unit), left = Math.round((w - full)/2);
    const top = Math.round(59 * unit);
    // Use the original tree line, goal and grass as tiles. Wide screens still get one goal.
    bg.drawImage(texture,0,0,1586,386,left,0,full,top);
    const edge = Math.round(76 * unit);
    for (let x = left; x > 0; x -= edge) {
      bg.drawImage(texture,0,0,496,386,x-edge,0,edge,top);
      bg.drawImage(texture,0,0,496,386,w-x-1,0,edge+1,top);
    }
    bg.drawImage(texture,0,700,1586,277,0,top,w,h-top);
    bg.translate(w/2, 0);
    bg.scale(unit,unit);
    bg.fillStyle = '#fff9da';
    bg.fillRect(-w / unit / 2,80.5,w / unit,1.25);
    const circle = pixels('midfield',49,43,stamp => {
      for (let y = -21; y <= 21; y++) {
        for (let x = -24; x <= 24; x++) {
          if (Math.abs(Math.hypot(x, y * 1.14) - 23.5) < .73) stamp(['w'],x + 24,y + 21);
        }
      }
    });
    bg.drawImage(circle, -24.5, 59.5);
    bg.fillStyle = '#31b950';
    for (const [x,y] of [[-80,69],[72,63],[104,71],[-43,92],[48,88]]) {
      bg.fillRect(x,y,1,2);
      bg.fillRect(x-2,y+1,1,1);
      bg.fillRect(x+2,y+1,1,1);
    }
  }

  function paint() {
    const p = game.player, b = game.ball;
    const frame = p.moving ? [0,1,0,-1][Math.floor(p.stride / 3.4) % 4] : 0;
    const sprite = playerFrame(p.face,frame,p.kick > 0);
    const ball = balls[Math.floor(b.spin * 1.4) % balls.length];
    context.imageSmoothingEnabled = false;
    context.drawImage(terrain,0,0);
    context.save();
    context.translate(field.width/2,0);
    context.scale(unit,unit);
    context.fillStyle = '#08543540';
    context.fillRect(p.x-6,p.y+1,12,2);
    context.fillRect(b.x-3,b.y+3,6,1.5);
    context.save();
    context.translate(p.x,p.y);
    if (p.face === 'left') context.scale(-1,1);
    context.drawImage(sprite,-11,-25);
    context.restore();
    context.drawImage(ball,b.x-4.25,b.y-4.25,8.5,8.5);
    context.restore();
    const showingGoal = game.celebration > 0;
    if (goal.hidden === showingGoal) goal.hidden = !showingGoal;
    if (score.value !== game.score + '골') score.value = game.score + '골';
  }

  const held = new Set();
  const arrows = ['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'];
  let touch = null, lastTime = 0, request = 0;
  const paused = () => document.hidden || !!document.querySelector('dialog[open]');
  function input() {
    if (touch?.dragging) return [touch.dx,touch.dy];
    return [Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')),
            Number(held.has('ArrowDown')) - Number(held.has('ArrowUp'))];
  }
  function schedule() {
    if (request || !game || paused()) return;
    lastTime = performance.now();
    request = requestAnimationFrame(tick);
  }
  function tick(now) {
    request = 0;
    if (paused()) return;
    const [x,y] = input();
    // Limit the step so a fast shot cannot jump through a post on slow screens.
    let elapsed = Math.max(0,Math.min((now-lastTime)/1000,.08));
    lastTime = now;
    while (elapsed > 0) {
      const dt = Math.min(elapsed,1/120);
      game.step(dt,x,y);
      elapsed -= dt;
    }
    paint();
    const b = game.ball;
    if (x || y || game.celebration || game.player.kick || b.vx || b.vy || b.cooldown) {
      request = requestAnimationFrame(tick);
    }
  }
  function release() {
    held.clear();
    touch = null;
    cancelAnimationFrame(request);
    request = 0;
    if (game) game.player.moving = false;
  }
  function replay() {
    release();
    game.reset();
    paint();
    restart.blur();
  }
  restart.addEventListener('click',replay);
  addEventListener('keydown', e => {
    if (!game || paused() || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.code === 'KeyR') {
      if (!e.repeat) replay();
      return;
    }
    if (arrows.includes(e.key)) {
      e.preventDefault();
      if (e.repeat) return;
      if (document.activeElement === restart) restart.blur();
      held.add(e.key);
      // Even a very short key tap moves a pixel or two.
      for (let n = 0; n < 3; n++) game.step(1/120,...input());
    } else if (e.code === 'Space' || e.key === ' ') {
      if (e.target === restart && !held.size) return;
      e.preventDefault();
      if (e.repeat) return;
      const [x,y] = input();
      game.shoot(.6 * x, y || -1);
    } else return;
    match.hidden = false;
    schedule();
  });
  addEventListener('keyup', e => held.delete(e.key));

  field.addEventListener('pointerdown', e => {
    if (!game || paused() || e.button !== 0 || touch) return;
    field.setPointerCapture(e.pointerId);
    touch = {id:e.pointerId, x:e.clientX, y:e.clientY, dragging:false};
  });
  field.addEventListener('pointermove', e => {
    if (!touch || touch.id !== e.pointerId) return;
    touch.dx = e.clientX - touch.x;
    touch.dy = e.clientY - touch.y;
    if (Math.hypot(touch.dx,touch.dy) > 7) {
      touch.dragging = true;
      match.hidden = false;
      schedule();
    } else {
      touch.dx = touch.dy = 0;
    }
  });
  field.addEventListener('pointerup', e => {
    if (!touch || touch.id !== e.pointerId) return;
    if (!touch.dragging && !paused()) {
      const bounds = field.getBoundingClientRect();
      const dx = (e.clientX - bounds.left - bounds.width/2) / unit - game.ball.x;
      const dy = (e.clientY - bounds.top) / unit - game.ball.y;
      if (Math.hypot(dx,dy) < 9) game.shoot();
      else game.shoot(dx,dy);
      match.hidden = false;
    }
    touch = null;
    schedule();
  });
  field.addEventListener('lostpointercapture', e => {
    if (touch?.id === e.pointerId) touch = null;
  });

  function syncPause() {
    if (paused()) release();
    else schedule();
  }
  addEventListener('blur',release);
  addEventListener('focus',syncPause);
  document.addEventListener('visibilitychange',syncPause);
  const observer = new MutationObserver(syncPause);
  document.querySelectorAll('dialog').forEach(d => observer.observe(d,{attributeFilter:['open']}));

  function sizeField() {
    const {width:w, height:h, top} = field.getBoundingClientRect();
    if (!w || !h) return;
    const boundary = panel.getBoundingClientRect().top - top;
    unit = Math.min((w/h <= .8 ? .86 : 1) * h/152, (boundary-6)/104, w/74);
    if (unit <= 0) return;
    const bottom = boundary / unit - 1;
    if (!game) game = new Football(w/unit,bottom);
    else game.resize(w/unit,bottom);
    field.width = Math.round(w);
    field.height = Math.round(h);
    drawTerrain();
    paint();
  }
  texture.onload = () => {
    directions.hidden = false;
    const resizer = new ResizeObserver(sizeField);
    resizer.observe(panel);
    resizer.observe(field);
    sizeField();
    if (game) field.parentElement.classList.add('ready');
  };
  texture.src = 'assets/kickoff.webp';
})();
