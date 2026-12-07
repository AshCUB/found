import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

// The home page sits in the middle of a board with a page on each side. Pressing and dragging (mouse or finger) moves
// the board with the pointer, and it stays wherever it's let go, so you can rest halfway between two pages; a page is
// only fully shown (and usable) once it's been dragged all the way in. Dragging back the other way returns home.
// Slots are named by where the page lies: 'right' is reached by dragging left, 'down' by dragging up, and so on.
const SLOTS = { home: [0, 0], right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };

// On home, drags start on the background (the desk), not on what's over it (the envelope, the photo pile, the top
// bar). On a page, anywhere but its controls. Between pages, anywhere. Never on the desk editor, or on a decoration
// being arranged.
const HOME_DRAG_START = '.page-board__background';
const PAGE_NO_DRAG = 'button, a, input, label, select, textarea, [role="button"], [role="dialog"]';
const SCROLL_PAGE_NO_DRAG = 'input, select, textarea, [role="dialog"]';
const NEVER_DRAG = '.desk-editor__panel, .desk-editor__pencil, .desk-editor__decoration.is-editable';
// Movement (px) before a drag picks its direction.
const AXIS_LOCK = 8;
// Within this share of a page, the board snaps onto it (so it can be reached exactly).
const SNAP = 0.01;
const GO_MS = 350;
// Home is magnetic: coming to rest within this share of a screen from it pulls the board the rest of the way, quickly.
const HOME_PULL = 0.2;
const HOME_PULL_MS = 180;
// Letting go mid-drag keeps the board gliding at the pointer's speed (measured over the last VELOCITY_WINDOW ms),
// slowing with this time constant (ms) until it stops; it also stops on reaching home or a page.
const VELOCITY_WINDOW = 100;
const GLIDE_TIME = 325;
const MIN_GLIDE_SPEED = 0.0002; // board widths per ms

const clamp = (value) => Math.max(-1, Math.min(1, value));
const snap = (value) => (Math.abs(value) < SNAP ? 0 : Math.abs(value) > 1 - SNAP ? Math.sign(value) : value);
const slotAt = (x, y) => Object.keys(SLOTS).find((slot) => SLOTS[slot][0] === x && SLOTS[slot][1] === y) ?? null;
const historySlot = () => (SLOTS[window.history.state?.board] ? window.history.state.board : 'home');
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Pages at least partly on screen for a board position (home is always kept mounted).
const visibleAt = ({ x, y }, pages) =>
  Object.keys(pages)
    .filter((slot) => Math.abs(SLOTS[slot][0] - x) < 1 && Math.abs(SLOTS[slot][1] - y) < 1)
    .sort()
    .join(' ');

// The page's touch behavior while it's fully shown: a scrolling page keeps its native scrolling along its axis.
const TOUCH_ACTION = { y: 'pan-y', x: 'pan-x' };

