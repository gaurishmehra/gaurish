import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion, useScroll, useSpring } from 'framer-motion';

/* Scrolling down: a star streaks in from above the spine, lands on the node and
   bursts, and the card settles a beat after impact.
   Scrolling back up is not that played backwards: the card crumples and
   compresses into a point, a star forms at the node, and it fires away
   sideways off the section. Come back down and the same shooting star runs
   again from the top. */

const MILESTONES = [
  {
    id: '2019-linux',
    year: '2019',
    age: '11',
    title: 'Linux Begins',
    description: 'Minecraft froze the laptop on Windows, so Manjaro went on as a fix. It worked, and the freezes were gone for good.',
    highlight: 'First install from a live USB',
    tags: ['Manjaro', 'XFCE'],
  },
  {
    id: '2020-arch',
    year: '2020',
    age: '12',
    title: 'Arch + Dual Boot',
    description: 'Graduated from Manjaro to Arch, running it beside Windows. The terminal stopped being intimidating and became the faster way to do everything.',
    highlight: 'I use Arch btw',
    tags: ['Arch', 'pacman', 'Dual boot'],
  },
  {
    id: '2021-full-arch',
    year: '2021',
    age: '13',
    title: 'Windows, deleted',
    description: 'Wiped the Windows partition and went full Arch, no dual boot, no fallback planned. Same year: HTML, CSS, JavaScript and Python.',
    highlight: 'Eww Windows? nah',
    tags: ['Arch', 'HTML/CSS', 'JavaScript', 'Python'],
  },
  {
    id: '2022-scripts',
    year: '2022',
    age: '14',
    title: 'Scripts, Dots & GPT-2',
    description: 'Bash and ricing took over the desktop. GPT-2 was the first model I could actually run and poke at myself, and the first hint that models were something to build with.',
    highlight: 'First LLM rabbit hole',
    tags: ['Bash', 'Ricing', 'GPT-2'],
  },
  {
    id: '2023-react',
    year: '2023',
    age: '15',
    title: 'React & Frontend',
    description: 'React and the modern frontend ecosystem. Components, state and layout taught me that an interface is a system with rules, not decoration.',
    highlight: 'Components all the way down',
    tags: ['React', 'Vite', 'Tailwind'],
  },
  {
    id: '2024-metal',
    year: '2024',
    age: '16',
    title: 'Down to the metal',
    description: 'C, C++ and Java. Pointers, memory and threads: the layer underneath everything I had been writing until then.',
    highlight: 'C / C++ / Java',
    tags: ['C', 'C++', 'Java'],
  },
  {
    id: '2025-tools',
    year: '2025',
    age: '17',
    title: 'Building for Myself',
    description: 'Stopped waiting for the tool to exist and started writing it: scripts, utilities and dotfiles shaped around how I actually work, not around a product brief.',
    highlight: 'Self driven projects',
    tags: ['Scripts', 'Tooling', 'Dotfiles'],
  },
  {
    id: '2026-re',
    year: '2026',
    age: '18',
    title: 'Full Hardware Reverse Engineering',
    description: 'No docs, no Linux support, no API. Reverse engineered the entire hardware control layer of my Infinix GT Book from scratch: USB protocols, ACPI calls, EC registers. RGB lighting, performance modes and fan control now run on Linux from one CLI.',
    highlight: 'RGB + Modes + Fans from nothing',
    tags: ['USB', 'ACPI', 'EC registers', 'CLI'],
  },
  {
    id: '2026-lupine',
    year: '2026',
    age: '18',
    title: 'lupine: a real Linux box',
    description: 'A spare Realme Narzo 20 booting postmarketOS instead of Android: vendor kernel patched by hand, its own framebuffer UI on /dev/fb0, WiFi brought up by replacing the vendor wmt_launcher, and Bluetooth bridging /dev/stpbt into an HCI device so it can be reached over RFCOMM when there is no network at all.',
    highlight: 'WiFi, BT and a panel on /dev/fb0',
    tags: ['postmarketOS', 'Kernel patches', 'WiFi + BT', 'Framebuffer UI', 'OpenCL'],
  },
  {
    id: '2026-gaurpn',
    year: '2026',
    age: '18',
    title: 'gaurPN: my own network',
    description: 'One private network for every device I own, riding a single Shadowsocks tunnel: file transfer, clipboard sync, notification mirroring, live camera, media control. No accounts, no cloud, no telemetry, and a dropped transfer resumes instead of restarting.',
    highlight: 'No accounts, no cloud, no telemetry',
    tags: ['Kotlin', 'Compose', 'Go', 'Shadowsocks'],
    isCurrent: true,
  },
];

