import { useState, useMemo } from 'react';
import { focusLists, visibleFocusLists } from '../data/focusLists';
import { useSignedPhotoUrls } from '../hooks/useSignedPhotoUrls';
import { formatDayLabel } from '../utils/date';
import FindDetail, { PhotoIcon } from './FindDetail';
import ItemImage from './ItemImage';
import ProgressBar from './ProgressBar';

// Testing only: shows the image and name of finds that haven't been found yet. Set to false before release.
const REVEAL_UNFOUND_FINDS = true;

const CORK_BOARD_BACKGROUND = {
  backgroundColor: '#c98c52',
  backgroundImage: "url('images/pin-board-pattern.webp')",
  backgroundRepeat: 'repeat',
  backgroundSize: '420px 420px',
};

const POLAROID_FRAMES = [
  {
    src: 'images/list-frames/polaroid-blue-pin.webp',
    tack: 'images/list-frames/polaroid-blue-pin-tack.webp',
    aspectRatio: '700 / 916',
    photo: { left: 6.64, top: 13.97, width: 86.96, height: 66.79 },
    labelTop: 86,
  },
  {
    src: 'images/list-frames/polaroid-red-pin.webp',
    tack: 'images/list-frames/polaroid-red-pin-tack.webp',
    aspectRatio: '700 / 906',
    photo: { left: 5.91, top: 12.5, width: 83.29, height: 66.27 },
    labelTop: 85,
  },
];

const CARD_ROTATIONS = [-1.8, 1.3, -0.9, 1.7];

// Limits a layer to the frame image's opaque pixels, so a tint covers the frame but not the photo window.
const frameMask = (src) => {
  const mask = `url('${src}') center / 100% 100% no-repeat`;
  return { mask, WebkitMask: mask };
};

const byNewest = (a, b) => new Date(b.date) - new Date(a.date);

export default function ListPage({
  subscribedListIds,
  initialListId,
  captures,
  onCaptureItem,
  onUpdateNote,
  onDelete,
  onAddList,
  onClose,
}) {
  // Lists the user has found things on stay here after they're removed, so every find can still be seen.
  const listIds = [
    ...subscribedListIds,
    ...visibleFocusLists
      .filter((l) => !subscribedListIds.includes(l.id) && captures.some((c) => c.listId === l.id))
      .map((l) => l.id),
  ];
  const [selectedListId, setSelectedListId] = useState(() =>
    listIds.includes(initialListId) ? initialListId : listIds[0] || null
  );
  const [viewing, setViewing] = useState(null);

  const list = focusLists.find((l) => l.id === selectedListId);
  // This list's finds in the order the items appear, newest first for items found more than once.
  const listCaptures = useMemo(() => {
    const order = new Map(list?.items.map((item, i) => [item.id, i]));
    return captures
      .filter((c) => c.listId === selectedListId && order.has(c.itemId))
      .sort((a, b) => order.get(a.itemId) - order.get(b.itemId) || byNewest(a, b));
  }, [captures, selectedListId, list]);
  const photos = useSignedPhotoUrls(listCaptures.map((c) => c.thumbPath).filter(Boolean));

  // Kept in range when the open find is deleted; closes once nothing is left.
  const viewingIndex = viewing === null ? -1 : Math.min(viewing, listCaptures.length - 1);

  if (!selectedListId) {
    return (
      <div className="min-h-screen p-lg animate-fade-in text-center" style={CORK_BOARD_BACKGROUND}>
        <button
          onClick={onClose}
          className="font-buttons text-sm text-dark-grey hover:text-green transition-colors mb-lg"
        >
          ← Back
        </button>
        <div className="bg-white p-lg rounded-lg text-center shadow-sm max-w-md mx-auto">
          <p className="font-body text-sm text-dark-grey mb-md">
            No lists yet. Add one to start finding.
          </p>
          <button
            onClick={onAddList}
            className="font-buttons text-sm bg-green text-white px-lg py-md rounded-full hover:opacity-90 transition-opacity"
          >
            Add a list
          </button>
        </div>
      </div>
    );
  }

  const found = new Set(listCaptures.map((c) => c.itemId)).size;
  const total = list?.items.length ?? 0;
  const complete = total > 0 && found >= total;
  const canAddList = visibleFocusLists.some((l) => !subscribedListIds.includes(l.id));

  const selectList = (listId) => {
    setViewing(null);
    setSelectedListId(listId);
  };

  return (
    <div className="min-h-screen animate-fade-in pb-3xl" style={CORK_BOARD_BACKGROUND}>
      {/* Header */}
      <div className="p-lg pb-md max-w-7xl mx-auto text-center">
        <button
          onClick={onClose}
          className="font-buttons text-sm text-dark-grey hover:text-green transition-colors mb-lg"
        >
          ← Back
        </button>

        {/* List Selector */}
        {(listIds.length > 1 || canAddList) && (
          <div className="flex flex-wrap justify-center gap-xs pb-md">
            {listIds.length > 1 && listIds.map((listId) => {
              const l = focusLists.find((list) => list.id === listId);
              return (
                <button
                  key={listId}
                  onClick={() => selectList(listId)}
                  aria-pressed={selectedListId === listId}
                  className={`font-buttons text-sm px-md py-sm rounded-full whitespace-nowrap transition-colors border-2 ${
                    selectedListId === listId
                      ? 'bg-green text-white border-green'
                      : 'bg-white text-dark-grey border-transparent hover:border-green'
                  }`}
                >
                  {l?.name}
                </button>
              );
            })}
            {canAddList && (
              <button
                onClick={onAddList}
                className="font-buttons text-sm px-md py-sm rounded-full whitespace-nowrap transition-colors border-2 border-dashed border-green text-green bg-white hover:bg-green hover:text-white"
              >
                + Add list
              </button>
            )}
          </div>
        )}
      </div>

      {/* List Content */}
      <div className="px-lg max-w-7xl mx-auto">
        <div className="relative mx-auto mb-lg max-w-md p-lg pt-xl text-center" style={{ transform: 'rotate(-0.5deg)' }}>
          <img
            src="images/paper-backdrop.webp"
            alt=""
            aria-hidden="true"
            draggable="false"
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill drop-shadow-md"
          />
          <div aria-hidden="true" className="absolute left-1/2 top-sm z-10 h-3 w-3 -translate-x-1/2 rounded-full bg-green shadow-sm" />
          <div className="relative z-10">
            <h1 className="font-primary text-3xl text-green mb-xs">
              {list?.name}
            </h1>
            {list?.description && (
              <p className="font-body text-sm text-dark-grey mb-md">{list.description}</p>
            )}
            <div className="flex items-center justify-center gap-md">
              <ProgressBar value={found} total={total} label={`${list?.name} progress`} className="h-sm max-w-[180px]" />
              <p className="font-body text-xs text-dark-grey whitespace-nowrap">
                {found} of {total} found
              </p>
            </div>
            {complete && (
              <p className="font-buttons text-sm text-green mt-md">
                You've found everything on this list.
              </p>
            )}
          </div>
        </div>

        {/* Warning for Wildflowers and Animals */}
        {list?.warning && (
          <div className="mx-auto max-w-md bg-white p-md rounded-lg mb-lg shadow-sm text-center">
            <p className="font-body text-xs text-dark-grey italic">
              {list.warning}
            </p>
          </div>
        )}

        {/* Items Grid */}
        <div className="grid grid-cols-2 gap-lg md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {list?.items.map((item, index) => {
            const captureIndex = listCaptures.findIndex((c) => c.itemId === item.id);
            return (
              <PolaroidCard
                key={item.id}
                item={item}
                index={index}
                capture={listCaptures[captureIndex]}
                photos={photos}
                revealUnfound={REVEAL_UNFOUND_FINDS}
                onClick={() => (captureIndex >= 0 ? setViewing(captureIndex) : onCaptureItem(selectedListId, item))}
              />
            );
          })}
        </div>
      </div>

      {viewingIndex >= 0 && (
        <FindDetail
          captures={listCaptures}
          index={viewingIndex}
          onNavigate={setViewing}
          onClose={() => setViewing(null)}
          backLabel={list?.name}
          thumbUrls={photos.urls}
          onUpdateNote={onUpdateNote}
          onDelete={onDelete}
        />
      )}
    </div>
  );
}

