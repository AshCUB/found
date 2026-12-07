import { useEffect, useRef, useState } from 'react';
import {
  HOME_SPAN,
  MAX_DECORATIONS,
  STICKY_NOTE_ID,
  decorationSize,
  deskDecorations,
  isDecorationOwned,
  nextPlacementSpot,
  normalizeRotation,
} from '../../data/deskDecor';
import { STICKY_NOTE_COLORS, availableOutfits, stickyNoteImage } from '../../data/romer';
import { deskLeft } from './DeskScene';
import { envelopeArea, halfSizeOf, placeOnDesk } from './placement';
import './DeskEditor.css';

// Pointer movement (px) before a press counts as a drag rather than a tap.
const DRAG_START_DISTANCE = 4;
// Turning snaps to this many degrees while Shift is held, and the [ / ] keys turn by it.
const ROTATION_STEP = 15;

const pointerAngle = (event, center) => (Math.atan2(event.clientY - center.y, event.clientX - center.x) * 180) / Math.PI;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

const isInside = (element, x, y) => {
  const box = element?.getBoundingClientRect();
  return Boolean(box) && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
};

// A tapped decoration gently wiggles in place (animating `rotate`, so its centering transform is untouched). On the
// sticky note only Romer wiggles.
const shake = (element) => {
  if (reducedMotion()) return;
  const target = element.querySelector('.desk-scene__romer') ?? element;
  target.getAnimations().forEach((animation) => animation.cancel());
  target.animate({ rotate: ['0deg', '-3deg', '2.5deg', '-1.5deg', '1deg', '0deg'] }, { duration: 600, easing: 'ease-in-out' });
};

const screenToDesk = (clientX, clientY) => ({ x: clientX / window.innerWidth, y: clientY / window.innerHeight });