/* deterministic shard geometry, so the same step always bursts the same way */
const SHARDS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
  const distance = i % 3 === 0 ? 40 : i % 2 === 0 ? 30 : 22;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, size: i % 3 === 0 ? 3.5 : 2.5 };
});

const STREAK_FROM = (side) => ({ x: side * 92, y: -132 });

/* incoming: dives in from above the spine and detonates on the node */
const StarImpact = ({ side, big }) => {
  const from = STREAK_FROM(side);
  const tailAngle = (Math.atan2(from.y, from.x) * 180) / Math.PI;
  const scale = big ? 1.25 : 1;

  return (
    <div className="absolute left-0 top-0" aria-hidden="true">
      <motion.div
        className="absolute left-0 top-0"
        initial={{ x: from.x, y: from.y, scale: 0.72 }}
        animate={{ x: 0, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.45, 0.05, 0.9, 0.55] }}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.72, times: [0, 0.14, 0.72, 1], ease: 'linear' }}
        >
          <span
            className="absolute left-0 top-[-1px] h-[2px] rounded-full"
            style={{
              width: 96,
              transform: `rotate(${tailAngle}deg)`,
              transformOrigin: '0 50%',
              background:
                'linear-gradient(to right, rgb(var(--ink) / 0.55), rgb(var(--coffee) / 0.4) 45%, rgb(var(--coffee) / 0) 100%)',
            }}
          />
          <span className="absolute left-0 top-0 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink shadow-[0_0_10px_3px_rgb(var(--coffee)/0.35)]" />
        </motion.div>
      </motion.div>

      <motion.span
        className="absolute left-0 top-0 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-coffee"
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 2.4 * scale], opacity: [0.75, 0] }}
        transition={{ duration: 0.62, delay: 0.5, ease: 'easeOut' }}
      />
      <motion.span
        className="absolute left-0 top-0 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-coffee/70"
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 1.9 * scale], opacity: [0.9, 0] }}
        transition={{ duration: 0.75, delay: 0.5, ease: 'easeOut' }}
      />
      <motion.span
        className="absolute left-0 top-0 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink-ghost/60"
        initial={{ scale: 0.15, opacity: 0 }}
        animate={{ scale: [0.15, 1.7 * scale], opacity: [0.55, 0] }}
        transition={{ duration: 0.9, delay: 0.6, ease: 'easeOut' }}
      />

      {SHARDS.map((shard, i) => (
        <motion.span
          key={i}
          className="absolute left-0 top-0 rounded-full bg-ink"
          style={{ width: shard.size, height: shard.size, marginLeft: -shard.size / 2, marginTop: -shard.size / 2 }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.6 }}
          animate={{ x: shard.x * scale, y: shard.y * scale, opacity: [0.95, 0.95, 0], scale: [1, 1, 0.2] }}
          transition={{ duration: 0.85, delay: 0.52, times: [0, 0.35, 1], ease: 'easeOut' }}
        />
      ))}
    </div>
  );
};

/* outgoing: the card has crumpled into the node, a star forms and fires away
   sideways, off the section. Its own gesture, not the impact run backwards. */
