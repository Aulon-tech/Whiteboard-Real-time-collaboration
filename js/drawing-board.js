/*
 * Shtesë: tabela për vizatim
 * Ngarkohet në: board.html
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

  let tool = 'pen'; // 'pen' ose 'eraser'
  let isDrawing = false;
  let lastPoint = null;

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
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale,
    };
  }

  // Ngjyra e vizatimit: goma vizaton me të bardhë.
  function getColor() {
    return tool === 'eraser' ? '#ffffff' : colorInput.value;
  }

  // Trashësia në pikselët e kanvasit; në ekran del aq sa tregon "Size".
  function getLineWidth() {
    return Number(sizeInput.value) * getScale();
  }

  function drawLine(from, to) {
    context.strokeStyle = getColor();
    context.lineWidth = getLineWidth();
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
  }

  // Një klikim i vetëm vizaton një pikë të rrumbullakët.
  function drawDot(point) {
    context.fillStyle = getColor();
    context.beginPath();
    context.arc(point.x, point.y, getLineWidth() / 2, 0, Math.PI * 2);
    context.fill();
  }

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
    isDrawing = true;
    lastPoint = getPoint(event);
    canvas.setPointerCapture(event.pointerId);
    drawDot(lastPoint);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!isDrawing) {
      return;
    }
    const point = getPoint(event);
    drawLine(lastPoint, point);
    lastPoint = point;
  });

  function stopDrawing() {
    isDrawing = false;
    lastPoint = null;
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
    if (confirm('Clear the whole board? This cannot be undone.')) {
      fillWhite();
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

  fillWhite();
}

initDrawingBoard();
