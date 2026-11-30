import { useMemo } from 'react';
import { fromDateKey } from '../utils/date';
import { normalizeDeskSetup } from '../data/deskDecor';
import { DeskScene } from './DeskDecor';

const LINE_HEIGHT = '4.333cqw';
const HAND_DRAWN_CIRCLE = {
  borderRadius: '48% 52% 45% 55% / 55% 48% 52% 45%',
};

const STAT_ROTATIONS = [-0.7, 0.5, -0.3];
const DAY_ROTATIONS = [-2, 1.5, -1, 2, -1.5, 1, -0.5];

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
    return fromDateKey(dateStr).toLocaleDateString('en-US', { weekday: 'short' });
  };

  const getDayNumber = (dateStr) => {
    return fromDateKey(dateStr).getDate();
  };

  const dayClass = (day) => {
    if (day.completed) return 'border-2 border-green bg-green/80 text-white';
    if (day.saved) return 'border-2 border-dashed border-green bg-transparent text-green';
    if (day.isToday) return 'border-2 border-green bg-white/40 text-black';
    return 'border border-dark-grey/30 bg-transparent text-dark-grey';
  };

  const stats = [
    { label: 'Current', value: streakData.currentStreak, unit: streakData.currentStreak === 1 ? 'day' : 'days' },
    { label: 'Longest', value: streakData.longestStreak, unit: streakData.longestStreak === 1 ? 'day' : 'days' },
    { label: 'Total', value: totalFinds, unit: totalFinds === 1 ? 'find' : 'finds' },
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
            style={{ aspectRatio: '900 / 1172', maxWidth: '560px', transform: 'rotate(-1deg)', containerType: 'inline-size' }}
          >
            <img
              src="images/streak-notebook.webp"
              alt=""
              aria-hidden="true"
              draggable="false"
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill drop-shadow-xl"
            />

            <div
              className="absolute text-[#24364f]"
              style={{ left: '13%', top: '10.8%', width: '69.5%', lineHeight: LINE_HEIGHT }}
            >
              <h1
                className="font-primary m-0"
                style={{ fontSize: '4cqw', lineHeight: LINE_HEIGHT, transform: 'rotate(-1deg)' }}
              >
                <span className="block">Streak</span>
                <span className="block">notes</span>
              </h1>

              <div aria-hidden="true" style={{ height: LINE_HEIGHT }} />

              {/* Streak Stats */}
              <div>
                {stats.map((stat, index) => (
                  <div
                    key={stat.label}
                    className="flex items-baseline justify-between gap-sm"
                    style={{ lineHeight: LINE_HEIGHT, marginBottom: LINE_HEIGHT, transform: `rotate(${STAT_ROTATIONS[index % STAT_ROTATIONS.length]}deg)` }}
                  >
                    <p className="font-body m-0 uppercase tracking-widest" style={{ fontSize: '2.7cqw' }}>{stat.label}</p>
                    <p className="m-0">
                      <span className="font-primary leading-none text-green" style={{ fontSize: '3.4cqw' }}>{stat.value}</span>{' '}
                      <span className="font-body" style={{ fontSize: '2.5cqw' }}>{stat.unit}</span>
                    </p>
                  </div>
                ))}
              </div>

              <div aria-hidden="true" style={{ height: LINE_HEIGHT }} />

              {/* Week View */}
              <div style={{ marginBottom: LINE_HEIGHT, transform: 'rotate(0.4deg)' }}>
                <h3 className="font-buttons m-0 text-black" style={{ fontSize: '2.9cqw', lineHeight: LINE_HEIGHT }}>This week</h3>
                <div className="grid grid-cols-7 gap-[2px]" style={{ lineHeight: LINE_HEIGHT }}>
                  {weekData.map((day) => (
                    <p key={day.date} className="font-body m-0 text-center text-dark-grey" style={{ fontSize: '2.2cqw' }}>
                      {getDayName(day.date)}
                    </p>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-[2px]" style={{ lineHeight: LINE_HEIGHT }}>
                  {weekData.map((day, index) => (
                    <div key={day.date} className="flex items-center justify-center">
                      <div
                        className={`flex items-center justify-center ${dayClass(day)}`}
                        style={{
                          ...HAND_DRAWN_CIRCLE,
                          width: '3.7cqw',
                          height: '3.7cqw',
                          transform: `rotate(${DAY_ROTATIONS[index % DAY_ROTATIONS.length]}deg)`,
                        }}
                        aria-label={`${getDayName(day.date)} ${getDayNumber(day.date)}${day.completed ? ', found' : day.saved ? ', saved' : ''}`}
                      >
                        <span className="font-body" style={{ fontSize: '2.2cqw' }} aria-hidden="true">
                          {getDayNumber(day.date)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div aria-hidden="true" style={{ height: LINE_HEIGHT }} />

              {/* Toggle Streak Display */}
              <div style={{ transform: 'rotate(-0.4deg)' }}>
                <div
                  className="flex items-center justify-between gap-sm"
                  style={{ lineHeight: LINE_HEIGHT }}
                >
                  <p id="show-streak-label" className="font-buttons m-0 min-w-0 flex-1 text-black" style={{ fontSize: '2.7cqw' }}>
                    Show streak on home
                  </p>
                  <input
                    type="checkbox"
                    checked={showStreak}
                    onChange={handleCheckboxChange}
                    aria-labelledby="show-streak-label"
                    className="h-4 w-4 flex-shrink-0 cursor-pointer accent-green"
                  />
                </div>
                <p className="font-body m-0 text-dark-grey" style={{ fontSize: '2.3cqw', lineHeight: LINE_HEIGHT }}>
                  Hide it if it feels stressful
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
