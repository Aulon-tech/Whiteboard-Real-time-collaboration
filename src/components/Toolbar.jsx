// Floating bottom toolbar: tools, colour swatches, stroke size and board actions.
import { Download, Eraser, Pen, Trash2, Undo2 } from 'lucide-react';

export const COLORS = [
  { value: '#1f2937', name: 'Black' },
  { value: '#ef4444', name: 'Red' },
  { value: '#f97316', name: 'Orange' },
  { value: '#eab308', name: 'Yellow' },
  { value: '#22c55e', name: 'Green' },
  { value: '#3b82f6', name: 'Blue' },
  { value: '#8b5cf6', name: 'Purple' },
  { value: '#ec4899', name: 'Pink' },
];

export const MIN_SIZE = 2;
export const MAX_SIZE = 30;

function ToolButton({ label, shortcut, active, onClick, danger, children }) {
  const tip = shortcut ? `${label} (${shortcut})` : label;
  return (
    <button
      type="button"
      className={`tool-btn${active ? ' is-active' : ''}${danger ? ' tool-btn-danger' : ''}`}
      onClick={onClick}
      aria-label={tip}
      aria-pressed={active === undefined ? undefined : active}
      data-tooltip={tip}
    >
      {children}
    </button>
  );
}

export default function Toolbar({
  tool,
  onToolChange,
  color,
  onColorChange,
  size,
  onSizeChange,
  onUndo,
  onClear,
  onExport,
}) {
  const isEraser = tool === 'eraser';

  return (
    <div className="toolbar glass" role="toolbar" aria-label="Drawing tools">
      <div className="toolbar-group">
        <ToolButton label="Pen" shortcut="P" active={tool === 'pen'} onClick={() => onToolChange('pen')}>
          <Pen size={18} />
        </ToolButton>
        <ToolButton label="Eraser" shortcut="E" active={isEraser} onClick={() => onToolChange('eraser')}>
          <Eraser size={18} />
        </ToolButton>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group swatches" role="radiogroup" aria-label="Stroke colour">
        {COLORS.map((c) => {
          const selected = color === c.value && !isEraser;
          return (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={c.name}
              data-tooltip={c.name}
              className={`swatch${selected ? ' is-active' : ''}`}
              style={{ '--swatch': c.value }}
              onClick={() => {
                onColorChange(c.value);
                onToolChange('pen'); // picking a colour switches back to the pen
              }}
            />
          );
        })}
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group size-control">
        <span className="size-preview" aria-hidden="true">
          <span
            className="size-preview-dot"
            style={{
              width: size,
              height: size,
              background: isEraser ? '#fff' : color,
              boxShadow: isEraser ? 'inset 0 0 0 1.5px #9aa3b2' : 'none',
            }}
          />
        </span>
        <input
          type="range"
          className="size-slider"
          min={MIN_SIZE}
          max={MAX_SIZE}
          step={1}
          value={size}
          onChange={(e) => onSizeChange(Number(e.target.value))}
          aria-label="Stroke size"
          aria-valuetext={`${size} pixels`}
          style={{ '--fill': `${((size - MIN_SIZE) / (MAX_SIZE - MIN_SIZE)) * 100}%` }}
        />
        <span className="size-value" aria-hidden="true">
          {size}
        </span>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        <ToolButton label="Undo" shortcut="Ctrl+Z" onClick={onUndo}>
          <Undo2 size={18} />
        </ToolButton>
        <ToolButton label="Export PNG" onClick={onExport}>
          <Download size={18} />
        </ToolButton>
        <ToolButton label="Clear board" onClick={onClear} danger>
          <Trash2 size={18} />
        </ToolButton>
      </div>
    </div>
  );
}
