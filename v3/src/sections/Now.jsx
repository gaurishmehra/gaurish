import React from 'react';
import { motion } from 'framer-motion';
import { MapPin, Cake, GraduationCap, Hammer, Compass, ShieldCheck } from 'lucide-react';

const FOCUS = [
  'Kernels',
  'EC registers',
  'Reverse engineering',
  'Private ecosystem',
];

const CURRENT = [
  {
    icon: MapPin,
    label: 'Location',
    value: 'India',
    detail: 'Writing code between lectures and late nights',
    color: 'text-rose-soft',
  },
  {
    icon: Cake,
    label: 'Age',
    value: '18',
    detail: 'Coding since 12, Linux since 11',
    color: 'text-nebula-light',
  },
  {
    icon: GraduationCap,
    label: 'Studying',
    value: 'Computer Science',
    detail: 'The degree is the excuse, the side projects are the plan',
    color: 'text-rose-soft',
  },
  {
    icon: Hammer,
    label: 'Building',
    value: 'lupine, gaurPN, usb-tether-tile',
    detail: 'postmarketOS on a phone with WiFi, Bluetooth and its own framebuffer UI; a private device network; a tethering tile that fights Android',
    color: 'text-nebula-light',
  },
  {
    icon: Compass,
    label: 'Learning',
    value: 'Firmware, ACPI and EC registers',
    detail: 'Reading hardware I was never meant to control, one register at a time',
    color: 'text-rose-soft',
  },
  {
    icon: ShieldCheck,
    label: 'The rule',
    value: 'No cloud, no accounts, no telemetry',
    detail: 'Everything I build has to work on hardware I own, offline',
    color: 'text-nebula-light',
  },
];

const Now = () => {
  return (
    <section id="now" className="section-padding relative">
      <div className="section-container">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.8 }}
          className="mb-10"
        >
          <h2 className="font-display text-4xl md:text-5xl mb-4 text-star-white">
            Right Now
          </h2>
          <p className="text-star-muted text-lg max-w-2xl">
            A snapshot of the current orbit. Updated as life evolves.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="mb-6 flex flex-col gap-3 rounded-2xl border border-nebula-light/20 bg-cosmic-dark/60 px-4 py-3 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <span className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-soft opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-soft" />
            </span>
            <span className="font-mono text-xs uppercase tracking-[0.18em] text-rose-soft">
              Always building
            </span>
          </span>

          <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-star-dim">
            {FOCUS.map((item, i) => (
              <li key={item} className="flex items-center gap-3">
                {i > 0 && <span className="text-nebula-light/60">·</span>}
                {item}
              </li>
            ))}
          </ul>
        </motion.div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CURRENT.map((item, index) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.07 }}
              className="glass-card rounded-xl p-6 hover-lift group"
            >
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-lg bg-cosmic-muted ${item.color} group-hover:scale-110 transition-transform duration-300`}>
                  <item.icon size={20} />
                </div>
                <div>
                  <p className="text-star-muted text-sm mb-1 font-mono uppercase tracking-wider">
                    {item.label}
                  </p>
                  <p className="text-star-white font-medium leading-snug">
                    {item.value}
                  </p>
                  <p className="mt-2 text-star-muted text-xs leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 }}
          className="mt-10 text-center"
        >
          <p className="text-star-muted text-sm font-mono">
            Last updated: December 2026
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default Now;
