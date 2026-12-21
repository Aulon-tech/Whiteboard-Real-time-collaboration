/*
 * Shtesë: tabela për vizatim në kohë reale
 * Ngarkohet në: board.html, pas realtime-board.js
 *
 * Tabela mban një listë vizash. Çdo vizë ka veglën, ngjyrën, trashësinë dhe pikat.
 * Vizat e tjera vijnë nga Firebase përmes createBoardSync() (realtime-board.js).
 */

function initDrawingBoard() {
  const canvas = document.querySelector('#board-canvas');

  if (!canvas) {
    return;
  }

  const context = canvas.getContext('2d');
  const toolButtons = document.querySelectorAll('.tool-button');
  const colorInput = document.querySelector('#brush-color');
  const sizeInput = document.querySelector('#brush-size');
  const sizeOutput = document.querySelector('#brush-size-value');
  const clearButton = document.querySelector('#clear-board-button');
  const downloadButton = document.querySelector('#download-board-button');

  const strokes = new Map(); // id → { tool, color, size, points: [{x, y}] }
  let tool = 'pen'; // 'pen' ose 'eraser'
  let activeId = null; // viza që po vizatohet tani nga ky përdorues
  let renderQueued = false;

  function fillWhite() {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Kanvasi ka 1200 x 675 piksela, por CSS-i e shfaq më të vogël ose më të madh.
  // Kjo vlerë tregon sa piksela të kanvasit ka një piksel i ekranit.
  function getScale() {
    return canvas.width / canvas.getBoundingClientRect().width;
  }

  // Pozicioni i mausit, i stilolapsit ose i gishtit në pikselët e kanvasit.
  // Kështu e njëjta vizë del në të njëjtin vend në çdo ekran.
  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = getScale();
    return {
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale,
    };
  }

  // Goma vizaton me të bardhë.
  function getStrokeColor(stroke) {
    return stroke.tool === 'eraser' ? '#ffffff' : stroke.color;
  }

  function drawDot(stroke, point) {
    context.fillStyle = getStrokeColor(stroke);
    context.beginPath();
    context.arc(point.x, point.y, stroke.size / 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawSegment(stroke, from, to) {
    context.strokeStyle = getStrokeColor(stroke);
    context.lineWidth = stroke.size;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
  }

  function drawStroke(stroke) {
    const points = stroke.points;
    if (points.length === 0) {
      return;
    }
    if (points.length === 1) {
      drawDot(stroke, points[0]);
      return;
    }
    context.strokeStyle = getStrokeColor(stroke);
    context.lineWidth = stroke.size;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    context.stroke();
  }

  // Vizaton gjithë tabelën nga e para. Id-të e Firebase-it renditen sipas kohës,
  // prandaj të gjithë i shohin vizat (edhe gomën) në të njëjtin rend.
  function render() {
    renderQueued = false;
    fillWhite();
    [...strokes.keys()].sort().forEach((id) => drawStroke(strokes.get(id)));
  }

  // Shumë ndryshime brenda një kuadri vizatohen vetëm një herë. Në një dritare të fshehur
  // requestAnimationFrame nuk thirret, prandaj kohëmatësi vizaton pas 100 ms; vizaton
  // ai që thirret i pari.
  function scheduleRender() {
    if (renderQueued) {
      return;
    }
    renderQueued = true;
    const renderOnce = () => {
      if (renderQueued) {
        render();
      }
    };
    requestAnimationFrame(renderOnce);
    setTimeout(renderOnce, 100);
  }

  // Lidhja me Firebase; pa realtime-board.js tabela punon vetëm këtu.
  const sync = typeof createBoardSync === 'function'
    ? createBoardSync({
        onStrokeChanged(id, stroke) {
          strokes.set(id, stroke);
          scheduleRender();
        },
        onStrokeRemoved(id) {
          strokes.delete(id);
          if (id === activeId) {
            activeId = null; // dikush e pastroi tabelën gjatë vizatimit
          }
          scheduleRender();
        },
      })
    : null;

  function selectTool(newTool) {
    tool = newTool;
    toolButtons.forEach((button) => {
      button.setAttribute('aria-pressed', button.dataset.tool === newTool ? 'true' : 'false');
    });
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return; // vetëm butoni i majtë i mausit, stilolapsi ose gishti
    }
    canvas.setPointerCapture(event.pointerId);
    const stroke = {
      tool,
      color: colorInput.value,
      size: Number(sizeInput.value) * getScale(), // në ekran del aq sa tregon "Size"
      points: [getPoint(event)],
    };
    activeId = sync ? sync.createStroke(stroke) : 'local-' + Date.now();
    strokes.set(activeId, stroke);
    drawDot(stroke, stroke.points[0]);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (activeId === null) {
      return;
    }
    const stroke = strokes.get(activeId);
    const point = getPoint(event);
    drawSegment(stroke, stroke.points[stroke.points.length - 1], point);
    stroke.points.push(point);
    if (sync) {
      sync.updateStroke(activeId);
    }
  });

  function stopDrawing() {
    if (activeId !== null && sync) {
      sync.finishStroke(activeId);
    }
    activeId = null;
  }

  canvas.addEventListener('pointerup', stopDrawing);
  canvas.addEventListener('pointercancel', stopDrawing);

  toolButtons.forEach((button) => {
    button.addEventListener('click', () => selectTool(button.dataset.tool));
  });

  // Kur zgjidhet një ngjyrë, kalojmë te stilolapsi.
  colorInput.addEventListener('input', () => selectTool('pen'));

  sizeInput.addEventListener('input', () => {
    sizeOutput.textContent = sizeInput.value + ' px';
  });

  clearButton.addEventListener('click', () => {
    if (confirm('Clear the whole board for everyone? This cannot be undone.')) {
      strokes.clear();
      activeId = null;
      render();
      if (sync) {
        sync.clear();
      }
    }
  });

  // Shkarkon vizatimin si PNG përmes një lidhjeje të përkohshme.
  downloadButton.addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = 'whiteboard.png';
    document.body.append(link);
    link.click();
    link.remove();
  });

  render();
}

initDrawingBoard();
