import React from 'react';

/**
 * PaperBackground
 *
 * The page is one sheet of warm paper under a north window. Two very light
 * washes give it a direction to fall off in, a hairline marks the top edge,
 * and the grain lives in global.css. Nothing moves, nothing glows. The wash
 * colors are variables in global.css, so night falls on the sheet too.
 */
const PaperBackground = () => (
  <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
    <div
      className="absolute inset-0"
      style={{
        background:
          'linear-gradient(180deg, var(--wash-a) 0%, var(--wash-b) 38%, var(--wash-c) 72%, var(--wash-d) 100%)',
      }}
    />
    {/* daylight falling from the top of the sheet */}
    <div
      className="absolute inset-x-0 top-0 h-[70vh]"
      style={{
        background:
          'radial-gradient(110% 100% at 50% 0%, var(--daylight) 0%, rgba(255, 252, 243, 0) 68%)',
      }}
    />
    <div
      className="absolute inset-x-0 top-0 h-px"
      style={{ background: 'var(--sheet-hairline)' }}
    />
  </div>
);

export default PaperBackground;
