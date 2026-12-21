/*
 * Shabllonet e tabelës: vizatojnë strukturën bazë të çdo shablloni në kanvas
 * Ngarkohet në: board.html (para drawing-board.js)
 *
 * Kanvasi ka 1200 x 675 piksela. Shablloni vizatohet me ngjyra të lehta,
 * që vizatimi i përdoruesit të duket qartë sipër tij.
 */

const TEMPLATE_LINE = '#94a3b8';
const TEMPLATE_TEXT = '#475569';
const TEMPLATE_FONT = '600 22px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const TEMPLATE_SMALL_FONT = '500 17px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/* ---------- Ndihmësit e vizatimit ---------- */

function templateRoundRect(ctx, x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.stroke();
}

function templateText(ctx, text, x, y, small) {
  ctx.fillStyle = TEMPLATE_TEXT;
  ctx.font = small ? TEMPLATE_SMALL_FONT : TEMPLATE_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function templateLine(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Vijë me majë shigjete në fund.
function templateArrow(ctx, x1, y1, x2, y2) {
  templateLine(ctx, x1, y1, x2, y2);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 14;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
  ctx.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fillStyle = TEMPLATE_LINE;
  ctx.fill();
}

// Tri kolona me titull (përdoret nga Kanban dhe Retrospective).
function templateColumns(ctx, titles, headerColors) {
  const margin = 40;
  const gap = 24;
  const width = (1200 - margin * 2 - gap * 2) / 3;
  const height = 675 - margin * 2;

  titles.forEach((title, index) => {
    const x = margin + index * (width + gap);
    templateRoundRect(ctx, x, margin, width, height, 16, '#f8fafc');
    templateRoundRect(ctx, x, margin, width, 60, 16, headerColors[index]);
    templateText(ctx, title, x + width / 2, margin + 30);
  });
}

/* ---------- Shabllonet ---------- */

function drawBrainstormingTemplate(ctx) {
  templateRoundRect(ctx, 450, 280, 300, 115, 57, '#eef2ff');
  templateText(ctx, 'Main question?', 600, 337);

  // Tetë "shënime" rreth pyetjes, ku shkruhen idetë.
  const notes = [
    [120, 70], [500, 50], [880, 70],
    [80, 290], [920, 290],
    [120, 500], [500, 520], [880, 500],
  ];
  notes.forEach(([x, y], index) => {
    templateRoundRect(ctx, x, y, 200, 110, 8, '#fef9c3');
    templateText(ctx, 'Idea ' + (index + 1), x + 100, y + 55, true);
  });
}

function drawMindMapTemplate(ctx) {
  const center = { x: 600, y: 337 };
  const branches = [
    { x: 230, y: 140, label: 'Subtopic 1' },
    { x: 970, y: 140, label: 'Subtopic 2' },
    { x: 230, y: 535, label: 'Subtopic 3' },
    { x: 970, y: 535, label: 'Subtopic 4' },
  ];

  branches.forEach((branch) => {
    // Degë e lakuar nga tema kryesore te nëntema.
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.quadraticCurveTo(branch.x, center.y, branch.x, branch.y);
    ctx.stroke();

    // Dy degë të vogla për detajet.
    const side = branch.x < center.x ? -1 : 1;
    templateLine(ctx, branch.x + side * 80, branch.y, branch.x + side * 170, branch.y - 50);
    templateLine(ctx, branch.x + side * 80, branch.y, branch.x + side * 170, branch.y + 50);

    templateRoundRect(ctx, branch.x - 85, branch.y - 32, 170, 64, 32, '#ecfdf5');
    templateText(ctx, branch.label, branch.x, branch.y, true);
  });

  templateRoundRect(ctx, center.x - 110, center.y - 45, 220, 90, 45, '#eef2ff');
  templateText(ctx, 'Main topic', center.x, center.y);
}

function drawKanbanTemplate(ctx) {
  templateColumns(ctx, ['To do', 'Doing', 'Done'], ['#fee2e2', '#fef3c7', '#dcfce7']);
}

function drawFlowchartTemplate(ctx) {
  // Start
  templateRoundRect(ctx, 80, 290, 170, 90, 45, '#eef2ff');
  templateText(ctx, 'Start', 165, 335);
  templateArrow(ctx, 250, 335, 340, 335);

  // Hapi
  templateRoundRect(ctx, 340, 290, 200, 90, 8, '#f8fafc');
  templateText(ctx, 'Step', 440, 335);
  templateArrow(ctx, 540, 335, 620, 335);

  // Vendimi (romb)
  ctx.beginPath();
  ctx.moveTo(720, 235);
  ctx.lineTo(820, 335);
  ctx.lineTo(720, 435);
  ctx.lineTo(620, 335);
  ctx.closePath();
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.stroke();
  templateText(ctx, 'Decision?', 720, 335, true);

  // Po: djathtas
  templateArrow(ctx, 820, 335, 930, 335);
  templateText(ctx, 'Yes', 875, 310, true);
  templateRoundRect(ctx, 930, 290, 200, 90, 8, '#dcfce7');
  templateText(ctx, 'Next step', 1030, 335);

  // Jo: poshtë
  templateArrow(ctx, 720, 435, 720, 520);
  templateText(ctx, 'No', 745, 478, true);
  templateRoundRect(ctx, 620, 520, 200, 90, 8, '#fee2e2');
  templateText(ctx, 'Fix and retry', 720, 565);
}

function drawRetrospectiveTemplate(ctx) {
  templateColumns(
    ctx,
    ['+ Went well', '− To improve', '→ Try next time'],
    ['#dcfce7', '#fee2e2', '#e0f2fe']
  );
}

function drawWireframeTemplate(ctx) {
  // Korniza e faqes
  templateRoundRect(ctx, 60, 30, 1080, 615, 12, '#ffffff');

  // Koka: logoja dhe menyja
  templateLine(ctx, 60, 110, 1140, 110);
  templateRoundRect(ctx, 90, 50, 120, 40, 6, '#f1f5f9');
  templateText(ctx, 'Logo', 150, 70, true);
  [800, 900, 1000].forEach((x) => templateRoundRect(ctx, x, 60, 80, 20, 10, '#f1f5f9'));

  // Imazhi kryesor (kuti me X)
  templateRoundRect(ctx, 90, 140, 500, 260, 8, '#f8fafc');
  templateLine(ctx, 90, 140, 590, 400);
  templateLine(ctx, 590, 140, 90, 400);

  // Rreshtat e tekstit
  ctx.lineWidth = 14;
  [180, 230, 280, 330].forEach((y, index) => {
    templateLine(ctx, 640, y, index === 0 ? 1000 : 1100 - index * 60, y);
  });
  ctx.lineWidth = 2;

  // Tri kartela
  [90, 440, 790].forEach((x, index) => {
    templateRoundRect(ctx, x, 440, 320, 170, 8, '#f8fafc');
    templateText(ctx, 'Card ' + (index + 1), x + 160, 525, true);
  });
}

/* ---------- Funksioni që përdor drawing-board.js ---------- */

// Id e shabllonit (si data-id në faqen Templates) -> funksioni që e vizaton.
const BOARD_TEMPLATES = {
  brainstorming: drawBrainstormingTemplate,
  'mind-map': drawMindMapTemplate,
  kanban: drawKanbanTemplate,
  flowchart: drawFlowchartTemplate,
  retrospective: drawRetrospectiveTemplate,
  wireframe: drawWireframeTemplate,
};

// Vizaton shabllonin me këtë id. Kthen false nëse id-ja nuk ekziston.
function drawBoardTemplate(ctx, templateId) {
  const draw = Object.hasOwn(BOARD_TEMPLATES, templateId) && BOARD_TEMPLATES[templateId];

  if (!draw) {
    return false;
  }

  ctx.save();
  ctx.strokeStyle = TEMPLATE_LINE;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx);
  ctx.restore();
  return true;
}