// The user's own photo of a found item; the list's picture when it was found without one.
function FoundPhoto({ capture, item, photos }) {
  if (!capture.thumbPath) return <ItemImage src={item.image} alt={item.name} fitPadding="p-xs" className="h-full w-full" />;
  const url = photos.urls[capture.thumbPath];
  if (url) return <img src={url} alt={item.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />;
  return (
    <div className={`flex h-full w-full items-center justify-center bg-white ${photos.failed ? '' : 'animate-pulse'}`}>
      {photos.failed && <PhotoIcon />}
    </div>
  );
}

function PolaroidCard({ item, index, capture, photos, revealUnfound, onClick }) {
  const frame = POLAROID_FRAMES[index % POLAROID_FRAMES.length];
  const rotation = CARD_ROTATIONS[index % CARD_ROTATIONS.length];
  const isCaptured = !!capture;
  const visible = isCaptured || revealUnfound;

  const card = (
    <div
      className="relative w-full select-none"
      style={{ aspectRatio: frame.aspectRatio, transform: `rotate(${rotation}deg)` }}
    >
      <div
        className="absolute overflow-hidden"
        style={{
          left: `${frame.photo.left}%`,
          top: `${frame.photo.top}%`,
          width: `${frame.photo.width}%`,
          height: `${frame.photo.height}%`,
        }}
      >
        {isCaptured ? (
          <FoundPhoto capture={capture} item={item} photos={photos} />
        ) : visible ? (
          <ItemImage src={item.image} alt={item.name} fitPadding="p-xs" className="h-full w-full" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-green/10">
            <span className="font-body text-xl text-dark-grey">?</span>
          </div>
        )}
      </div>
      <img
        src={frame.src}
        alt=""
        aria-hidden="true"
        draggable="false"
        className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none object-fill"
      />
      {isCaptured && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-green"
            style={frameMask(frame.src)}
          />
          <img
            src={frame.tack}
            alt=""
            aria-hidden="true"
            draggable="false"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none object-fill"
          />
        </>
      )}
      {visible && (
        <p
          className={`absolute z-20 m-0 overflow-hidden text-ellipsis whitespace-nowrap text-center font-body text-[11px] leading-tight ${
            isCaptured ? 'text-white' : 'text-dark-grey'
          }`}
          style={{ left: '11%', top: `${frame.labelTop}%`, width: '78%' }}
        >
          {item.name}
          {isCaptured && <span className="block text-[10px] text-white/80">found {formatDayLabel(capture.date)}</span>}
        </p>
      )}
    </div>
  );

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isCaptured ? `View your find of ${item.name}` : revealUnfound ? `Capture ${item.name}` : 'Undiscovered item'}
      className="block w-full cursor-pointer appearance-none border-0 bg-transparent p-0 text-left transition-transform duration-200 hover:scale-[1.03] focus:outline-none focus-visible:ring-4 focus-visible:ring-green/50"
    >
      {card}
    </button>
  );
}
