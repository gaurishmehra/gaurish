import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

import PaperBackground from './components/PaperBackground';
import CoffeeBackground from './components/CoffeeBackground';
import Navigation from './components/Navigation';
import VSCodeButton from './components/VSCodeButton';
import VSCodeExplorer from './components/VSCodeExplorer';

import Hero from './sections/Hero';
// import Now from './sections/Now';
import Journey from './sections/Journey';
import Projects from './sections/Projects';
import About from './sections/About';
import Contact from './sections/Contact';

const App = () => {
  const [isVSCodeOpen, setIsVSCodeOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeSection, setActiveSection] = useState('hero');

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const sections = ['hero', /* 'now', */ 'journey', 'projects', 'about', 'contact'];
      const scrollPosition = window.scrollY + window.innerHeight / 3;
      
      for (const sectionId of sections) {
        const element = document.getElementById(sectionId);
        if (element) {
          const { offsetTop, offsetHeight } = element;
          if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
            setActiveSection(sectionId);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-paper text-ink noise-overlay">
      <PaperBackground />
      <CoffeeBackground />
      
      {!isMobile && (
        <>
          <VSCodeButton onClick={() => setIsVSCodeOpen(true)} />
          <AnimatePresence>
            {isVSCodeOpen && (
              <VSCodeExplorer onClose={() => setIsVSCodeOpen(false)} />
            )}
          </AnimatePresence>
        </>
      )}
      
      <Navigation activeSection={activeSection} />
      
      <main className="relative z-10">
        <Hero />
        {/* <Now /> */}
        <Journey />
        <Projects />
        <About />
        <Contact />
      </main>
      
      <footer className="relative z-10 border-t border-line pt-10 pb-16 text-center">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-ink-muted text-sm"
        >
          <p className="mb-2">Built by hand, 2026</p>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em]">
            <span className="text-coffee">v3</span>  paper and ink
          </p>
        </motion.div>
      </footer>
    </div>
  );
};

export default App;
