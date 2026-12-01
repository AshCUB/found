import { Fragment, useMemo } from 'react';
import { fromDateKey } from '../utils/date';
import { normalizeDeskSetup } from '../data/deskDecor';
import { DeskScene } from './DeskDecor';

const LINE_SPACING = 4;
const ruledLineHeight = (count = 1) => `${(count * LINE_SPACING).toFixed(3)}cqw`;
const LINE_HEIGHT = ruledLineHeight(1);
const NOTEBOOK_LINES = Array.from({ length: 26 }, (_, index) => index + 1);

function BlankLines({ count }) {
  return <div aria-hidden="true" style={{ height: ruledLineHeight(count) }} />;
}

export default function Streak({
  streakData,
  totalFinds,
  showStreak,
  onToggleStreak,
  onClose,
  deskSetup,
  ownedDecor,
}) {
  // The setting updates right away and is rolled back by the app if saving fails.
  const handleCheckboxChange = (event) => onToggleStreak(event.target.checked);

  const desk = useMemo(() => normalizeDeskSetup(deskSetup, ownedDecor), [deskSetup, ownedDecor]);
  const weekData = streakData.weekData || [];

  const getDayName = (dateStr) => {
    return fromDateKey(dateStr).toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  };

  const getDayNumber = (dateStr) => {
    return fromDateKey(dateStr).getDate();
  };

  const dayClass = (day) => {
    if (day.completed) return 'border-2 border-black bg-green text-white';
    if (day.saved) return 'border-2 border-dashed border-green bg-[#f0eee9] text-green';
    if (day.isToday) return 'border-2 border-green bg-[#f0eee9] text-black';
    return 'border-2 border-black/70 bg-[#f0eee9] text-dark-grey';
  };

  const stats = [
    { label: 'CURRENT', value: streakData.currentStreak, unit: streakData.currentStreak === 1 ? 'DAY' : 'DAYS' },
    { label: 'LONGEST', value: streakData.longestStreak, unit: streakData.longestStreak === 1 ? 'DAY' : 'DAYS' },
    { label: 'TOTAL', value: totalFinds, unit: totalFinds === 1 ? 'FIND' : 'FINDS' },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden animate-fade-in pb-lg">
      <div className="absolute inset-0">
        <DeskScene setup={desk} className="h-full w-full" />
      </div>
      <div className="absolute inset-0 bg-black/10 pointer-events-none" />

      <div className="relative z-10 flex min-h-screen flex-col items-center px-lg py-lg">
        {/* Header */}
        <div className="w-full max-w-xl">
          <button
            onClick={onClose}
            className="font-buttons text-sm text-white hover:opacity-75 transition-opacity mb-lg drop-shadow-md"
          >
            ← Back
          </button>
        </div>

        <div className="flex w-full flex-1 items-center justify-center">
          <div
            className="relative w-full"
            style={{ aspectRatio: '900 / 1129', maxWidth: '560px', containerType: 'inline-size' }}
          >
            <img
              src="images/blank-notebook.webp"
              alt=""
              aria-hidden="true"
              draggable="false"
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill drop-shadow-xl"
            />

            <div
              className="absolute text-[#111111]"
              style={{ left: '13.5%', top: '7%', width: '73%', bottom: '8%' }}
            >
              <div className="absolute inset-0" aria-hidden="true">
                {NOTEBOOK_LINES.map((line) => (
                  <div
                    key={line}
                    className="absolute left-0 right-0"
                    style={{
                      top: ruledLineHeight(line),
                      borderTop: line === 1 || line === NOTEBOOK_LINES.length
                        ? '1px solid rgba(0, 0, 0, 0.28)'
                        : '1px dotted rgba(0, 0, 0, 0.3)',
                    }}
                  />
                ))}
              </div>

              <div className="relative">
                <div className="relative" style={{ height: ruledLineHeight(3) }}>
                  <h1
                    className="font-primary absolute bottom-0 m-0 text-black"
                    style={{ fontSize: '7cqw', lineHeight: LINE_HEIGHT, transform: 'translateY(1cqw)' }}
                  >
                    STREAK
                  </h1>
                </div>

                <BlankLines count={2} />

                {/* Streak Stats */}
                <div>
                  {stats.map((stat, index) => (
                    <Fragment key={stat.label}>
                      <div
                        className="flex items-baseline justify-between gap-sm"
                        style={{ height: LINE_HEIGHT, lineHeight: LINE_HEIGHT, transform: 'translateY(1cqw)' }}
                      >
                        <p className="font-body m-0 uppercase tracking-wide" style={{ fontSize: '2.8cqw' }}>{stat.label}</p>
                        <p className="font-body m-0 uppercase" style={{ fontSize: '2.8cqw' }}>
                          {stat.value} {stat.unit}
                        </p>
                      </div>
                      {index < stats.length - 1 && <BlankLines count={1} />}
                    </Fragment>
                  ))}
                </div>

                <BlankLines count={3} />

                {/* Week View */}
                <h3
                  className="font-buttons m-0 text-black"
                  style={{ height: LINE_HEIGHT, lineHeight: LINE_HEIGHT, fontSize: '2.9cqw', transform: 'translateY(1cqw)' }}
                >
                  THIS WEEK
                </h3>
                <BlankLines count={1} />
                <div className="grid grid-cols-7" style={{ height: ruledLineHeight(2), gap: '1cqw' }}>
                  {weekData.map((day) => (
                    <div
                      key={day.date}
                      className={`flex items-center justify-center ${dayClass(day)}`}
                      aria-label={`${getDayName(day.date)} ${getDayNumber(day.date)}${day.completed ? ', found' : day.saved ? ', saved' : ''}`}
                    >
                      <span className="font-body" style={{ fontSize: '2.2cqw' }} aria-hidden="true">
                        {getDayName(day.date)}
                      </span>
                    </div>
                  ))}
                </div>

                <BlankLines count={2} />

                {/* Toggle Streak Display */}
                <div style={{ height: ruledLineHeight(2) }} className="flex items-center">
                  <label
                    className="flex w-full cursor-pointer items-center justify-between gap-sm"
                    style={{ transform: 'translateY(-0.7cqw)' }}
                  >
                    <span className="font-buttons uppercase text-black" style={{ fontSize: '2.6cqw' }}>
                      Show streak on home page
                    </span>
                    <input
                      type="checkbox"
                      checked={showStreak}
                      onChange={handleCheckboxChange}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className="flex items-center justify-center border-2 border-black bg-[#f0eee9] text-black peer-focus-visible:ring-2 peer-focus-visible:ring-green"
                      style={{ width: '4.7cqw', height: '4.7cqw' }}
                    >
                      {showStreak && (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-full w-full"
                        >
                          <path d="M4.5 13.2l4.6 4.4L19.8 5.4" />
                        </svg>
                      )}
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
