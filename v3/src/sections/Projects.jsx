import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ExternalLink, Github, Lock, Sparkles } from 'lucide-react';

/* The section deals itself out. Every card starts near the previous card's
   centre, tilted and pushed back in scale, then settles into its own slot as
   you scroll. Offsets are measured from layout (never from transformed
   rects) and re-measured whenever the grid reflows, so a card never deals in
   from the wrong place after images or fonts land. */

const PROJECTS = [
  {
    title: 'lupine',
    description: 'postmarketOS Linux on a Realme Narzo 20, booting its own userspace instead of an Android app: vendor 4.14.186 kernel with eight hand-written patches, and an initramfs that mounts the rootfs and chroots into sshd rather than switching root. Reachable over USB RNDIS, WiFi and SSH over a Bluetooth RFCOMM channel: WiFi needed a replacement for the vendor wmt_launcher feeding patch metadata to /dev/stpwmt, Bluetooth needed a bridge turning /dev/stpbt into an HCI device. The panel runs straight off /dev/fb0 with its own dashboard, no DRM, no Wayland, and GPU work goes through OpenCL against the vendored Mali driver.',
    tech: ['C', 'Kernel patches', 'postmarketOS', 'MT6768', 'Bluetooth HCI', 'OpenCL'],
    status: 'active',
    highlight: 'Active build',
    phone: true,
    shots: [
      { src: '/img/lupine-wifi.png', alt: 'lupine status screen with WiFi joined: battery, uptime, wifi address, usb state' },
      { src: '/img/lupine-fb.png', alt: 'lupine status screen before WiFi was up, showing the same readout' },
    ],
    link: 'https://github.com/gaurishmehra/lupine',
  },
  {
    title: 'gaurPN',
    description: 'An Android Shadowsocks client plus a Go relay and a desktop CLI that turn one device into a private cluster: 1 MiB sealed chunks carrying files, clipboard, mirrored notifications, media keys, a live camera stream and the newest screenshot. Payloads are ECDH P-256 to HKDF-SHA256 to AES-256-GCM, each chunk bound to its transfer by AAD, transfer ids derived from the file hash. The relay routes bytes over a loopback socket and holds no keys, though it does see device id, kind and size. An interrupted transfer resumes at the chunk it stopped on.',
    tech: ['Kotlin', 'Jetpack Compose', 'Go', 'Shadowsocks', 'ECDH / AES-GCM'],
    status: 'active',
    phone: true,
    shots: [
      { src: '/img/gaurpn-connected.png', alt: 'gaurPN home with the tunnel up: session timer, latency and live throughput' },
      { src: '/img/gaurpn-disconnected.png', alt: 'gaurPN home before connecting, with no peers visible yet' },
      { src: '/img/gaurpn-history.png', alt: 'gaurPN transfer history showing received files' },
    ],
    link: 'https://github.com/gaurishmehra/gaurPN',
  },
  {
    title: 'usb-tether-tile',
    description: 'A Quick Settings tile that toggles USB tethering with no root: it fires the hidden TetheringConnector setUsbTethering transaction through Shizuku-brokered binder privileges, resolves the transaction code reflectively from the hidden stubs, and spoofs the caller package so the service package check passes. State is read by matching rndis/usb/ncm interfaces, and the tile polls for three seconds after a tap before it repaints. No Shizuku, or no permission, opens the app with a prompt instead of failing silently.',
    tech: ['Java', 'Android', 'Shizuku', 'Binder / AIDL', 'Hidden API'],
    status: 'open',
    phone: true,
    shots: [
      { src: '/img/tether-app.png', alt: 'usb-tether-tile app reporting the tethering state with Shizuku running as shell' },
    ],
    link: 'https://github.com/gaurishmehra/usb-tether-tile',
  },
  {
    title: 'Infinix GT Book Reverse Engineered',
    description: 'A single-file Python CLI for the Infinix GT Book that drives keyboard and backstrip RGB, system modes (quiet, balanced, gaming) and fan control from Linux. It goes through the WMBA ACPI interface via acpi_call to reach EC registers 0x90-0x94, writes 11-byte keyboard packets to the USB HID endpoint, and sends 17-byte packets over the UART node for the backstrip. The install command writes a udev rule and a systemd oneshot that fix permissions on /proc/acpi/call, so nothing needs root after setup.',
    tech: ['Python', 'ACPI', 'USB HID', 'EC registers', 'Linux'],
    status: 'open',
    image: '/img/rev.png',
    link: 'https://github.com/gaurishmehra/infinix-gt-book-reverse-engineered',
  },
  {
    title: 'system shell',
    description: 'Gaurshell: a Hyprland desktop shell written in Quickshell and QML. Five bar pills for workspaces, clock, wifi and bluetooth, audio and tray; a dashboard with wifi, bluetooth, weather, wallpaper and share pages; an app launcher, overview, notification centre, clipboard history, media and power panels. The palette is generated from the current wallpaper, and power mode changes behaviour: on battery the spotlight launcher reranks app results with a small embedding model on CPU, on AC it hands the same work to CUDA. Keybinds drive it through a shell IPC handler, and clipboard history is pushed out over a Unix socket with no polling.',
    tech: ['QML', 'Quickshell', 'Hyprland', 'Python', 'Shell'],
    status: 'private',
    image: '/img/quick.png',
    link: null,
  },
  {
    title: 'Image Organizer',
    description: 'Sorts photo collections with local vision models (qwen2.5-vl). A job queue walks the set, tags each image with mood and scene, and files it. Runs entirely offline, no cloud, no API calls.',
    tech: ['Python', 'Electron', 'Llama.cpp'],
    status: 'private',
    image: '/wallsort.png',
    link: null,
  },
];

