import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import LaptopReveal from '../components/LaptopReveal';

/**
 * Hero
 *
 * The laptop opens as a cover: its stage starts pinned over the whole window,
 * so the display genuinely fills the screen while the lid comes up. Once the
 * lid is on its way the stage's box is eased down into the slot it keeps in
 * the hero — every frame against the live slot rect, because fonts and layout
 * can still move it mid-flight, and a snapshot would land the machine
 * somewhere the page has since left. The slot is reserved from the first paint
 * so nothing shifts when the stage lands.
 */

const SETTLE_MS = 2200;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const Hero = () => {
  const reduceMotion = useReducedMotion();
  const slotRef = useRef(null);
  const stageRef = useRef(null);
  const macRef = useRef(null);
  /* fullscreen from the very first paint — the closed machine must never be
     seen at its settled size. Small screens and reduced motion skip the
     intro and render the settled page straight away. */
  const [mode, setMode] = useState(() => {
    if (typeof window === 'undefined') return 'flow';
    const smallScreen = window.innerWidth < 768;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return smallScreen || reduced || !window.ResizeObserver ? 'done' : 'fullscreen';
  });
  const [box, setBox] = useState(() =>
    typeof window === 'undefined' ? null : { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }
  );

  useLayoutEffect(() => {
    if (mode !== 'fullscreen') return;
    window.scrollTo(0, 0);
    document.documentElement.dataset.reveal = 'pending';
    document.body.style.overflow = 'hidden';
  }, []);

  /* start the settle as soon as the lid is on its way, in parallel with it */
  useEffect(() => {
    if (mode !== 'fullscreen') return undefined;

    let raf = 0;
    const start = performance.now();
    const tick = () => {
      const el = macRef.current;
      const p = el && typeof el.progress === 'number' ? el.progress : 0;
      if (p >= 0.1 || performance.now() - start > 4200) {
        setMode('settling');
      } else {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  /* ease the box from fullscreen down into the slot, tracking the live rect */
  useEffect(() => {
    if (mode !== 'settling') return undefined;

    const stage = stageRef.current;
    const slot = slotRef.current;
    if (!stage || !slot) {
      finish();
      return undefined;
    }

    const from = stage.getBoundingClientRect();
    const t0 = performance.now();
    let raf = 0;

    const frame = (now) => {
      const t = Math.min(1, (now - t0) / SETTLE_MS);
      const k = easeInOut(t);
      const to = slot.getBoundingClientRect();
      const lerp = (a, b) => a + (b - a) * k;
      stage.style.left = `${lerp(from.left, to.left)}px`;
      stage.style.top = `${lerp(from.top, to.top)}px`;
      stage.style.width = `${lerp(from.width, to.width)}px`;
      stage.style.height = `${lerp(from.height, to.height)}px`;

      if (t >= 1) {
        /* land exactly where the flow will put it, then let go */
        stage.style.left = `${to.left}px`;
        stage.style.top = `${to.top}px`;
        stage.style.width = `${to.width}px`;
        stage.style.height = `${to.height}px`;
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const safety = setTimeout(finish, SETTLE_MS + 900);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(safety);
    };
  }, [mode]);

  const finish = () => {
    document.body.style.overflow = '';
    document.documentElement.dataset.reveal = 'done';
    window.dispatchEvent(new CustomEvent('reveal:settled'));
    setMode('done');
  };

  /* the loop's inline geometry is only safe to drop once the re-render has
     put the stage back in flow — clear it any earlier and the still-fixed
     element falls back to 100vw/100vh for a frame: one flash of the machine
     at fullscreen size right before it lands */
  useLayoutEffect(() => {
    if (mode !== 'done') return;
    const stage = stageRef.current;
    if (stage) {
      stage.style.left = '';
      stage.style.top = '';
      stage.style.width = '';
      stage.style.height = '';
    }
  }, [mode]);

  useEffect(() => () => { document.body.style.overflow = ''; }, []);

  const landed = mode === 'done';

  const rise = (extra = 0) =>
    reduceMotion
      ? { initial: false, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y: 18 },
          animate: landed ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 },
          transition: { duration: 0.7, delay: 0.05 + extra, ease: [0.22, 1, 0.36, 1] },
        };

  const stageClass = mode === 'flow' || mode === 'done' ? 'h-full w-full' : 'laptop-stage-fixed';

  const stageStyle =
    box && mode === 'fullscreen'
      ? {
          '--fx': `${box.x}px`,
          '--fy': `${box.y}px`,
          '--fw': `${box.w}px`,
          '--fh': `${box.h}px`,
        }
      : undefined;

  return (
    <section id="hero" className="relative flex min-h-screen flex-col pt-24 pb-12 md:pt-32 md:pb-16">
      <div className="section-container my-auto">
        <div className="mx-auto max-w-[36rem] text-center">
          <motion.h1
            {...rise(0)}
            className="font-display text-[2.2rem] leading-[1.1] tracking-[-0.015em] text-ink sm:text-[2.7rem] md:text-[3.05rem]"
          >
            What do you do when something you want doesn&apos;t exist?
          </motion.h1>

          <motion.p
            {...rise(0.08)}
            className="mx-auto mt-6 max-w-[46ch] text-[16.5px] leading-[1.65] text-ink-soft md:text-[17.5px]"
          >
            I build it. The hardware that fought me, I won. Everything here runs daily, on
            machines I own.
          </motion.p>

          <motion.div
            {...rise(0.16)}
            className="mt-7 flex flex-wrap items-center justify-center gap-x-1 gap-y-2"
          >
            <a href="#projects" className="btn-solid">
              See the projects
            </a>
            <a href="#journey" className="btn-quiet">
              Read the journey
            </a>
          </motion.div>
        </div>

        {/* full-bleed: the section container would otherwise cap the machine
            no matter how wide the window gets */}
        <div className="relative mt-2 w-screen mx-[calc(50%-50vw)] md:mt-4">
          {/* sized to the screen: the height left under the copy sets the
              width, a floor keeps it from collapsing on short windows — but
              the window's own width always caps it, so a phone can never
              overflow */}
          <div
            ref={slotRef}
            className="mx-auto aspect-[16/9]"
            style={{ width: 'min(96vw, max((100svh - 560px) * 16 / 9, 480px), 2100px)' }}
          >
            <div ref={stageRef} className={stageClass} style={stageStyle}>
              <div className="laptop-frame h-full w-full">
                <LaptopReveal ref={macRef} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
