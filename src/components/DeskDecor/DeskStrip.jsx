import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { DESK_SPAN, normalizeDeskSetup } from '../../data/deskDecor';
import DeskScene from './DeskScene';
import useDeskEditor from './useDeskEditor';

// The user's desk as one continuous surface under the home page and the pages beside it (see PageBoard's
// `background`), editable from anywhere along it: decorations can sit on home, on a page beside it, or between them.
// `board` is PageBoard's background API ({ toDesk, cameraX, onRow, editable, setEditing }).
export default function DeskStrip({ deskSetup, ownedDecor, onSave, board }) {
  const desk = useMemo(() => normalizeDeskSetup(deskSetup, ownedDecor), [deskSetup, ownedDecor]);
  const editor = useDeskEditor({ desk, ownedDecor, onSave, span: DESK_SPAN, toDesk: board.toDesk, cameraX: board.cameraX });
  const { setEditing } = board;

  useEffect(() => {
    setEditing(editor.editing);
  }, [editor.editing, setEditing]);

  // The editor is only for the desk, so it closes when sliding off to a page that isn't on it.
  useEffect(() => {
    if (!board.editable) editor.close();
  }, [board.editable]);

  return (
    <>
      <DeskScene setup={editor.setup} span={DESK_SPAN} className="desk-strip" renderDecoration={editor.renderDecoration} />
      <div className="desk-strip__scrim" />
      {/* Rendered at the top of the page, so the panel and pencil stay put while the desk moves under them. */}
      {board.editable && createPortal(editor.panel, document.body)}
    </>
  );
}
