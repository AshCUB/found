import { Fragment, useState } from 'react';
import { STICKY_NOTE_ID, STICKY_NOTE_SIZE, decorationSize, findDeskDecoration, findDeskMaterial } from '../../data/deskDecor';
import { romerImage, stickyNoteImage } from '../../data/romer';
import './DeskScene.css';

const loadImage = (src) => {
  const img = new Image();
  img.src = src;
  return img.decode();
};

// Treated like a decoration by renderDecoration (it can be moved and turned, but not taken off).
export const STICKY_NOTE = { id: STICKY_NOTE_ID, name: "Romer's sticky note", size: STICKY_NOTE_SIZE };

// Loads a desk's images ahead of showing it, so it appears all at once. Never rejects: missing images are skipped.
export function preloadDesk({ materialId, decorations, note }) {
  const srcs = [
    findDeskMaterial(materialId)?.image,
    ...decorations.map((placed) => findDeskDecoration(placed.id)?.image),
    note && stickyNoteImage(note.color),
    note && romerImage(note.outfit),
  ];
  return Promise.allSettled(srcs.filter(Boolean).map(loadImage));
}

// Where a desk position (x in screens from home's left edge) sits across a desk box spanning `span` screens.
export const deskLeft = (x, [start, end]) => `${((x - start) / (end - start)) * 100}%`;

// A desk: the material photo filling the box, with decorations placed on it. The box spans `span` screens ([from, to]
// in screens from home's left edge; one screen by default): each screen gets the photo, mirrored on every other
// screen so they join without a seam. Decorations are sized relative to a screen's shorter side, so the same desk
// looks the same in any box (the Desk tab's preview and the desk running under the home page and the pages beside it).
// `setup` must be normalized (see normalizeDeskSetup). `renderDecoration(placed, decoration, image, props)` can wrap
// each decoration (e.g. to make it draggable); it must spread `props` (position and size) onto its outer element.
export default function DeskScene({ setup, span = [0, 1], className = '', style, deskRef, renderDecoration, children, ...props }) {
  const [brokenImages, setBrokenImages] = useState(() => new Set());
  const markBroken = (src) => setBrokenImages((broken) => new Set(broken).add(src));
  const material = findDeskMaterial(setup.materialId);
  const { note } = setup;
  const screens = Array.from({ length: span[1] - span[0] }, (_, i) => span[0] + i);

  const placedProps = (placed, size) => ({
    className: 'desk-scene__decoration',
    style: {
      left: deskLeft(placed.x, span),
      top: `${placed.y * 100}%`,
      '--decoration-size': size,
      '--decoration-rotation': `${placed.r ?? 0}deg`,
    },
  });

  const renderPlaced = (placed, decoration, image, props) =>
    renderDecoration ? renderDecoration(placed, decoration, image, props) : <div {...props}>{image}</div>;

  return (
    <div ref={deskRef} className={`desk-scene ${className}`} style={{ ...style, '--desk-span': screens.length }} {...props}>
      {material &&
        !brokenImages.has(material.image) &&
        screens.map((screen) => (
          <img
            key={screen}
            className={`desk-scene__material${screen % 2 ? ' is-mirrored' : ''}`}
            style={{ left: deskLeft(screen, span), width: `${100 / screens.length}%` }}
            src={material.image}
            alt=""
            draggable="false"
            onError={() => markBroken(material.image)}
          />
        ))}
      {note &&
        renderPlaced(
          { ...note, id: STICKY_NOTE_ID },
          STICKY_NOTE,
          <span className="desk-scene__sticky-note">
            <img src={stickyNoteImage(note.color)} alt="" draggable="false" />
            <img className="desk-scene__romer" src={romerImage(note.outfit)} alt="Romer" draggable="false" />
          </span>,
          placedProps(note, STICKY_NOTE_SIZE)
        )}
      {setup.decorations.map((placed) => {
        const decoration = findDeskDecoration(placed.id);
        if (!decoration || brokenImages.has(decoration.image)) return null;
        const image = (
          <img src={decoration.image} alt="" draggable="false" onError={() => markBroken(decoration.image)} />
        );
        return <Fragment key={placed.id}>{renderPlaced(placed, decoration, image, placedProps(placed, decorationSize(decoration)))}</Fragment>;
      })}
      {children}
    </div>
  );
}
