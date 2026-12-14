import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Sun, Moon } from 'lucide-react';

const PAPER_DAY = '#faf6ec';
const PAPER_NIGHT = '#171310';

/**
 * ThemeToggle
 *
 * Day is a sheet of paper; night is the same sheet after the lamp goes out.
 * Turning the theme sweeps the new sheet in from this switch — the lamp
 * stands at the corner of the desk — wherever the browser can film it
 * (View Transitions), otherwise it settles as a short wash. The choice is
 * remembered in localStorage; the head script in index.html applies it
 * before first paint.
 */
const ThemeToggle = () => {
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );
  const reduceMotion = useReducedMotion();
  const buttonRef = useRef(null);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? PAPER_NIGHT : PAPER_DAY);
  }, [theme]);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;

    const apply = () => {
      root.dataset.theme = next;
      try {
        localStorage.setItem('theme', next);
      } catch (e) {
        /* private mode: the flip still works, it just is not remembered */
      }
      flushSync(() => setTheme(next));
    };

    if (document.startViewTransition && !reduceMotion) {
      /* the sweep: the old sheet holds still while the new one pours out
         of the switch as a widening circle */
      const sweep = document.startViewTransition(apply);
      sweep.ready
        .then(() => {
          const rect = buttonRef.current
            ? buttonRef.current.getBoundingClientRect()
            : { left: window.innerWidth - 36, top: 20, width: 36, height: 36 };
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height / 2;
          const radius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
          );
          root.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${radius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 620,
              easing: 'cubic-bezier(0.33, 0, 0.2, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {
          /* interrupted by another transition: the theme is already applied */
        });
    } else {
      root.classList.add('theme-anim');
      apply();
      window.setTimeout(() => root.classList.remove('theme-anim'), 460);
    }
  };

  const isDark = theme === 'dark';

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to the light sheet' : 'Switch to the dark sheet'}
      title={isDark ? 'Switch to the light sheet' : 'Switch to the dark sheet'}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted transition-colors hover:border-coffee/60 hover:text-coffee"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={reduceMotion ? false : { rotate: -90, opacity: 0, scale: 0.55 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={reduceMotion ? undefined : { rotate: 90, opacity: 0, scale: 0.55 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="flex"
        >
          {isDark ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};

export default ThemeToggle;
