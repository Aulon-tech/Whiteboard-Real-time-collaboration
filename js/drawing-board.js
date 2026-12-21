/*
 * Shtesë: tabela për vizatim, me shabllone dhe (opsionale) në kohë reale
 * Ngarkohet në: board.html
 * Përdor: drawBoardTemplate() nga board-templates.js dhe createBoardSync() nga board-sync.js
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
  const templateSelect = document.querySelector('#template-select');
  const clearButton = document.querySelector('#clear-board-button');
  const downloadButton = document.querySelector('#download-board-button');
  const statusText = document.querySelector('#board-status');
  const copyLinkButton = document.querySelector('#copy-link-button');

  let tool = 'pen'; // 'pen' ose 'eraser'
  let templateId = '';
  let currentStroke = null; // vija që po vizatohet tani nga ky përdorues
  let localCounter = 0;
  let redrawPending = false;

  // Të gjitha vijat e tabelës: id -> { tool, color, size, width, points: [{x, y}] }.
  // Ruhen që tabela të rivizatohet kur ndryshon shablloni ose vjen një vijë nga dikush tjetër.
  const strokes = new Map();

  /* ---------- Vizatimi ---------- */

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
  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = getScale();
    return {
      x: Math.round((event.clientX - rect.left) * scale),
      y: Math.round((event.clientY - rect.top) * scale),
    };
  }

  // Vizaton pikat e një vije: një pikë e vetme del si rreth, më shumë pika si vijë.
  // Goma vizaton me të bardhë.
  function drawPoints(stroke, points) {
    const color = stroke.tool === 'eraser' ? '#ffffff' : stroke.color;
    context.beginPath();

    if (points.length === 1) {
      context.fillStyle = color;
      context.arc(points[0].x, points[0].y, stroke.width / 2, 0, Math.PI * 2);
      context.fill();
      return;
    }

    context.strokeStyle = color;
    context.lineWidth = stroke.width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    points.forEach((point, index) => {
      if (index === 0) {
        context.moveTo(point.x, point.y);
      } else {
        context.lineTo(point.x, point.y);
      }
    });
    context.stroke();
  }

  // Rivizaton gjithçka: sfondi i bardhë, shablloni dhe pastaj vijat sipas radhës.
  function redrawAll() {
    redrawPending = false;
    fillWhite();
    drawBoardTemplate(context, templateId);
    strokes.forEach((stroke) => {
      if (stroke.points && stroke.points.length > 0) {
        drawPoints(stroke, stroke.points);
      }
    });
  }

  // Disa ndryshime që vijnë njëra pas tjetrës bashkohen në një rivizatim të vetëm.
  // (setTimeout, jo requestAnimationFrame: punon edhe kur skeda është në sfond.)
  function scheduleRedraw() {
    if (!redrawPending) {
      redrawPending = true;
      setTimeout(redrawAll, 16);
    }
  }

  /* ---------- Sinkronizimi (opsional) ---------- */

  function showStatus(status, room) {
    const messages = {
      local: 'Local mode: the drawing stays in this browser tab. Connect Firebase to draw together in real time (see README).',
      connecting: 'Connecting to room ' + room + '…',
      live: 'Live room ' + room + ': everyone who opens the invite link sees the drawing in real time.',
      offline: 'Room ' + room + ': connection lost. Your changes are sent when the connection is back.',
      error: 'Could not connect to Firebase. The board works only in this tab.',
    };
    statusText.textContent = messages[status];
    statusText.dataset.status = status;
    copyLinkButton.hidden = status === 'local' || status === 'error';
  }

  const sync = typeof createBoardSync === 'function'
    ? createBoardSync({
      onStatus: showStatus,

      onStroke(id, stroke) {
        // Vijën që po e vizatojmë vetë e kemi tashmë, dhe më të plotë se në server.
        if (currentStroke && currentStroke.id === id) {
          return;
        }
        stroke.width = stroke.width || stroke.size; // vijat pa "width" vizatohen me "size"
        strokes.set(id, stroke);
        scheduleRedraw();
      },

      onStrokeRemoved(id) {
        strokes.delete(id);
        scheduleRedraw();
      },

      onTemplate(newTemplateId) {
        templateId = newTemplateId;
        templateSelect.value = newTemplateId;
        scheduleRedraw();
      },
    })
    : null;

  if (!sync) {
    showStatus('local');
  }

  /* ---------- Shablloni ---------- */

  function setTemplate(newTemplateId) {
    templateId = newTemplateId;
    templateSelect.value = newTemplateId;
    redrawAll();
    if (sync) {
      sync.setTemplate(newTemplateId); // e sheh edhe kushdo tjetër në dhomë
    }
  }

  /* ---------- Ngjarjet e vizatimit ---------- */

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return; // vetëm butoni i majtë i mausit, stilolapsi ose gishti
    }
    const point = getPoint(event);
    localCounter = localCounter + 1;

    currentStroke = {
      id: sync ? sync.newStrokeId() : 'local-' + localCounter,
      tool,
      color: colorInput.value,
      size: Number(sizeInput.value),
      // Trashësia në pikselët e kanvasit; në ekran del aq sa tregon "Size".
      width: Math.round(Number(sizeInput.value) * getScale() * 10) / 10,
      points: [point],
    };
    strokes.set(currentStroke.id, currentStroke);

    // Vija vazhdon edhe kur mausi del përkohësisht jashtë kanvasit.
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // Disa shfletues nuk e lejojnë; vizatimi punon edhe pa të.
    }
    drawPoints(currentStroke, [point]);
    if (sync) {
      sync.startStroke(currentStroke);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!currentStroke) {
      return;
    }
    const points = currentStroke.points;
    const point = getPoint(event);
    const last = points[points.length - 1];

    if (point.x === last.x && point.y === last.y) {
      return;
    }
    points.push(point);
    drawPoints(currentStroke, [last, point]); // vizatohet menjëherë, pa pritur serverin
    if (sync) {
      sync.updateStroke(currentStroke);
    }
  });

  function stopDrawing() {
    if (!currentStroke) {
      return;
    }
    if (sync) {
      sync.finishStroke(currentStroke);
    }
    currentStroke = null;
  }

  canvas.addEventListener('pointerup', stopDrawing);
  canvas.addEventListener('pointercancel', stopDrawing);

  /* ---------- Kontrollet ---------- */

  function selectTool(newTool) {
    tool = newTool;
    toolButtons.forEach((button) => {
      button.setAttribute('aria-pressed', button.dataset.tool === newTool ? 'true' : 'false');
    });
  }

  toolButtons.forEach((button) => {
    button.addEventListener('click', () => selectTool(button.dataset.tool));
  });

  // Kur zgjidhet një ngjyrë, kalojmë te stilolapsi.
  colorInput.addEventListener('input', () => selectTool('pen'));

  sizeInput.addEventListener('input', () => {
    sizeOutput.textContent = sizeInput.value + ' px';
  });

  templateSelect.addEventListener('change', () => setTemplate(templateSelect.value));

  clearButton.addEventListener('click', () => {
    const question = sync
      ? 'Clear the whole board for everyone in this room? This cannot be undone.'
      : 'Clear the whole board? This cannot be undone.';

    if (confirm(question)) {
      strokes.clear();
      templateId = '';
      templateSelect.value = '';
      redrawAll();
      if (sync) {
        sync.clearBoard();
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

  // Kopjon lidhjen e dhomës, që ta hapë edhe dikush tjetër.
  copyLinkButton.addEventListener('click', () => {
    const url = window.location.href;
    const done = () => {
      copyLinkButton.textContent = 'Link copied!';
      setTimeout(() => {
        copyLinkButton.textContent = 'Copy invite link';
      }, 2000);
    };

    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(done, () => window.prompt('Copy this link:', url));
    } else {
      window.prompt('Copy this link:', url);
    }
  });

  /* ---------- Fillimi ---------- */

  redrawAll();

  // board.html?template=kanban: hapet me shabllonin e zgjedhur te faqja Templates.
  const params = new URLSearchParams(window.location.search);
  const startTemplate = params.get('template');

  if (startTemplate && Object.hasOwn(BOARD_TEMPLATES, startTemplate)) {
    setTemplate(startTemplate);
    params.delete('template');
    const query = params.toString();
    history.replaceState(null, '', window.location.pathname + (query ? '?' + query : ''));
  }
}

initDrawingBoard();
