import { useState } from 'react';
import { focusLists, visibleFocusLists } from '../data/focusLists';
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
    aspectRatio: '700 / 916',
    photo: { left: 6.64, top: 13.97, width: 86.96, height: 66.79 },
    labelTop: 86,
  },
  {
    src: 'images/list-frames/polaroid-red-pin.webp',
    aspectRatio: '700 / 906',
    photo: { left: 5.91, top: 12.5, width: 83.29, height: 66.27 },
    labelTop: 85,
  },
];

const CARD_ROTATIONS = [-1.8, 1.3, -0.9, 1.7];

export default function ListPage({
  subscribedListIds,
  initialListId,
  listProgress,
  capturedItemIdsByList,
  onCaptureItem,
  onAddList,
  onClose,
}) {
  const [selectedListId, setSelectedListId] = useState(() =>
    subscribedListIds.includes(initialListId) ? initialListId : subscribedListIds[0] || null
  );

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

  const list = focusLists.find((l) => l.id === selectedListId);
  const capturedItemIds = capturedItemIdsByList[selectedListId] || [];
  const { found = 0, total = list?.items.length ?? 0 } = listProgress.find((p) => p.listId === selectedListId) ?? {};
  const complete = total > 0 && found >= total;
  const canAddList = visibleFocusLists.some((l) => !subscribedListIds.includes(l.id));

  const handleItemClick = (item) => {
    if (!capturedItemIds.includes(item.id)) {
      onCaptureItem(selectedListId, item);
    }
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
        {(subscribedListIds.length > 1 || canAddList) && (
          <div className="flex flex-wrap justify-center gap-xs pb-md">
            {subscribedListIds.length > 1 && subscribedListIds.map((listId) => {
              const l = focusLists.find((list) => list.id === listId);
              return (
                <button
                  key={listId}
                  onClick={() => setSelectedListId(listId)}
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
          {list?.items.map((item, index) => (
            <PolaroidCard
              key={item.id}
              item={item}
              index={index}
              isCaptured={capturedItemIds.includes(item.id)}
              revealUnfound={REVEAL_UNFOUND_FINDS}
              onCapture={() => handleItemClick(item)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function PolaroidCard({ item, index, isCaptured, revealUnfound, onCapture }) {
  const frame = POLAROID_FRAMES[index % POLAROID_FRAMES.length];
  const rotation = CARD_ROTATIONS[index % CARD_ROTATIONS.length];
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
        {visible ? (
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
      {visible && (
        <p
          className="absolute z-20 m-0 overflow-hidden text-ellipsis whitespace-nowrap text-center font-body text-[11px] leading-tight text-dark-grey"
          style={{ left: '11%', top: `${frame.labelTop}%`, width: '78%' }}
        >
          {item.name}
        </p>
      )}
    </div>
  );

  if (isCaptured) {
    return <div>{card}</div>;
  }

  return (
    <button
      type="button"
      onClick={onCapture}
      aria-label={revealUnfound ? `Capture ${item.name}` : 'Undiscovered item'}
      className="block w-full cursor-pointer appearance-none border-0 bg-transparent p-0 text-left transition-transform duration-200 hover:scale-[1.03] focus:outline-none focus-visible:ring-4 focus-visible:ring-green/50"
    >
      {card}
    </button>
  );
}
