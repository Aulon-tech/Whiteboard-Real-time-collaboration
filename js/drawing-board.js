/*
 * Tabela për vizatim, shabllonet, shënimet dhe sinkronizimi opsional
 * Ngarkohet në: board.html
 */

function initDrawingBoard() {
  const canvas = document.querySelector('#board-canvas');
  if (!canvas) {
    return;
  }

  const context = canvas.getContext('2d');
  const notesLayer = document.querySelector('#board-notes-layer');
  const toolButtons = document.querySelectorAll('.tool-button');
  const colorInput = document.querySelector('#brush-color');
  const sizeInput = document.querySelector('#brush-size');
  const sizeOutput = document.querySelector('#brush-size-value');
  const templateSelect = document.querySelector('#template-select');
  const clearButton = document.querySelector('#clear-board-button');
  const downloadButton = document.querySelector('#download-board-button');
  const statusText = document.querySelector('#board-status');
  const copyLinkButton = document.querySelector('#copy-link-button');
  const noteInput = document.querySelector('#note-input');
  const addNoteButton = document.querySelector('#add-note-button');
  const undoButton = document.querySelector('#undo-button');
  const redoButton = document.querySelector('#redo-button');

  let tool = 'pen';
  let templateId = '';
  let currentStroke = null;
  let localCounter = Date.now();
  let redrawPending = false;
  let saveTimer = null;
  const strokes = new Map();
  const notes = new Map();
  const undoStack = [];
  const redoHistory = [];
  const historyLimit = 50;
  const storageKey = 'collaborative-whiteboard-board-v1';

  function copyStroke(stroke) {
    return {
      ...stroke,
      points: (stroke.points || []).map((point) => ({ x: point.x, y: point.y })),
    };
  }

  function copyNote(note) {
    return { ...note };
  }

  function getScale() {
    return canvas.width / canvas.getBoundingClientRect().width;
  }

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    // Pika mbahet brenda kanvasit, edhe kur mausi del jashtë tij gjatë vizatimit.
    return {
      x: Math.max(0, Math.min(canvas.width, Math.round((event.clientX - rect.left) * scaleX))),
      y: Math.max(0, Math.min(canvas.height, Math.round((event.clientY - rect.top) * scaleY))),
    };
  }

  function fillWhite() {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawPoints(stroke, points) {
    if (!points.length) {
      return;
    }
    if (stroke.tool === 'text') {
      drawText(stroke);
      return;
    }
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

  // Teksti ruhet si "vijë" me tool: 'text': points[0] është pozicioni, width madhësia e shkronjave.
  function drawText(stroke) {
    const point = stroke.points[0];
    context.fillStyle = stroke.color;
    context.font = '600 ' + stroke.width + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    context.textBaseline = 'top';
    context.textAlign = 'left';
    context.fillText(stroke.text || '', point.x, point.y);
  }

  function redrawAll() {
    redrawPending = false;
    fillWhite();
    drawBoardTemplate(context, templateId);
    strokes.forEach((stroke) => drawPoints(stroke, stroke.points || []));
  }

  function scheduleRedraw() {
    if (!redrawPending) {
      redrawPending = true;
      setTimeout(redrawAll, 16);
    }
  }

  function saveLocalBoard() {
    if (sync) {
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        templateId,
        strokes: Array.from(strokes.values()).map(copyStroke),
        notes: Array.from(notes.values()).map(copyNote),
      }));
    } catch (error) {
      // Ruajtja në skedë vazhdon edhe nëse shfletuesi e bllokon localStorage.
    }
  }

  function scheduleLocalSave() {
    if (sync) {
      return;
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveLocalBoard, 300);
  }

  function loadLocalBoard() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (!saved || typeof saved !== 'object') {
        return;
      }
      if (typeof saved.templateId === 'string' && (saved.templateId === '' || Object.hasOwn(BOARD_TEMPLATES, saved.templateId))) {
        templateId = saved.templateId;
        templateSelect.value = templateId;
      }
      if (Array.isArray(saved.strokes)) {
        saved.strokes.slice(-500).forEach((stroke, index) => {
          if (!stroke || !Array.isArray(stroke.points) || !['pen', 'eraser', 'text'].includes(stroke.tool)) {
            return;
          }
          const points = stroke.points.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
          if (!points.length) {
            return;
          }
          const id = typeof stroke.id === 'string' ? stroke.id : 'saved-' + index;
          strokes.set(id, {
            id,
            tool: stroke.tool,
            color: typeof stroke.color === 'string' ? stroke.color : '#1f2937',
            size: Number(stroke.size) || 6,
            width: Number(stroke.width) || Number(stroke.size) || 6,
            points,
            text: typeof stroke.text === 'string' ? stroke.text.slice(0, 200) : undefined,
          });
        });
      }
      if (Array.isArray(saved.notes)) {
        saved.notes.slice(-100).forEach((note, index) => {
          if (!note || typeof note.text !== 'string' || !note.text.trim()) {
            return;
          }
          const id = typeof note.id === 'string' ? note.id : 'saved-note-' + index;
          notes.set(id, {
            id,
            text: note.text.slice(0, 180),
            x: Math.max(0, Math.min(1200, Number(note.x) || 0)),
            y: Math.max(0, Math.min(675, Number(note.y) || 0)),
          });
        });
      }
    } catch (error) {
      // Skedarët e vjetër ose të dëmtuar injorohen.
    }
  }

  function showStatus(status, room) {
    const messages = {
      local: 'Local mode: this board is saved in this browser. Connect Firebase to draw together in real time.',
      connecting: 'Connecting to room ' + room + '…',
      live: 'Live room ' + room + ': everyone who opens the invite link sees the drawing in real time.',
      offline: 'Room ' + room + ': connection lost. Your changes are sent when the connection is back.',
      error: 'Could not connect to Firebase. The board works in this tab.',
    };
    statusText.textContent = messages[status];
    statusText.dataset.status = status;
    copyLinkButton.hidden = status === 'local' || status === 'error';
  }

  function renderNotes() {
    notesLayer.replaceChildren();
    notes.forEach((note) => {
      const article = document.createElement('article');
      article.className = 'sticky-note';
      article.dataset.noteId = note.id;
      article.setAttribute('role', 'listitem');
      article.setAttribute('aria-label', 'Sticky note: ' + note.text);

      const header = document.createElement('div');
      header.className = 'sticky-note-header';
      const moveButton = document.createElement('button');
      moveButton.type = 'button';
      moveButton.className = 'sticky-note-move';
      moveButton.textContent = 'Move';
      moveButton.setAttribute('aria-label', 'Move sticky note: ' + note.text);
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'sticky-note-remove';
      removeButton.textContent = '×';
      removeButton.setAttribute('aria-label', 'Delete sticky note: ' + note.text);
      header.append(moveButton, removeButton);

      const body = document.createElement('p');
      body.className = 'sticky-note-text';
      body.textContent = note.text;
      article.append(header, body);
      notesLayer.append(article);
      positionNote(note, article);

      removeButton.addEventListener('click', () => {
        const before = copyNote(note);
        notes.delete(note.id);
        renderNotes();
        if (sync) {
          sync.removeNote(note.id);
        }
        recordAction({ type: 'note', id: note.id, before, after: null });
        scheduleLocalSave();
      });

      moveButton.addEventListener('pointerdown', (event) => startNoteDrag(event, note, article, moveButton));
      moveButton.addEventListener('keydown', (event) => {
        const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!direction) {
          return;
        }
        event.preventDefault();
        const before = copyNote(note);
        const layerRect = notesLayer.getBoundingClientRect();
        const step = event.shiftKey ? 40 : 10;
        note.x += direction[0] * step * canvas.width / layerRect.width;
        note.y += direction[1] * step * canvas.height / layerRect.height;
        positionNote(note, article);
        if (note.x !== before.x || note.y !== before.y) {
          recordAction({ type: 'note', id: note.id, before, after: copyNote(note) });
          if (sync) {
            sync.setNote(note);
          }
          scheduleLocalSave();
        }
      });
    });
  }

  function positionNote(note, element) {
    const layerRect = notesLayer.getBoundingClientRect();
    if (!layerRect.width || !layerRect.height) {
      return;
    }
    const scaleX = canvas.width / layerRect.width;
    const scaleY = canvas.height / layerRect.height;
    const maxX = Math.max(0, canvas.width - element.offsetWidth * scaleX);
    const maxY = Math.max(0, canvas.height - element.offsetHeight * scaleY);
    note.x = Math.max(0, Math.min(maxX, Number(note.x) || 0));
    note.y = Math.max(0, Math.min(maxY, Number(note.y) || 0));
    element.style.left = (note.x / canvas.width * layerRect.width) + 'px';
    element.style.top = (note.y / canvas.height * layerRect.height) + 'px';
  }

  function startNoteDrag(event, note, element, handle) {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    const before = copyNote(note);
    const start = getPoint(event);
    try {
      handle.setPointerCapture(event.pointerId);
    } catch (error) {
      // Dragging still works in browsers without pointer capture.
    }

    function move(moveEvent) {
      const point = getPoint(moveEvent);
      note.x = before.x + point.x - start.x;
      note.y = before.y + point.y - start.y;
      positionNote(note, element);
    }

    function finish() {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', finish);
      handle.removeEventListener('pointercancel', finish);
      if (note.x !== before.x || note.y !== before.y) {
        const after = copyNote(note);
        recordAction({ type: 'note', id: note.id, before, after });
        if (sync) {
          sync.setNote(note);
        }
        scheduleLocalSave();
      }
    }

    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
  }

  function setTemplate(newTemplateId, options) {
    const settings = options || {};
    if (newTemplateId && !Object.hasOwn(BOARD_TEMPLATES, newTemplateId)) {
      return;
    }
    const before = templateId;
    if (before === newTemplateId) {
      return;
    }
    templateId = newTemplateId;
    templateSelect.value = newTemplateId;
    redrawAll();
    if (settings.share !== false && sync) {
      sync.setTemplate(newTemplateId);
    }
    if (settings.record !== false) {
      recordAction({ type: 'template', before, after: newTemplateId });
    }
    scheduleLocalSave();
  }

  function updateHistoryButtons() {
    undoButton.disabled = undoStack.length === 0;
    redoButton.disabled = redoHistory.length === 0;
  }

  function recordAction(action) {
    undoStack.push(action);
    if (undoStack.length > historyLimit) {
      undoStack.shift();
    }
    redoHistory.length = 0;
    updateHistoryButtons();
  }

  function takeSnapshot() {
    return {
      templateId,
      strokes: Array.from(strokes.values()).map(copyStroke),
      notes: Array.from(notes.values()).map(copyNote),
    };
  }

  function restoreSnapshot(snapshot) {
    strokes.clear();
    snapshot.strokes.forEach((stroke) => strokes.set(stroke.id, copyStroke(stroke)));
    notes.clear();
    snapshot.notes.forEach((note) => notes.set(note.id, copyNote(note)));
    templateId = snapshot.templateId;
    templateSelect.value = templateId;
    redrawAll();
    renderNotes();
    if (sync) {
      sync.replaceBoard(takeSnapshot());
    }
    scheduleLocalSave();
  }

  function applyAction(action, forward) {
    if (action.type === 'board') {
      restoreSnapshot(forward ? action.after : action.before);
      return;
    }
    if (action.type === 'template') {
      setTemplate(forward ? action.after : action.before, { record: false });
      return;
    }
    const value = forward ? action.after : action.before;
    if (action.type === 'stroke') {
      if (value) {
        const stroke = copyStroke(value);
        strokes.set(action.id, stroke);
        if (sync) {
          sync.setStroke(stroke);
        }
      } else {
        strokes.delete(action.id);
        if (sync) {
          sync.removeStroke(action.id);
        }
      }
      redrawAll();
      scheduleLocalSave();
      return;
    }
    if (action.type === 'note') {
      if (value) {
        const note = copyNote(value);
        notes.set(action.id, note);
        if (sync) {
          sync.setNote(note);
        }
      } else {
        notes.delete(action.id);
        if (sync) {
          sync.removeNote(action.id);
        }
      }
      renderNotes();
      scheduleLocalSave();
    }
  }

  function undo() {
    const action = undoStack.pop();
    if (!action) {
      return;
    }
    applyAction(action, false);
    redoHistory.push(action);
    updateHistoryButtons();
  }

  function redo() {
    const action = redoHistory.pop();
    if (!action) {
      return;
    }
    applyAction(action, true);
    undoStack.push(action);
    updateHistoryButtons();
  }

  const sync = typeof createBoardSync === 'function'
    ? createBoardSync({
      onStatus: showStatus,
      onStroke(id, stroke) {
        if (!stroke || (currentStroke && currentStroke.id === id)) {
          return;
        }
        stroke.id = id;
        stroke.width = Number(stroke.width) || Number(stroke.size) || 6;
        strokes.set(id, stroke);
        scheduleRedraw();
      },
      onStrokeRemoved(id) {
        strokes.delete(id);
        scheduleRedraw();
      },
      onNote(id, note) {
        if (!note || typeof note.text !== 'string') {
          return;
        }
        notes.set(id, { id, text: note.text, x: Number(note.x) || 0, y: Number(note.y) || 0 });
        renderNotes();
      },
      onNoteRemoved(id) {
        notes.delete(id);
        renderNotes();
      },
      onTemplate(newTemplateId) {
        if (newTemplateId && !Object.hasOwn(BOARD_TEMPLATES, newTemplateId)) {
          return;
        }
        templateId = newTemplateId;
        templateSelect.value = newTemplateId;
        redrawAll();
      },
    })
    : null;

  if (!sync) {
    loadLocalBoard();
    showStatus('local');
  }

  function createNote() {
    const text = noteInput.value.trim();
    if (!text) {
      noteInput.focus();
      return;
    }
    const id = sync ? sync.newNoteId() : 'local-note-' + (++localCounter);
    const scale = getScale();
    const offset = (notes.size % 5) * 24;
    const note = {
      id,
      text: text.slice(0, 180),
      x: Math.round((20 + offset) * scale),
      y: Math.round((20 + offset) * scale),
    };
    notes.set(id, note);
    renderNotes();
    if (sync) {
      sync.setNote(note);
    }
    recordAction({ type: 'note', id, before: null, after: copyNote(note) });
    noteInput.value = '';
    noteInput.focus();
    scheduleLocalSave();
  }

  /* ---------- Vegla Text: klikon në tabelë dhe shkruan me tastierë ---------- */

  let textInput = null;

  function openTextInput(point) {
    closeTextInput(true); // teksti i hapur më parë ruhet
    const scale = getScale();
    // Madhësia e shkronjave në pikselët e kanvasit; rritet bashkë me "Size".
    const fontSize = Math.min(120, Math.round((14 + Number(sizeInput.value) * 2) * scale));

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'board-text-input';
    input.maxLength = 200;
    input.placeholder = 'Type and press Enter';
    input.setAttribute('aria-label', 'Text on the board. Press Enter to add it or Escape to cancel.');
    input.style.left = (point.x / scale) + 'px';
    input.style.top = (point.y / scale) + 'px';
    input.style.fontSize = (fontSize / scale) + 'px';
    input.style.color = colorInput.value;
    canvas.parentElement.append(input);
    textInput = { input, point, fontSize, color: colorInput.value };

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        closeTextInput(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeTextInput(false);
      }
    });
    input.addEventListener('blur', () => closeTextInput(true));
    setTimeout(() => input.focus(), 0);
  }

  // save = true: teksti shtohet në tabelë; false: anulohet.
  function closeTextInput(save) {
    if (!textInput) {
      return;
    }
    const { input, point, fontSize, color } = textInput;
    textInput = null;
    input.remove();

    const text = input.value.trim().slice(0, 200);
    if (!save || !text) {
      return;
    }
    localCounter += 1;
    const stroke = {
      id: sync ? sync.newStrokeId() : 'local-' + localCounter,
      tool: 'text',
      text,
      color,
      size: Number(sizeInput.value),
      width: fontSize,
      points: [point],
    };
    strokes.set(stroke.id, stroke);
    drawPoints(stroke, stroke.points);
    if (sync) {
      sync.setStroke(stroke);
    }
    recordAction({ type: 'stroke', id: stroke.id, before: null, after: copyStroke(stroke) });
    scheduleLocalSave();
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) {
      return;
    }
    const point = getPoint(event);
    if (tool === 'text') {
      event.preventDefault(); // që fokusi të mbetet te fusha e tekstit
      openTextInput(point);
      return;
    }
    localCounter += 1;
    currentStroke = {
      id: sync ? sync.newStrokeId() : 'local-' + localCounter,
      tool,
      color: colorInput.value,
      size: Number(sizeInput.value),
      width: Math.round(Number(sizeInput.value) * getScale() * 10) / 10,
      points: [point],
    };
    strokes.set(currentStroke.id, currentStroke);
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // Vizatimi vazhdon pa pointer capture.
    }
    drawPoints(currentStroke, [point]);
    scheduleLocalSave();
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
    drawPoints(currentStroke, [last, point]);
    if (sync) {
      sync.updateStroke(currentStroke);
    }
    scheduleLocalSave();
  });

  function stopDrawing() {
    if (!currentStroke) {
      return;
    }
    if (sync) {
      sync.finishStroke(currentStroke);
    }
    recordAction({ type: 'stroke', id: currentStroke.id, before: null, after: copyStroke(currentStroke) });
    currentStroke = null;
    scheduleLocalSave();
  }

  canvas.addEventListener('pointerup', stopDrawing);
  canvas.addEventListener('pointercancel', stopDrawing);

  toolButtons.forEach((button) => {
    button.addEventListener('click', () => {
      tool = button.dataset.tool;
      toolButtons.forEach((item) => {
        item.setAttribute('aria-pressed', item.dataset.tool === tool ? 'true' : 'false');
      });
      canvas.classList.toggle('is-text-tool', tool === 'text');
    });
  });

  // Ngjyra vlen për stilolapsin dhe tekstin; nga goma kalojmë te stilolapsi.
  colorInput.addEventListener('input', () => {
    if (tool !== 'eraser') {
      return;
    }
    tool = 'pen';
    toolButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.tool === tool ? 'true' : 'false'));
  });
  sizeInput.addEventListener('input', () => {
    sizeOutput.textContent = sizeInput.value + ' px';
  });
  templateSelect.addEventListener('change', () => setTemplate(templateSelect.value));
  addNoteButton.addEventListener('click', createNote);
  noteInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      createNote();
    }
  });
  undoButton.addEventListener('click', undo);
  redoButton.addEventListener('click', redo);
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const isEditing = target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
    if (isEditing || !(event.ctrlKey || event.metaKey)) {
      return;
    }
    if (event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) {
        redo();
      } else {
        undo();
      }
    } else if (event.key.toLowerCase() === 'y') {
      event.preventDefault();
      redo();
    }
  });

  clearButton.addEventListener('click', () => {
    const question = sync
      ? 'Clear the whole board for everyone in this room? You can undo this action.'
      : 'Clear the whole board? You can undo this action.';
    if (!confirm(question)) {
      return;
    }
    const before = takeSnapshot();
    currentStroke = null;
    strokes.clear();
    notes.clear();
    templateId = '';
    templateSelect.value = '';
    redrawAll();
    renderNotes();
    if (sync) {
      sync.clearBoard();
    }
    recordAction({ type: 'board', before, after: takeSnapshot() });
    scheduleLocalSave();
  });

  function drawNotesToCanvas(exportContext) {
    const layerRect = notesLayer.getBoundingClientRect();
    if (!layerRect.width || !layerRect.height) {
      return;
    }
    notes.forEach((note) => {
      const element = Array.from(notesLayer.children).find((noteElement) => noteElement.dataset.noteId === note.id);
      if (!element) {
        return;
      }
      const rect = element.getBoundingClientRect();
      const x = (rect.left - layerRect.left) * canvas.width / layerRect.width;
      const y = (rect.top - layerRect.top) * canvas.height / layerRect.height;
      const width = rect.width * canvas.width / layerRect.width;
      const height = rect.height * canvas.height / layerRect.height;
      exportContext.fillStyle = '#fef08a';
      exportContext.strokeStyle = '#d6b84a';
      exportContext.lineWidth = 2;
      exportContext.fillRect(x, y, width, height);
      exportContext.strokeRect(x, y, width, height);
      exportContext.fillStyle = '#1f2937';
      exportContext.font = Math.max(14, Math.round(width * 0.09)) + 'px system-ui, sans-serif';
      exportContext.textBaseline = 'top';
      const words = note.text.split(/\s+/);
      const lines = [];
      let line = '';
      words.forEach((word) => {
        const candidate = line ? line + ' ' + word : word;
        if (line && exportContext.measureText(candidate).width > width - 20) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      });
      if (line) {
        lines.push(line);
      }
      const lineHeight = Math.max(18, Math.round(width * 0.11));
      lines.slice(0, Math.max(1, Math.floor((height - 20) / lineHeight))).forEach((text, index) => {
        exportContext.fillText(text, x + 10, y + 10 + index * lineHeight, width - 20);
      });
    });
  }

  downloadButton.addEventListener('click', () => {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const exportContext = exportCanvas.getContext('2d');
    exportContext.drawImage(canvas, 0, 0);
    drawNotesToCanvas(exportContext);
    const link = document.createElement('a');
    link.href = exportCanvas.toDataURL('image/png');
    link.download = 'whiteboard.png';
    document.body.append(link);
    link.click();
    link.remove();
  });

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

  window.addEventListener('resize', renderNotes);
  renderNotes();
  redrawAll();
  updateHistoryButtons();

  const params = new URLSearchParams(window.location.search);
  const startTemplate = params.get('template');
  if (startTemplate && Object.hasOwn(BOARD_TEMPLATES, startTemplate)) {
    setTemplate(startTemplate, { record: false });
    params.delete('template');
    const query = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (query ? '?' + query : ''));
  }
}

initDrawingBoard();
