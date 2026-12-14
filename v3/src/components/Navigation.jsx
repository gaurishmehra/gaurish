import React from 'react';
import { motion } from 'framer-motion';

import ThemeToggle from './ThemeToggle';

const Navigation = ({ activeSection }) => {
  const navItems = [
    { id: 'projects', label: 'Projects' },
    { id: 'journey', label: 'Journey' },
    { id: 'about', label: 'About' },
  ];

  const scrollToSection = (id) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <motion.nav
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-md"
    >
      <div className="section-container flex h-14 items-center justify-between md:h-16">
        <button
          onClick={() => scrollToSection('hero')}
          className="text-[15px] font-medium tracking-[-0.01em] text-ink transition-opacity hover:opacity-70"
        >
          Gaurish Mehra
        </button>

        <div className="hidden items-center gap-7 md:flex">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => scrollToSection(item.id)}
              className={`relative text-[14px] transition-colors ${
                activeSection === item.id ? 'text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
              {activeSection === item.id && (
                <span className="absolute -bottom-1.5 left-0 right-0 h-px bg-coffee" />
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => scrollToSection('contact')}
            className="btn-solid px-4 py-2 text-[13px]"
          >
            Get in touch
          </button>
          <ThemeToggle />
        </div>
      </div>
    </motion.nav>
  );
};

export default Navigation;