// Arranging the desk behind the envelope and the pages beside it. While editing, a side panel lists the decorations
// the user owns by category: drag one onto the desk (or tap it) to place it, drag placed ones around, and drag one
// back onto the panel (or tap it there) to take it off. Tapping a placed one selects it, showing a handle to turn it by.
// Every change is saved right away; if saving fails the desk goes back.
// `desk` must be normalized (see normalizeDeskSetup). `span` is the desk's [left, right] edge in screens from home's
// left edge, `toDesk(clientX, clientY)` turns a point on screen into a desk position and `cameraX()` is how many
// screens from home the screen currently shows. Decorations are kept off the envelope and anything on screen marked
// `data-desk-blocker` (the pages' paper); Romer's note stays on home. Returns the desk to show, a `renderDecoration`
// for DeskScene, and the panel to render over the scene.
export default function useDeskEditor({ desk, ownedDecor = [], onSave, span = [0, 1], toDesk = screenToDesk, cameraX = () => 0 }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [dropTarget, setDropTarget] = useState(false);
  const [ghost, setGhost] = useState(null); // decoration being dragged out of the panel
  const [selectedId, setSelectedId] = useState(null); // placed decoration showing the rotate handle
  const panelRef = useRef(null);
  const ghostRef = useRef(null);
  const dragRef = useRef(null);
  const saveRef = useRef(0);

  const setup = draft ?? desk;
  const placedIds = new Set(setup.decorations.map((placed) => placed.id));
  const full = setup.decorations.length >= MAX_DECORATIONS;
  const owned = deskDecorations.filter((decoration) => isDecorationOwned(decoration, ownedDecor));
  const categories = [...new Set(owned.map((decoration) => decoration.category))];

  const save = (next) => {
    setDraft(next);
    const id = ++saveRef.current;
    Promise.resolve(onSave?.(next)).then(
      () => id === saveRef.current && setDraft(null),
      (error) => {
        console.error('Error saving desk:', error.cause ?? error);
        if (id === saveRef.current) setDraft(null);
      }
    );
  };

  // The areas decorations stay off, in desk positions: the envelope on home and any paper marked on screen.
  const blockers = () => [
    envelopeArea(viewport()),
    ...[...document.querySelectorAll('[data-desk-blocker]')].map((element) => {
      const box = element.getBoundingClientRect();
      const topLeft = toDesk(box.left, box.top);
      const bottomRight = toDesk(box.right, box.bottom);
      return { left: topLeft.x, top: topLeft.y, width: bottomRight.x - topLeft.x, height: bottomRight.y - topLeft.y };
    }),
  ];

  const place = (id, position, half, fallback) =>
    placeOnDesk(position, half, blockers(), fallback, id === STICKY_NOTE_ID ? HOME_SPAN : span);

  const halfOf = (decoration) => {
    const screen = viewport();
    const side = decorationSize(decoration) * Math.min(screen.width, screen.height);
    return { x: side / 2 / screen.width, y: side / 2 / screen.height };
  };

  const addAt = (decoration, position) => {
    if (placedIds.has(decoration.id) || full) return;
    const spot = place(decoration.id, position ?? nextPlacementSpot(setup.decorations, cameraX()), halfOf(decoration));
    save({ ...setup, decorations: [...setup.decorations, { id: decoration.id, ...spot, r: 0 }] });
  };

  // Romer's sticky note always stays on the desk.
  const remove = (id) =>
    id !== STICKY_NOTE_ID && save({ ...setup, decorations: setup.decorations.filter((placed) => placed.id !== id) });

  // `changes` is a new position ({ x, y }) and/or rotation ({ r }).
  const update = (id, changes) =>
    id === STICKY_NOTE_ID
      ? save({ ...setup, note: { ...setup.note, ...changes } })
      : save({ ...setup, decorations: setup.decorations.map((placed) => (placed.id === id ? { ...placed, ...changes } : placed)) });

  const outfits = availableOutfits();

  useEffect(() => {
    if (!editing) {
      setSelectedId(null);
      return undefined;
    }
    const handleKey = (event) => event.key === 'Escape' && setEditing(false);
    // Pressing anywhere but a decoration (or the panel) puts the rotate handle away.
    const handleDown = (event) => {
      if (!event.target.closest?.('.desk-editor__decoration, .desk-editor__panel')) setSelectedId(null);
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('pointerdown', handleDown);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('pointerdown', handleDown);
    };
  }, [editing]);

  // The rotate handle: the decoration turns with the pointer around its center. The handle's move / up events bubble
  // to the decoration's handlers.
  const handleRotateDown = (event, placed) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const element = event.currentTarget.closest('.desk-scene__decoration');
    const box = element.getBoundingClientRect();
    const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      kind: 'rotate',
      id: placed.id,
      element,
      center,
      startAngle: pointerAngle(event, center),
      startRotation: placed.r ?? 0,
      rotation: placed.r ?? 0,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    element.classList.add('is-rotating');
  };

  const handleDecorationKey = (event, placed) => {
    const turn = { '[': -ROTATION_STEP, ']': ROTATION_STEP }[event.key];
    if (turn) {
      event.preventDefault();
      update(placed.id, { r: normalizeRotation((placed.r ?? 0) + turn) });
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && placed.id !== STICKY_NOTE_ID) {
      event.preventDefault();
      remove(placed.id);
    }
  };

  // Decorations already on the desk: dragged around while editing, shaken when tapped.
  const handleDecorationDown = (event, placed) => {
    if (!editing || event.button !== 0) return;
    // Otherwise the drag selects text, and the next press would start a native drag of it (cancelling ours).
    event.preventDefault();
    const element = event.currentTarget;
    const box = element.getBoundingClientRect();
    element.setPointerCapture(event.pointerId);
    dragRef.current = {
      kind: 'placed',
      id: placed.id,
      element,
      startX: event.clientX,
      startY: event.clientY,
      // Where in the decoration it was grabbed, so it doesn't jump to center on the pointer.
      grabX: event.clientX - (box.left + box.width / 2),
      grabY: event.clientY - (box.top + box.height / 2),
      moved: false,
      position: { x: placed.x, y: placed.y },
    };
  };

  // Decorations in the panel: dragged out onto the desk, or tapped to add / take off.
  const handleItemDown = (event, decoration) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: 'new', decoration, startX: event.clientX, startY: event.clientY, moved: false };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_START_DISTANCE) return;
    drag.moved = true;
    const overPanel = isInside(panelRef.current, event.clientX, event.clientY);

    if (drag.kind === 'rotate') {
      let rotation = drag.startRotation + pointerAngle(event, drag.center) - drag.startAngle;
      if (event.shiftKey) rotation = Math.round(rotation / ROTATION_STEP) * ROTATION_STEP;
      drag.rotation = rotation;
      drag.element.style.setProperty('--decoration-rotation', `${rotation}deg`);
      return;
    }

    if (drag.kind === 'new') {
      if (!ghost) setGhost(drag.decoration);
      if (ghostRef.current) {
        ghostRef.current.style.left = `${event.clientX}px`;
        ghostRef.current.style.top = `${event.clientY}px`;
      }
      return;
    }

    setDropTarget(overPanel && drag.id !== STICKY_NOTE_ID);
    drag.element.classList.add('is-dragging');
    drag.position = place(
      drag.id,
      toDesk(event.clientX - drag.grabX, event.clientY - drag.grabY),
      halfSizeOf(drag.element, viewport()),
      drag.position
    );
    drag.element.style.left = deskLeft(drag.position.x, span);
    drag.element.style.top = `${drag.position.y * 100}%`;
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setGhost(null);
    setDropTarget(false);
    const cancelled = event.type === 'pointercancel';
    const overPanel = isInside(panelRef.current, event.clientX, event.clientY);

    if (drag.kind === 'rotate') {
      drag.element.classList.remove('is-rotating');
      if (cancelled) drag.element.style.setProperty('--decoration-rotation', `${drag.startRotation}deg`);
      else if (drag.moved) update(drag.id, { r: normalizeRotation(drag.rotation) });
      return;
    }

    if (drag.kind === 'new') {
      if (!drag.moved && !cancelled) {
        placedIds.has(drag.decoration.id) ? remove(drag.decoration.id) : addAt(drag.decoration);
      } else if (drag.moved && !cancelled && !overPanel) {
        const position = toDesk(event.clientX, event.clientY);
        // Dragging out one that's already on the desk moves it (handy when it's hidden behind the panel).
        if (placedIds.has(drag.decoration.id)) {
          update(drag.decoration.id, place(drag.decoration.id, position, halfOf(drag.decoration)));
        } else addAt(drag.decoration, position);
      }
      return;
    }

    drag.element.classList.remove('is-dragging');
    setSelectedId(drag.id);
    if (!drag.moved) shake(drag.element);
    else if (cancelled) {
      // Back to where it was saved.
      const placed = drag.id === STICKY_NOTE_ID ? setup.note : setup.decorations.find((item) => item.id === drag.id);
      if (placed) {
        drag.element.style.left = deskLeft(placed.x, span);
        drag.element.style.top = `${placed.y * 100}%`;
      }
    } else if (overPanel && drag.id !== STICKY_NOTE_ID) remove(drag.id);
    else update(drag.id, drag.position);
  };

  const pointerHandlers = {
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
  };

  const renderDecoration = (placed, decoration, image, props) => {
    const selected = editing && selectedId === placed.id;
    return (
      <div
        {...props}
        className={`${props.className} desk-editor__decoration${editing ? ' is-editable' : ''}${selected ? ' is-selected' : ''}`}
        role={editing ? 'button' : undefined}
        tabIndex={editing ? 0 : undefined}
        aria-label={
          editing
            ? `${decoration.name}. Drag to move it, drag the handle or press [ and ] to turn it${
                placed.id === STICKY_NOTE_ID ? '' : ', or drag it onto the panel to take it off'
              }.`
            : undefined
        }
        onClick={editing ? undefined : (event) => shake(event.currentTarget)}
        onFocus={editing ? () => setSelectedId(placed.id) : undefined}
        onKeyDown={editing ? (event) => handleDecorationKey(event, placed) : undefined}
        onPointerDown={(event) => handleDecorationDown(event, placed)}
        {...pointerHandlers}
      >
        {image}
        {selected && (
          <span
            className="desk-editor__rotate"
            aria-hidden="true"
            onPointerDown={(event) => handleRotateDown(event, placed)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20 12a8 8 0 11-2.34-5.66M20 4v5h-5" />
            </svg>
          </span>
        )}
      </div>
    );
  };

  const ghostSize = ghost ? decorationSize(ghost) * Math.min(window.innerWidth, window.innerHeight) : 0;

  const panel = (
    <>
      <button
        type="button"
        className="desk-editor__pencil"
        aria-label={editing ? 'Close your decorations' : 'Arrange your desk'}
        aria-expanded={editing}
        onClick={() => setEditing((open) => !open)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16.86 3.49a2.1 2.1 0 013 3L8.5 17.85 4 19l1.15-4.5L16.86 3.49z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.5 5.85l3 3" />
        </svg>
      </button>

      <aside
        ref={panelRef}
        className={`desk-editor__panel${editing ? ' is-open' : ''}${dropTarget ? ' is-drop-target' : ''}`}
        aria-label="Your decorations"
        aria-hidden={!editing}
        inert={editing ? undefined : ''}
      >
        <div className="desk-editor__panel-header">
          <h2 className="font-primary">Your decorations</h2>
          <button type="button" className="desk-editor__close" aria-label="Close" onClick={() => setEditing(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
              <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <p className="desk-editor__count font-body" aria-live="polite">
          {setup.decorations.length} of {MAX_DECORATIONS} on your desk
        </p>

        <div className="desk-editor__list">
          <section className="desk-editor__category">
            <h3 className="font-buttons">Sticky note</h3>
            <div className="desk-editor__grid desk-editor__grid--small">
              {STICKY_NOTE_COLORS.map((color) => {
                const chosen = setup.note.color === color.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    className={`desk-editor__item desk-editor__item--choice${chosen ? ' is-placed' : ''}`}
                    aria-pressed={chosen}
                    aria-label={`${color.name} sticky note`}
                    onClick={() => !chosen && update(STICKY_NOTE_ID, { color: color.id })}
                  >
                    <img src={stickyNoteImage(color.id)} alt="" draggable="false" loading="lazy" decoding="async" />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="desk-editor__category">
            <h3 className="font-buttons">Romer's outfit</h3>
            <div className="desk-editor__grid">
              {outfits.map((outfit) => {
                const chosen = setup.note.outfit === outfit.id;
                return (
                  <button
                    key={outfit.id}
                    type="button"
                    className={`desk-editor__item desk-editor__item--choice${chosen ? ' is-placed' : ''}`}
                    aria-pressed={chosen}
                    aria-label={outfit.name}
                    title={outfit.name}
                    style={{ backgroundImage: `url('${stickyNoteImage(setup.note.color)}')` }}
                    onClick={() => !chosen && update(STICKY_NOTE_ID, { outfit: outfit.id, outfitDefault: outfits[0].id })}
                  >
                    <img src={outfit.image} alt="" draggable="false" loading="lazy" decoding="async" />
                  </button>
                );
              })}
            </div>
          </section>

          {categories.length === 0 && <p className="desk-editor__empty font-body">You don't own any decorations yet.</p>}
          {categories.map((category) => (
            <section key={category} className="desk-editor__category">
              <h3 className="font-buttons">{category}</h3>
              <div className="desk-editor__grid">
                {owned
                  .filter((decoration) => decoration.category === category)
                  .map((decoration) => {
                    const placed = placedIds.has(decoration.id);
                    const unavailable = !placed && full;
                    return (
                      <button
                        key={decoration.id}
                        type="button"
                        className={`desk-editor__item${placed ? ' is-placed' : ''}${unavailable ? ' is-unavailable' : ''}`}
                        aria-pressed={placed}
                        aria-disabled={unavailable}
                        aria-label={`${decoration.name}${placed ? ', on your desk' : ''}`}
                        onPointerDown={unavailable ? undefined : (event) => handleItemDown(event, decoration)}
                        onKeyDown={(event) => {
                          if (unavailable || (event.key !== 'Enter' && event.key !== ' ')) return;
                          event.preventDefault();
                          placed ? remove(decoration.id) : addAt(decoration);
                        }}
                        {...pointerHandlers}
                      >
                        <img src={decoration.image} alt="" draggable="false" loading="lazy" decoding="async" />
                      </button>
                    );
                  })}
              </div>
            </section>
          ))}
        </div>
      </aside>

      {ghost && (
        <img
          ref={ghostRef}
          className="desk-editor__ghost"
          src={ghost.image}
          alt=""
          draggable="false"
          style={{ width: ghostSize, left: dragRef.current?.startX, top: dragRef.current?.startY }}
        />
      )}
    </>
  );

  return { setup, editing, close: () => setEditing(false), renderDecoration, panel };
}
