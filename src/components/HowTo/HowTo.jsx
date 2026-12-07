import { useEffect, useRef, useState } from 'react';
import { romerImage, stickyNoteImage } from '../../data/romer';
import './HowTo.css';

// Whether the user has been through the guide on this device (it opens by itself until they have).
const seenKey = (userId) => `found_howto_seen:${userId}`;
export const hasSeenHowTo = (userId) => {
  try {
    return localStorage.getItem(seenKey(userId)) === '1';
  } catch {
    return true;
  }
};
export const markHowToSeen = (userId) => {
  try {
    localStorage.setItem(seenKey(userId), '1');
  } catch {
    // Private mode etc.: the guide just shows again next time.
  }
};

const STEPS = [
  {
    title: "hi, i'm romer!",
    text: "welcome to found. every day you get a few little things to go out and find. i'll show you around.",
  },
  {
    title: 'your envelope',
    text: "each day, today's finds arrive in the envelope on your desk. tap it to open it and pull out a card.",
  },
  {
    title: 'capture or save',
    text: "drag the card right to capture it: snap a photo of what you found. drag it left to save it for later and see the next one.",
  },
  {
    title: 'getting around',
    text: 'press and drag your desk to move between pages. drag down for your lists, up for the shop, left for your profile and right for your streak. drag back to come home.',
  },
  {
    title: 'your lists',
    text: "your lists are pinned up above your desk. tap anything on them to find it any time. once you do, your photo goes up in its frame.",
  },
  {
    title: 'points and the shop',
    text: 'every find earns you a point. spend them in the shop on things to put on your desk.',
  },
  {
    title: 'your desk',
    text: "tap the pencil in the corner to arrange your desk. put things anywhere, even next to your streak or profile. you can change my sticky note's color and my outfit there too.",
  },
  {
    title: "that's it!",
    text: "you can come back to this from the \"how to\" link at the top of your desk. now go find something!",
  },
];

const SWIPE_DISTANCE = 50;

// The walkthrough: Romer, on the user's own sticky note and in today's outfit, explains the app one step at a time.
// `note` is the desk's normalized note ({ color, outfit }); `onClose` is called on finishing or skipping.
export default function HowTo({ note, onClose }) {
  const [step, setStep] = useState(0);
  const swipeRef = useRef(null);
  const dialogRef = useRef(null);
  const last = step === STEPS.length - 1;

  const go = (next) => setStep(Math.max(0, Math.min(STEPS.length - 1, next)));

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') setStep((s) => Math.min(STEPS.length - 1, s + 1));
      else if (event.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const swipeHandlers = {
    onPointerDown: (event) => {
      swipeRef.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: (event) => {
      const start = swipeRef.current;
      swipeRef.current = null;
      if (!start) return;
      const dx = event.clientX - start.x;
      if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(event.clientY - start.y)) go(step + (dx < 0 ? 1 : -1));
    },
    onPointerCancel: () => {
      swipeRef.current = null;
    },
  };

  const { title, text } = STEPS[step];

  return (
    <div
      ref={dialogRef}
      className="how-to"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-title"
      tabIndex={-1}
      {...swipeHandlers}
    >
      <button type="button" className="how-to__skip font-buttons" onClick={onClose}>
        {last ? 'close' : 'skip'}
      </button>

      <div className="how-to__body">
        <div className="how-to__note" aria-hidden="true">
          <img src={stickyNoteImage(note.color)} alt="" draggable="false" />
          {/* Re-mounted each step, so Romer gives a little wiggle as he starts talking again (a full spin at the end). */}
          <img
            key={step}
            className={`how-to__romer${last ? ' is-spinning' : ''}`}
            src={romerImage(note.outfit)}
            alt=""
            draggable="false"
          />
        </div>

        <div className="how-to__bubble" aria-live="polite">
          <h2 id="how-to-title" className="font-primary how-to__title">{title}</h2>
          <p className="font-body how-to__text">{text}</p>
        </div>

        <div className="how-to__dots" aria-label={`step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((s, index) => (
            <button
              key={s.title}
              type="button"
              className={`how-to__dot${index === step ? ' is-current' : ''}`}
              aria-label={`step ${index + 1}`}
              aria-current={index === step ? 'step' : undefined}
              onClick={() => go(index)}
            />
          ))}
        </div>

        <div className="how-to__controls">
          <button
            type="button"
            className="how-to__button how-to__button--back font-buttons"
            onClick={() => go(step - 1)}
            style={{ visibility: step === 0 ? 'hidden' : 'visible' }}
          >
            back
          </button>
          <button
            type="button"
            className="how-to__button font-buttons"
            onClick={() => (last ? onClose() : go(step + 1))}
          >
            {last ? "let's go" : 'next'}
          </button>
        </div>
      </div>
    </div>
  );
}