const StarLaunch = ({ side, big }) => {
  const to = { x: side * 230, y: 36 };
  const backToNode = (Math.atan2(-to.y, -to.x) * 180) / Math.PI;
  const scale = big ? 1.2 : 1;

  return (
    <div className="absolute left-0 top-0" aria-hidden="true">
      {/* the point the card collapses into */}
      <motion.span
        className="absolute left-0 top-0 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-coffee/80 blur-[2px]"
        initial={{ scale: 0.15, opacity: 0 }}
        animate={{ scale: [0.15, 1.05 * scale, 0.35], opacity: [0, 0.95, 0] }}
        transition={{ duration: 0.5, delay: 0.16, times: [0, 0.4, 1], ease: 'easeOut' }}
      />
      <motion.span
        className="absolute left-0 top-0 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-coffee/60"
        initial={{ scale: 0.1, opacity: 0 }}
        animate={{ scale: [0.1, 1.1 * scale], opacity: [0, 0.7, 0] }}
        transition={{ duration: 0.55, delay: 0.2, times: [0, 0.35, 1], ease: 'easeOut' }}
      />

      {/* the star it becomes, accelerating away with its tail behind it */}
      <motion.div
        className="absolute left-0 top-0"
        initial={{ x: 0, y: 0, scale: 0.35 }}
        animate={{ x: to.x, y: to.y, scale: big ? 1 : 0.9 }}
        transition={{ duration: 0.62, delay: 0.34, ease: [0.4, 0, 0.85, 0.35] }}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.62, delay: 0.34, times: [0, 0.12, 0.7, 1], ease: 'linear' }}
        >
          <span
            className="absolute left-0 top-[-1px] h-[2px] rounded-full"
            style={{
              width: 104,
              transform: `rotate(${backToNode}deg)`,
              transformOrigin: '0 50%',
              background:
                'linear-gradient(to right, rgb(var(--ink) / 0.6), rgb(var(--coffee) / 0.45) 45%, rgb(var(--coffee) / 0) 100%)',
            }}
          />
          <span className="absolute left-0 top-0 h-[8px] w-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink shadow-[0_0_12px_4px_rgb(var(--coffee)/0.4)]" />
        </motion.div>
      </motion.div>
    </div>
  );
};