const getStatusInfo = (status) => {
  const statusMap = {
    active: { label: 'In Progress', color: 'text-rose-soft', bg: 'bg-rose-soft/10', icon: Sparkles },
    open: { label: 'Open Source', color: 'text-green-400', bg: 'bg-green-400/10', icon: Github },
    private: { label: 'Private', color: 'text-star-muted', bg: 'bg-star-muted/10', icon: Lock },
  };
  return statusMap[status] || statusMap.private;
};

const NO_DEAL = { x: 0, y: 0 };
const DEAL_MAX_X = 0.45;   /* card widths travelled sideways */
const DEAL_MAX_Y = 0.8;    /* card heights travelled down, capped below */
const DEAL_MAX_Y_PX = 340;
const DEAL_TILT = 3.2;     /* deg */
const DEAL_SCALE = 0.94;
const DEAL_START_OPACITY = 0.5;
const MEDIA_PARALLAX = 16; /* px the cover drifts inside its frame */

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const easeOut = (p) => 1 - (1 - p) * (1 - p);

const sameDeals = (a, b) =>
  a.length === b.length && a.every((d, i) => Math.abs(d.x - b[i].x) < 0.5 && Math.abs(d.y - b[i].y) < 0.5);

const ProjectCover = ({ project, parallax }) => {
  const shots = project.shots || (project.image ? [{ src: project.image, alt: `${project.title} preview` }] : []);
  if (!shots.length) return null;

  if (project.phone && shots.length === 1) {
    return (
      <div className="relative mb-4 aspect-[16/10] overflow-hidden rounded-xl border border-rose-soft/15 bg-cosmic-dark">
        <img
          src={shots[0].src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-cosmic-black/70 via-cosmic-black/20 to-cosmic-black/40" />
        <div className="absolute inset-0 flex items-center justify-center p-3">
          <div className="relative h-full overflow-hidden rounded-lg border border-rose-soft/20 shadow-[0_12px_32px_rgba(5,5,8,0.65)]">
            <img
              src={shots[0].src}
              alt={shots[0].alt}
              className="block h-full w-auto object-contain"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    );
  }

  if (project.phone) {
    return (
      <div className="mx-auto mb-4 flex justify-center gap-2" style={{ maxWidth: 160 * shots.length }}>
        {shots.map((shot) => (
          <div
            key={shot.src}
            className="relative aspect-[46/100] flex-1 overflow-hidden rounded-xl border border-rose-soft/15 bg-cosmic-dark"
          >
            <motion.div style={{ y: parallax, scale: 1.12 }} className="h-full w-full">
              <img
                src={shot.src}
                alt={shot.alt}
                className="h-full w-full object-contain"
                loading="lazy"
              />
            </motion.div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="relative mb-4 aspect-[16/10] overflow-hidden rounded-xl border border-rose-soft/15 bg-cosmic-dark">
      <motion.div style={{ y: parallax, scale: 1.12 }} className="h-full w-full">
        <img
          src={shots[0].src}
          alt={shots[0].alt}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      </motion.div>
    </div>
  );
};

const ProjectCard = ({ project, index, deal, cardRef }) => {
  const reduceMotion = useReducedMotion();
  const statusInfo = getStatusInfo(project.status);

  /* a longer window than the card takes to rise means the deal plays out
     over more scroll, which reads slower and smoother */
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start 99%', 'start 30%'],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 110, damping: 26, mass: 0.5 });
  const eased = useTransform(progress, easeOut);

  const dealX = useMotionValue(0);
  const dealY = useMotionValue(0);

  useLayoutEffect(() => {
    dealX.set(deal.x);
    dealY.set(deal.y);
  }, [deal, dealX, dealY]);

  const x = useTransform([eased, dealX], ([p, dx]) => dx * (1 - p));
  const y = useTransform([eased, dealY], ([p, dy]) => dy * (1 - p));
  const rotate = useTransform(eased, [0, 1], [index % 2 === 0 ? -DEAL_TILT : DEAL_TILT, 0]);
  const scale = useTransform(eased, [0, 1], [DEAL_SCALE, 1]);
  const opacity = useTransform(eased, [0, 1], [DEAL_START_OPACITY, 1]);
  const parallax = useTransform(eased, [0, 1], [MEDIA_PARALLAX, 0]);

  const dealStyle = reduceMotion
    ? { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }
    : { x, y, rotate, scale, opacity };

  return (
    <motion.article
      ref={cardRef}
      style={dealStyle}
      className={`group glass-card rounded-2xl p-4 sm:p-5 md:p-6 self-center ${
        project.highlight ? 'border-rose-soft/25' : ''
      }`}
    >
      <ProjectCover project={project} parallax={reduceMotion ? 0 : parallax} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-mono ${statusInfo.bg} ${statusInfo.color}`}>
          <statusInfo.icon size={12} />
          {statusInfo.label}
        </span>
        {project.highlight && (
          <span className="text-rose-soft text-xs font-mono uppercase tracking-wider">
            {project.highlight}
          </span>
        )}
        {project.link && (
          <motion.a
            href={project.link}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-star-muted hover:text-rose-soft transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            aria-label={`${project.title} external link`}
          >
            <ExternalLink size={18} />
          </motion.a>
        )}
      </div>

      <h3 className="font-display text-xl text-star-white mb-2 group-hover:text-rose-soft transition-colors">
        {project.title}
      </h3>

      <p className="text-star-muted text-sm leading-relaxed mb-4">
        {project.description}
      </p>

      <div className="flex flex-wrap gap-2">
        {project.tech.map((tech) => (
          <span
            key={tech}
            className="rounded-full border border-nebula-light/25 bg-cosmic-muted px-2.5 py-1 text-xs font-mono text-star-dim"
          >
            {tech}
          </span>
        ))}
      </div>
    </motion.article>
  );
};

const Projects = () => {
  const gridRef = useRef(null);
  const cardRefs = useMemo(() => PROJECTS.map(() => React.createRef()), []);
  const [deals, setDeals] = useState(() => PROJECTS.map(() => NO_DEAL));

  useLayoutEffect(() => {
    let alive = true;

    const measure = () => {
      const cards = cardRefs.map((ref) => ref.current);
      if (!alive || cards.some((card) => !card)) return;

      const next = cards.map((card, i) => {
        if (i === 0) return NO_DEAL;
        const prev = cards[i - 1];
        /* offsetLeft/offsetTop are layout-only, so a card already shifted by
           its own deal does not pollute the next card's origin. All cards
           share the same offsetParent, so the deltas are comparable. */
        const dx = (prev.offsetLeft + prev.offsetWidth / 2) - (card.offsetLeft + card.offsetWidth / 2);
        const dy = (prev.offsetTop + prev.offsetHeight / 2) - (card.offsetTop + card.offsetHeight / 2);

        return {
          x: clamp(dx, card.offsetWidth * DEAL_MAX_X),
          y: clamp(dy, Math.min(card.offsetHeight * DEAL_MAX_Y, DEAL_MAX_Y_PX)),
        };
      });

      setDeals((current) => (sameDeals(current, next) ? current : next));
    };

    measure();

    const observer = new ResizeObserver(measure);
    if (gridRef.current) observer.observe(gridRef.current);
    window.addEventListener('resize', measure);
    if (document.fonts?.ready) document.fonts.ready.then(measure).catch(() => {});

    return () => {
      alive = false;
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [cardRefs]);

  return (
    <section id="projects" className="section-padding relative">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.8 }}
          className="mb-12 md:mb-14"
        >
          <h2 className="font-display text-4xl md:text-5xl mb-4 text-star-white">
            Projects
          </h2>
          <p className="text-star-muted text-lg max-w-2xl">
            Things I&apos;ve built. Designed for utility, crafted for real workflows.
          </p>
        </motion.div>

        <div ref={gridRef} className="grid gap-5 md:grid-cols-2 md:gap-6">
          {PROJECTS.map((project, index) => (
            <ProjectCard
              key={project.title}
              project={project}
              index={index}
              deal={deals[index] || NO_DEAL}
              cardRef={cardRefs[index]}
            />
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="mt-10 text-center"
        >
          <a
            href="https://github.com/gaurishmehra"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-star-muted hover:text-rose-soft transition-colors font-mono text-sm"
          >
            <Github size={16} />
            View more on GitHub
          </a>
        </motion.div>
      </div>
    </section>
  );
};

export default Projects;
