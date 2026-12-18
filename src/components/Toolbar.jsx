// Floating bottom toolbar: drawing tools, colour swatches and stroke size.
import { ArrowUpRight, Circle, Eraser, Minus, Pen, Square, Type } from 'lucide-react';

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

// Grouped so the toolbar can show a divider between drawing, shapes and text.
export const TOOL_GROUPS = [
  [
    { id: 'pen', label: 'Pen', shortcut: 'P', Icon: Pen },
    { id: 'eraser', label: 'Eraser', shortcut: 'E', Icon: Eraser },
  ],
  [
    { id: 'line', label: 'Line', shortcut: 'L', Icon: Minus },
    { id: 'arrow', label: 'Arrow', shortcut: 'A', Icon: ArrowUpRight },
    { id: 'rect', label: 'Rectangle', shortcut: 'R', Icon: Square },
    { id: 'ellipse', label: 'Ellipse', shortcut: 'O', Icon: Circle },
  ],
  [{ id: 'text', label: 'Text', shortcut: 'T', Icon: Type }],
];

/** Keyboard shortcut (lowercase key) → tool id, e.g. { p: 'pen', r: 'rect' }. */
export const TOOL_SHORTCUTS = Object.fromEntries(
  TOOL_GROUPS.flat().map((t) => [t.shortcut.toLowerCase(), t.id]),
);

export const MIN_SIZE = 2;
export const MAX_SIZE = 30;

/** Square icon button with a tooltip; `active` turns it into a toggle (aria-pressed). */
export function ToolButton({ label, shortcut, active, onClick, danger, tooltipPos, children }) {
  const tip = shortcut ? `${label} (${shortcut})` : label;
  return (
    <button
      type="button"
      className={`tool-btn${active ? ' is-active' : ''}${danger ? ' tool-btn-danger' : ''}`}
      onClick={onClick}
      aria-label={tip}
      aria-pressed={active === undefined ? undefined : active}
      data-tooltip={tip}
      data-tooltip-pos={tooltipPos}
    >
      {children}
    </button>
  );
}

export default function Toolbar({ tool, onToolChange, color, onColorChange, size, onSizeChange }) {
  const isEraser = tool === 'eraser';

  return (
    <div className="toolbar glass" role="toolbar" aria-label="Drawing tools">
      {TOOL_GROUPS.map((group, i) => (
        <div key={group[0].id} className="toolbar-group-wrap">
          {i > 0 && <span className="toolbar-divider" aria-hidden="true" />}
          <div className="toolbar-group">
            {group.map(({ id, label, shortcut, Icon }) => (
              <ToolButton
                key={id}
                label={label}
                shortcut={shortcut}
                active={tool === id}
                onClick={() => onToolChange(id)}
              >
                <Icon size={18} />
              </ToolButton>
            ))}
          </div>
        </div>
      ))}

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group swatches" role="radiogroup" aria-label="Colour">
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
                if (isEraser) onToolChange('pen'); // a colour makes no sense for the eraser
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
          aria-label={tool === 'text' ? 'Text size' : 'Stroke size'}
          aria-valuetext={`${size} pixels`}
          style={{ '--fill': `${((size - MIN_SIZE) / (MAX_SIZE - MIN_SIZE)) * 100}%` }}
        />
        <span className="size-value" aria-hidden="true">
          {size}
        </span>
      </div>
    </div>
  );
}