const Milestone = ({ milestone, index }) => {
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const inView = useInView(ref, { margin: '0px 0px -22% 0px' });
  const [hasBeenStruck, setHasBeenStruck] = useState(false);
  const side = index % 2 === 0 ? -1 : 1;
  const struck = inView && !reduceMotion;
  const leaving = !inView && hasBeenStruck && !reduceMotion;

  useEffect(() => {
    if (struck) setHasBeenStruck(true);
  }, [struck]);

  const settle = { opacity: 1, y: 0, x: 0, scale: 1, scaleX: 1, scaleY: 1, rotate: 0 };
  const neverSeen = { opacity: 0, y: 12, x: 0, scale: 0.96, scaleX: 1, scaleY: 1, rotate: 0 };

  /* crumple: squash, twist and collapse to a point */
  const crumple = {
    scale: 1,
    scaleX: [1, 1.06, 0.46, 0.04],
    scaleY: [1, 0.8, 0.62, 0.04],
    rotate: [0, side * -2.4, side * 6],
    opacity: [1, 1, 1, 0],
    y: 6,
    x: 0,
  };

  const cardState = inView ? settle : leaving ? crumple : neverSeen;
  const cardTransition = inView
    ? { duration: reduceMotion ? 0.4 : 0.7, delay: reduceMotion ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }
    : leaving
      ? { duration: 0.55, times: [0, 0.25, 0.72, 1], ease: [0.4, 0, 0.7, 0.3] }
      : { duration: 0.35, ease: 'easeOut' };

  /* collapse toward the spine: the card's inner edge is the pivot */
  const originClass = index % 2 === 0 ? 'origin-left md:origin-right' : 'origin-left';

  return (
    <div
      ref={ref}
      className={`relative z-10 mb-10 pl-12 md:mb-12 md:flex md:items-center md:pl-0 ${
        index % 2 === 0 ? 'md:flex-row' : 'md:flex-row-reverse'
      } ${index === MILESTONES.length - 1 ? 'mb-0 md:mb-0' : ''}`}
    >
      <div className={`md:w-5/12 ${index % 2 === 0 ? 'md:text-right md:pr-8' : 'md:text-left md:pl-8'}`}>
        <motion.div
          initial={{ opacity: 0, y: 26, x: side * -18, scale: 0.985, scaleX: 1, scaleY: 1, rotate: 0 }}
          animate={cardState}
          transition={cardTransition}
          className={`paper-card rounded-xl p-5 md:p-6 ${originClass} ${
            milestone.isCurrent ? 'border-coffee/30' : ''
          }`}
        >
          <div className="flex items-center gap-3 mb-2">
            <span className="font-mono text-coffee text-sm">{milestone.year}</span>
            <span className="text-ink-muted text-xs">Age {milestone.age}</span>
            {milestone.isCurrent && (
              <span className="px-2 py-0.5 rounded-full bg-coffee/10 text-coffee text-xs">
                Now
              </span>
            )}
          </div>
          <h3 className="font-display text-xl text-ink mb-2">
            {milestone.title}
          </h3>
          <p className="text-ink-muted text-sm mb-3">
            {milestone.description}
          </p>
          <div className={`flex flex-wrap gap-1.5 ${index % 2 === 0 ? 'md:justify-end' : ''}`}>
            {milestone.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line bg-paper-tint/60 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-ink-muted"
              >
                {tag}
              </span>
            ))}
          </div>
          <span className="mt-3 block text-xs font-mono text-ink-ghost">
            {milestone.highlight}
          </span>
        </motion.div>
      </div>

      <div className="pointer-events-none absolute left-4 top-6 z-30 md:left-1/2 md:top-1/2">
        <motion.span
          className="absolute left-0 top-0 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-coffee/80 bg-paper-card"
          animate={
            struck && milestone.isCurrent
              ? {
                  boxShadow: [
                    '0 0 0 rgba(122,74,43,0)',
                    '0 0 18px 5px rgba(122,74,43,0.35)',
                    '0 0 10px 2px rgba(122,74,43,0.22)',
                  ],
                }
              : { boxShadow: '0 0 0 rgba(122,74,43,0)' }
          }
          transition={{ duration: 1.2, delay: inView ? 0.55 : 0, times: [0, 0.35, 1] }}
        />

        {struck && <StarImpact key="impact" side={side} big={Boolean(milestone.isCurrent)} />}
        {leaving && <StarLaunch key="launch" side={side} big={Boolean(milestone.isCurrent)} />}
      </div>

      <div className="hidden md:block md:w-5/12" />
    </div>
  );
};

const Journey = () => {
  const railRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: railRef, offset: ['start 72%', 'end 62%'] });
  const railFill = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });

  return (
    <section id="journey" className="section-padding relative border-t border-line/70">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.8 }}
          className="mb-16 text-center"
        >
          <h2 className="mb-4 font-display text-[2rem] text-ink md:text-[2.6rem]">
            The Journey
          </h2>
          <p className="text-ink-muted text-lg max-w-2xl mx-auto">
            Eleven to eighteen. Every chapter built on the one before it.
          </p>
        </motion.div>

        <div className="relative max-w-4xl mx-auto">
          <div
            ref={railRef}
            className="pointer-events-none absolute left-4 top-0 bottom-0 z-[5] w-[4px] rounded-full bg-coffee md:left-1/2 md:w-[6px] md:-translate-x-1/2"
          >
            <motion.div
              style={reduceMotion ? undefined : { scaleY: railFill }}
              className="h-full w-full origin-top rounded-full bg-ink"
            />
          </div>

          {MILESTONES.map((milestone, index) => (
            <Milestone key={milestone.id} milestone={milestone} index={index} />
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mt-16"
        >
          <p className="text-ink-muted font-mono text-sm">
            The story continues...
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default Journey;