// `home({ setNavigable, goTo, editing })` renders home; it calls setNavigable(false) while dragging shouldn't move the
// board (e.g. the envelope is open) and goTo(slot) to slide to a page. `pages[slot] = { render(goHome), scroll }`, where
// `scroll` is 'y' (the page scrolls vertically itself) or 'x' (it has sideways scrolling inside, in the element matching
// the `scroller` selector).
// `background(board)` renders a surface that runs under home and the 'left' and 'right' pages (which should be see-
// through) and moves with them, like one continuous desk. `board` = { toDesk(clientX, clientY) (a point on screen as
// a position on it: x in screens from home's left edge, y as a share of the height), cameraX(), editable (whether it
// can be edited now: it fills the screen and the envelope isn't open), setEditing(editing) }. While it's being
// edited, the board only moves sideways.
// Reaching a page adds a browser history entry, so the back button (or the page's own back link) slides home.
export default function PageBoard({ home, pages, background }) {
  const initial = historySlot();
  const cam = useRef({ x: SLOTS[initial][0], y: SLOTS[initial][1] });
  const [visible, setVisible] = useState(() => visibleAt(cam.current, pages));
  const [resting, setResting] = useState(initial);
  const [onRow, setOnRow] = useState(SLOTS[initial][1] === 0);
  const [homeIdle, setHomeIdle] = useState(false);
  const [editing, setEditingState] = useState(false);
  const restingRef = useRef(initial);
  const rootRef = useRef(null);
  const backgroundRef = useRef(null);
  const wrappers = useRef({});
  const navigable = useRef(false);
  const editingRef = useRef(false);
  const animation = useRef(null);
  const glideFrame = useRef(null);
  const latest = useRef(pages);
  latest.current = pages;

  const setNavigable = useCallback((value) => {
    navigable.current = value;
    setHomeIdle(value);
  }, []);

  const setEditing = useCallback((value) => {
    editingRef.current = value;
    setEditingState(value);
  }, []);

  const applyPose = () => {
    Object.entries(wrappers.current).forEach(([slot, el]) => {
      if (!el) return;
      const dx = SLOTS[slot][0] - cam.current.x;
      const dy = SLOTS[slot][1] - cam.current.y;
      // No transform at all when in place, so the page's fixed-position overlays still cover the screen.
      el.style.transform = dx || dy ? `translate(${dx * 100}%, ${dy * 100}%)` : '';
    });
    const root = rootRef.current;
    if (backgroundRef.current && root) {
      backgroundRef.current.style.transform = `translate(${-cam.current.x * root.clientWidth}px, ${-cam.current.y * root.clientHeight}px)`;
    }
  };

  const setCamera = (x, y) => {
    cam.current = { x, y };
    setVisible(visibleAt(cam.current, latest.current));
    applyPose();
    setOnRow(y === 0);
    const slot = slotAt(x, y);
    if (slot !== restingRef.current) {
      restingRef.current = slot;
      setResting(slot);
    }
  };

  const toDesk = (clientX, clientY) => {
    const root = rootRef.current;
    return { x: cam.current.x + clientX / root.clientWidth, y: cam.current.y + clientY / root.clientHeight };
  };

  // Keeps browser history in step with the page the board rests on.
  const arrive = (slot) => {
    const state = window.history.state ?? {};
    if (slot === 'home') {
      if (state.board) window.history.back();
    } else if (slot) {
      if (state.board) window.history.replaceState({ ...state, board: slot }, '');
      else window.history.pushState({ screen: 'home', depth: (state.depth ?? 0) + 1, board: slot }, '');
    }
  };

  // Where the board ends up once a drag or glide is over: pulled onto home if it stopped close to it.
  const settle = () => {
    const { x, y } = cam.current;
    if (!restingRef.current && Math.abs(x) + Math.abs(y) < HOME_PULL) goTo('home', false, HOME_PULL_MS);
    else arrive(restingRef.current);
  };

  const goTo = (slot, fromHistory = false, ms = GO_MS) => {
    cancelAnimationFrame(animation.current);
    const from = { ...cam.current };
    const [tx, ty] = SLOTS[slot];
    const duration = reducedMotion() ? 0 : ms;
    const start = performance.now();
    const frame = (now) => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = 1 - (1 - t) ** 3;
      if (t < 1) {
        setCamera(from.x + (tx - from.x) * eased, from.y + (ty - from.y) * eased);
        animation.current = requestAnimationFrame(frame);
      } else {
        animation.current = null;
        setCamera(tx, ty);
        if (!fromHistory) arrive(slot);
      }
    };
    animation.current = requestAnimationFrame(frame);
  };

  const goHome = () => (window.history.state?.board ? window.history.back() : goTo('home'));

  // Continues along `axis` at `speed` (board widths / heights per ms), slowing to a stop.
  const glide = (axis, speed) => {
    let velocity = speed;
    let last = performance.now();
    const frame = (now) => {
      const dt = now - last;
      last = now;
      const from = cam.current[axis];
      let to = clamp(from + velocity * dt);
      velocity *= Math.exp(-dt / GLIDE_TIME);
      // Stops on home (crossing 0) or a page (±1).
      const stopsAtHome = from !== 0 && Math.sign(to) !== Math.sign(from);
      if (stopsAtHome) to = 0;
      const done = stopsAtHome || Math.abs(to) === 1 || Math.abs(velocity) < MIN_GLIDE_SPEED;
      to = snap(to);
      setCamera(axis === 'x' ? to : 0, axis === 'y' ? to : 0);
      if (done) {
        glideFrame.current = null;
        settle();
      } else glideFrame.current = requestAnimationFrame(frame);
    };
    glideFrame.current = requestAnimationFrame(frame);
  };

  useLayoutEffect(applyPose, [visible]);

  // The browser's back / forward buttons slide to the page the history entry is for.
  useEffect(() => {
    const handlePop = () => {
      const slot = historySlot();
      if (restingRef.current !== slot) goTo(slot, true);
    };
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      cancelAnimationFrame(animation.current);
      cancelAnimationFrame(glideFrame.current);
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    let drag = null;
    let touchStartY = null;

    // Whether a vertically scrolling page is scrolled all the way toward home (its bottom if it's above home, its top
    // if below), so dragging further that way slides home instead of scrolling.
    const atHomeEdge = (slot) => {
      const el = wrappers.current[slot];
      if (!el) return false;
      return slot === 'up' ? el.scrollTop + el.clientHeight >= el.scrollHeight - 1 : el.scrollTop <= 0;
    };
    // Whether a vertical pointer movement on a page above or below home is toward home.
    const pullsHome = (slot, dy) => (slot === 'up' ? dy < 0 : dy > 0);

    // The element a page scrolls with: the page itself (scrolling up and down), or its `scroller` inside it.
    const scrollerOf = (slot) => {
      const wrapper = wrappers.current[slot];
      const { scroller } = latest.current[slot] ?? {};
      return scroller ? wrapper?.querySelector(scroller) : wrapper;
    };
    const SCROLL_PROPERTY = { x: 'scrollLeft', y: 'scrollTop' };

    // After a mouse drag scrolls a page, it keeps scrolling at the pointer's speed (px per ms), slowing to a stop.
    const glideScroll = (el, axis, speed) => {
      const property = SCROLL_PROPERTY[axis];
      let velocity = speed;
      let last = performance.now();
      const frame = (now) => {
        const dt = now - last;
        last = now;
        const before = el[property];
        el[property] += velocity * dt;
        velocity *= Math.exp(-dt / GLIDE_TIME);
        const stuck = el[property] === before;
        glideFrame.current = stuck || Math.abs(velocity) < 0.02 ? null : requestAnimationFrame(frame);
      };
      glideFrame.current = requestAnimationFrame(frame);
    };

    const speedOf = (samples, now) => {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const recent = last && now - last.time < VELOCITY_WINDOW;
      return recent && last.time > first.time ? (last.at - first.at) / (last.time - first.time) : 0;
    };

    const addSample = (time, at) => {
      drag.samples.push({ time, at });
      while (drag.samples.length > 2 && time - drag.samples[0].time > VELOCITY_WINDOW) drag.samples.shift();
    };

    const handlePointerDown = (event) => {
      if (animation.current || !event.isPrimary || event.button !== 0) return;
      // Grabbing a gliding board catches it where it is.
      if (glideFrame.current) {
        cancelAnimationFrame(glideFrame.current);
        glideFrame.current = null;
      }
      const slot = restingRef.current;
      const target = event.target;
      if (target.closest?.(NEVER_DRAG)) return;
      if (slot === 'home' && (!navigable.current || !target.closest?.(HOME_DRAG_START))) return;
      // A scrolling page can be dragged from its buttons too (a plain click still presses them).
      const noDrag = latest.current[slot]?.scroll ? SCROLL_PAGE_NO_DRAG : PAGE_NO_DRAG;
      if (slot && slot !== 'home' && target.closest?.(noDrag)) return;
      // Keeps a mouse drag from selecting text.
      if (event.pointerType === 'mouse') event.preventDefault();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null, pending: { x: 0, y: 0 }, samples: [] };
    };

    const handlePointerMove = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      let dx = event.clientX - drag.x;
      let dy = event.clientY - drag.y;
      Object.assign(drag, { x: event.clientX, y: event.clientY });

      if (!drag.axis) {
        drag.pending.x += dx;
        drag.pending.y += dy;
        if (Math.max(Math.abs(drag.pending.x), Math.abs(drag.pending.y)) < AXIS_LOCK) return;
        ({ x: dx, y: dy } = drag.pending);
        const { x, y } = cam.current;
        const dominant = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        const axis = editingRef.current || x !== 0 ? 'x' : y !== 0 ? 'y' : dominant;
        const slot = restingRef.current;
        // On a page, drags along its way home move the board. A page that scrolls sideways scrolls with sideways drags;
        // one that scrolls up and down scrolls with those, until it's scrolled all the way toward home and the drag
        // pulls further that way. (A finger scrolls natively; a mouse drag scrolls it here.)
        const page = slot && slot !== 'home' ? latest.current[slot] : null;
        const scrolls =
          page?.scroll === dominant && (dominant === 'x' || !(atHomeEdge(slot) && pullsHome(slot, dy)));
        if (page && (scrolls ? event.pointerType === 'touch' : dominant !== axis)) {
          drag = null;
          return;
        }
        if (scrolls) drag.scrolling = dominant;
        drag.axis = scrolls ? dominant : axis;
        // From here the drag is ours, and the click at its end lands on the board rather than what was pressed.
        root.setPointerCapture(drag.id);
      }

      if (drag.scrolling) {
        const slot = restingRef.current;
        const el = scrollerOf(slot);
        if (!el) return;
        const property = SCROLL_PROPERTY[drag.scrolling];
        el[property] -= drag.scrolling === 'x' ? dx : dy;
        // Scrolled all the way up or down and still pulling toward home: the rest of the drag slides the board.
        if (drag.scrolling === 'y' && atHomeEdge(slot) && pullsHome(slot, dy)) {
          drag.scrolling = null;
          drag.samples = [];
        } else addSample(event.timeStamp, el[property]);
        return;
      }

      const { x, y } = cam.current;
      const has = latest.current;
      if (drag.axis === 'x') {
        let next = snap(clamp(x - dx / window.innerWidth));
        if ((next > 0 && !has.right) || (next < 0 && !has.left)) next = 0;
        setCamera(next, 0);
      } else {
        let next = snap(clamp(y - dy / window.innerHeight));
        if ((next > 0 && !has.down) || (next < 0 && !has.up)) next = 0;
        setCamera(0, next);
      }
      addSample(event.timeStamp, cam.current[drag.axis]);
    };

    const handlePointerUp = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { axis, samples, scrolling } = drag;
      drag = null;
      if (!axis) return;
      const speed = speedOf(samples, event.timeStamp);
      if (scrolling) {
        const el = scrollerOf(restingRef.current);
        if (el && event.type !== 'pointercancel' && speed) glideScroll(el, scrolling, speed);
        return;
      }
      if (event.type !== 'pointercancel' && Math.abs(speed) >= MIN_GLIDE_SPEED && Math.abs(cam.current[axis]) < 1) {
        glide(axis, speed);
      } else settle();
    };

    // A vertically scrolling page scrolled all the way toward home: pulling toward home drags the board instead of
    // scrolling (or pull-to-refresh), which the browser only allows if the first move is cancelled.
    const handleTouchStart = (event) => {
      touchStartY = event.touches.length === 1 ? event.touches[0].clientY : null;
    };
    const handleTouchMove = (event) => {
      const slot = restingRef.current;
      if (touchStartY === null || !slot || latest.current[slot]?.scroll !== 'y') return;
      const movingDown = event.touches[0].clientY > touchStartY;
      const towardHome = slot === 'up' ? !movingDown : movingDown;
      if (event.cancelable && towardHome && atHomeEdge(slot)) event.preventDefault();
      touchStartY = null;
    };

    root.addEventListener('pointerdown', handlePointerDown);
    root.addEventListener('pointermove', handlePointerMove);
    root.addEventListener('pointerup', handlePointerUp);
    root.addEventListener('pointercancel', handlePointerUp);
    root.addEventListener('touchstart', handleTouchStart, { passive: true });
    root.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('resize', applyPose);
    return () => {
      window.removeEventListener('resize', applyPose);
      root.removeEventListener('pointerdown', handlePointerDown);
      root.removeEventListener('pointermove', handlePointerMove);
      root.removeEventListener('pointerup', handlePointerUp);
      root.removeEventListener('pointercancel', handlePointerUp);
      root.removeEventListener('touchstart', handleTouchStart);
      root.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  // Pages over the background are see-through: they let presses through to it, except on their own controls (which
  // set pointer-events back on). A page that isn't fully in place can't be used at all.
  const seeThrough = (slot) => Boolean(background) && SLOTS[slot][1] === 0;
  const wrapperProps = (slot) => ({
    ref: (el) => {
      wrappers.current[slot] = el;
    },
    className: `page-board__page absolute inset-0 ${slot !== 'home' && pages[slot].scroll === 'y' ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden'}`,
    style: {
      pointerEvents: resting === slot && !seeThrough(slot) ? undefined : 'none',
      touchAction: resting === slot && slot !== 'home' ? (TOUCH_ACTION[pages[slot].scroll] ?? 'none') : undefined,
    },
    'aria-hidden': resting === slot ? undefined : true,
    inert: resting === slot ? undefined : '',
  });

  const editable = onRow && (resting !== 'home' || homeIdle);

  return (
    // Desk brown behind everything, so nothing light shows while the desk fades in.
    <div ref={rootRef} className="page-board fixed inset-0 overflow-hidden bg-[#6b4a33]" style={{ touchAction: 'none' }}>
      {background && (
        <div ref={backgroundRef} className="page-board__background absolute top-0 h-full" style={{ left: '-100%', width: '300%' }}>
          {background({ toDesk, cameraX: () => cam.current.x, editable, setEditing })}
        </div>
      )}
      <div {...wrapperProps('home')}>{home({ setNavigable, goTo, editing })}</div>
      {Object.keys(pages)
        .filter((slot) => visible.split(' ').includes(slot))
        .map((slot) => (
          <div key={slot} {...wrapperProps(slot)}>
            {pages[slot].render(goHome)}
          </div>
        ))}
    </div>
  );
}
