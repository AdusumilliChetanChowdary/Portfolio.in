/* Layout only. All experience content is in index.html; no public editor or storage. */
(function () {
  'use strict';
  const stage = document.getElementById('cj-stage');
  if (!stage) return;
  // Only real experiences receive a numbered milestone.
  const cards = Array.from(stage.querySelectorAll(':scope > .cj-card:not(.future)'));
  stage.querySelectorAll(':scope > .cj-card.future').forEach(card => card.hidden = true);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs) => {
    const e = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) e.setAttribute(key, value);
    return e;
  };
  const road = svg('svg', {class:'road', 'aria-hidden':'true', preserveAspectRatio:'none'});
  stage.prepend(road);
  const nodes = cards.map((card, i) => {
    const node = document.createElement('span');
    node.className = 'node' + (card.classList.contains('future') ? ' future-node' : '');
    node.textContent = i + 1;
    node.setAttribute('aria-hidden', 'true');
    stage.append(node);
    return node;
  });
  const base = [
    {x:235,y:390,w:280,h:136,offset:-3.5},
    {x:351,y:250,w:300,h:150,offset:-10},
    {x:250,y:140,w:300,h:147,offset:-1.5}
  ];
  function position(i, future) {
    const p = base[i] || {
      x:i%2 ? 337 : 250,
      y:40-140*(i-3),
      w:i%2 ? 290 : 290,
      h:172,
      offset:0
    };
    return {...p, h:future ? 127 : p.h, r:15};
  }
  // Phones use a single straight road, with every company card on its right.
  // Desktop keeps the approved winding layout and fixed reference zoom.
  const mobileView = window.matchMedia('(max-width: 768px)');
  function layoutMobile(width) {
    // The circle is centred on the card-facing outer road boundary.
    const roadX = 19, roadHalfWidth = 23 / 2;
    const x = roadX + roadHalfWidth, radius = 15, cardLeft = x + radius - 1;
    const gap = 24, edge = 4;
    let cursor = 24;
    const points = [];
    // Source order is oldest first; display newest first from the top.
    for (let i = cards.length - 1; i >= 0; i--) {
      const card = cards[i];
      Object.assign(card.style, {
        left: `${cardLeft}px`, width: `${width - cardLeft - edge}px`,
        minHeight: '0px', top: `${cursor}px`
      });
      const cardRect = card.getBoundingClientRect();
      const header = card.querySelector('.company') || card.querySelector('h3');
      const headerRect = header && header.getBoundingClientRect();
      const anchor = headerRect
        ? headerRect.top + headerRect.height / 2 - cardRect.top
        : Math.min(cardRect.height / 2, 30);
      const y = cursor + anchor;
      const r = radius;
      Object.assign(nodes[i].style, {
        left: `${x}px`, top: `${y}px`, width: `${2*r}px`, height: `${2*r}px`
      });
      points.push(y);
      cursor += cardRect.height + gap;
    }
    const height = Math.ceil(cursor - gap + 16);
    stage.style.height = `${height}px`;
    road.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const d = `M${roadX} ${points[points.length - 1]} V4`;
    road.replaceChildren();
    for (const [stroke, sw, dash] of [['#9b9e9c',23,''],['#393d40',19,''],['#fff',1.4,'6 5']]) {
      const attrs = {d, fill:'none', stroke, 'stroke-width':sw, 'stroke-linecap':'butt'};
      if (dash) attrs['stroke-dasharray'] = dash;
      road.append(svg('path', attrs));
    }
  }
  let lastWidth = 0;
  function layout() {
    if (!stage.clientWidth || !cards.length) return;
    if (mobileView.matches) {
      stage.style.setProperty('--cj-width-factor', '1');
      lastWidth = stage.clientWidth;
      layoutMobile(lastWidth);
      return;
    }
    const points = cards.map((card,i) => {
      const p = position(i, card.classList.contains('future'));
      // Keep the circle on the card-facing outer boundary, not on the dashes.
      // The 29-unit outer road stroke extends 14.5 units from the centreline.
      // The first milestone is the road origin: its centre is the path endpoint.
      // Later milestones remain centred on the card-facing road edge.
      p.roadX = i === 0 ? p.x : p.x + (i % 2 ? -16.5: 16);
      // A one-unit overlap attaches the card to the circle's outer rim.
      const rim = p.r - 3;
      // Honour the requested card width. Expand the canvas rather than clamp it.
      p.w = Math.max(1, p.w);
      p.bx = i%2 ? p.x + rim : p.x - rim - p.w;
      return p;
    });
    // Expand equally on both sides so the original road remains centred.
    const extra = Math.max(0, ...points.map(p => Math.max(4 - p.bx, p.bx + p.w + 4 - 600)));
    const left = -extra;
    const canvasWidth = 600 + extra * 2;
    stage.style.setProperty('--cj-width-factor', String(canvasWidth / 600));
    const width = stage.clientWidth;
    lastWidth = width;
    const scale = width / canvasWidth;
    points.forEach((p,i) => {
      const card = cards[i];
      card.style.left = `${(p.bx-left)/canvasWidth*100}%`;
      card.style.width = `${p.w/canvasWidth*100}%`;
      card.style.minHeight = `${p.h*scale}px`;
      const cardRect = card.getBoundingClientRect();
      p.height = cardRect.height / scale;
      // Anchor the node to the company logo/name row, not the card centre.
      // Future cards without a company row use their heading instead.
      const header = card.querySelector('.company') || card.querySelector('h3');
      const headerRect = header ? header.getBoundingClientRect() : null;
      p.anchor = headerRect
        ? (headerRect.top + headerRect.height / 2 - cardRect.top) / scale
        : Math.min(p.height / 2, 36);
    });
    // Keep the approved curve spacing while letting descriptions grow downwards.
    // Cards on opposite sides can overlap vertically slightly, as in the original.
    // Cards on the same side must not overlap.
    points.forEach((p,i) => {
      p.actualY = p.y;
      if (i) {
        const previous = points[i-1];
        const minGap = Math.max(previous.y-p.y, p.height-p.anchor+previous.anchor-35);
        p.actualY = Math.min(p.y, previous.actualY-minGap);
      }
      if (i >= 2) {
        const sameSide = points[i-2];
        p.actualY = Math.min(p.actualY, sameSide.top-12-(p.height-p.anchor));
      }
      p.top = p.actualY - p.anchor;
    });
    const end = points[points.length-1];
    const top = Math.min(end.actualY-50, ...points.map(p=>p.top-8));
    const bottom = Math.max(480, ...points.map(p=>p.top+p.height+12));
    stage.style.height = `${(bottom-top)*scale}px`;
    road.setAttribute('viewBox', `${left} ${top} ${canvasWidth} ${bottom-top}`);
    // All road strokes share one path. Vertical tangents at each waypoint
    // make the circle centre coincide with the card-facing outer boundary.
    let d = `M${points[0].roadX} ${points[0].actualY}`;
    for (let i = 1; i < points.length; i++) {
      const a = points[i-1], b = points[i];
      const rise = a.actualY - b.actualY;
      const bend = Math.min(rise * .44, 95);
      d += ` C${a.roadX} ${a.actualY-bend} ${b.roadX} ${b.actualY+bend} ${b.roadX} ${b.actualY}`;
    }
    // Continue towards the next side, tangent to the last milestone. No empty
    // future circle or card is generated.
    const direction = points.length % 2 === 0 ? -1 : 1;
    const rise = end.actualY - top;
    const nextX = end.roadX + direction * 48;
    d += ` C${end.roadX} ${end.actualY-rise*.45} ${nextX} ${top+rise*.30} ${nextX} ${top-4}`;
    road.replaceChildren();
    for(const [stroke,sw,dash] of [['#9b9e9c',29,''],['#393d40',25,''],['#fff',1.8,'8 6']]) {
      const attrs={d,fill:'none',stroke,'stroke-width':sw,'stroke-linejoin':'round','stroke-linecap':'butt'};
      if(dash)attrs['stroke-dasharray']=dash;
      road.append(svg('path',attrs));
    }
    points.forEach((p,i)=>{
      cards[i].style.top = `${(p.top-top)*scale}px`;
      Object.assign(nodes[i].style,{left:`${(p.x-left)/canvasWidth*100}%`,top:`${(p.actualY-top)*scale}px`,width:`${2*p.r*scale}px`,height:`${2*p.r*scale}px`});
    });
  }
  layout();
  window.addEventListener('resize',layout);
  if (mobileView.addEventListener) mobileView.addEventListener('change', layout);
  if(document.fonts)document.fonts.ready.then(layout);
  // Recalculate when card content, fonts or logo dimensions change.
  // Position changes do not resize cards, so observing them avoids a loop.
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(entries => {
      if (stage.clientWidth !== lastWidth || entries.some(e => e.target !== stage)) layout();
    });
    observer.observe(stage);
    cards.forEach(card => observer.observe(card));
  }
})();
