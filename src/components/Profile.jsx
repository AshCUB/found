import { useEffect, useState } from 'react';
import { getAccount } from '../auth/session';

// Measured on images/legal-pad.webp (1000 x 1478): the first ruled line and the spacing between lines, as shares of
// the pad's width (cqw), and where the writing starts, just right of the red margin.
const PAD_ASPECT = 1000 / 1478;
const FIRST_LINE = 24;
const LINE_SPACING = 4.845;
const TEXT_LEFT = '19%';
const TEXT_RIGHT = '6%';

const cqw = (value) => `${value.toFixed(3)}cqw`;

// Something written on ruled line `line` (0 = the first line), sitting on it. `lines` is how many lines tall it is.
function OnLine({ line, lines = 1, className = '', children }) {
  return (
    <div
      className={`absolute flex items-end ${className}`}
      style={{
        left: TEXT_LEFT,
        right: TEXT_RIGHT,
        top: cqw(FIRST_LINE + (line - lines) * LINE_SPACING),
        height: cqw(lines * LINE_SPACING),
      }}
    >
      {children}
    </div>
  );
}

// The profile, written on a legal pad lying on the user's desk: the page is see-through, over the desk that runs under
// the home row of pages (see DeskStrip), and only the pad takes presses.
export default function Profile({ totalFinds, points, onSignOut }) {
  const [account, setAccount] = useState(null);

  useEffect(() => {
    let active = true;
    getAccount()
      .then((value) => active && setAccount(value))
      .catch(() => active && setAccount({ name: null, email: null, guest: false }));
    return () => {
      active = false;
    };
  }, []);

  const balance = points ? points.earned - points.spent : 0;
  const details = [
    { label: 'NAME', value: account?.name ?? '—' },
    { label: 'EMAIL', value: account?.guest ? 'guest account' : account?.email ?? '—' },
    { label: 'FINDS', value: totalFinds },
    { label: 'POINTS', value: balance },
  ];

  return (
    <div className="pointer-events-none relative min-h-screen overflow-hidden pb-lg">
      <div className="relative z-10 flex min-h-screen flex-col items-center px-lg py-lg">
        <div className="flex w-full flex-1 items-center justify-center">
          <div
            className="pointer-events-auto relative w-full"
            style={{
              aspectRatio: `${PAD_ASPECT}`,
              maxWidth: `min(520px, calc((100svh - 120px) * ${PAD_ASPECT}))`,
              containerType: 'inline-size',
            }}
            data-desk-blocker
          >
            <img
              src="images/legal-pad.webp"
              alt=""
              aria-hidden="true"
              draggable="false"
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill drop-shadow-xl"
            />

            <div className="absolute inset-0 text-[#111111]">
              <OnLine line={1} lines={2}>
                <h1 className="font-primary m-0 text-black" style={{ fontSize: '8cqw', lineHeight: 1, marginBottom: '-0.8cqw' }}>
                  PROFILE
                </h1>
              </OnLine>

              {details.map(({ label, value }, index) => (
                <OnLine key={label} line={3 + index * 2} className="justify-between gap-sm">
                  <p className="font-body m-0 tracking-wide" style={{ fontSize: '3cqw', lineHeight: 1 }}>{label}</p>
                  <p className="font-body m-0 min-w-0 truncate" style={{ fontSize: '3cqw', lineHeight: 1 }}>
                    {account ? value : '…'}
                  </p>
                </OnLine>
              ))}

              <OnLine line={13} lines={2}>
                <button
                  onClick={onSignOut}
                  className="font-buttons w-full border-2 border-black bg-transparent text-black uppercase hover:bg-black/5 transition-colors"
                  style={{ fontSize: '3.2cqw', height: '100%' }}
                >
                  Sign out
                </button>
              </OnLine>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
