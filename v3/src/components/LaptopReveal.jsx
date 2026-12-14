import React from 'react';
import '../lib/macbook-open.js';
import terminalScreen from '../assets/terminal-screen.png';

/**
 * LaptopReveal
 *
 * The machine that opens in the hero. `macbook-open` is a Web Component with a
 * real three.js scene in it: the display starts framed so it covers the canvas,
 * the lid swings up, then the camera eases back and leaves the laptop sitting
 * quietly in the middle of the page.
 *
 * The screen is a capture of this site's own terminal, imported through the
 * build so its URL is content-hashed: a new capture can never be served from
 * anyone's cache as the old one.
 */
const LaptopReveal = React.forwardRef((props, ref) => (
  <macbook-open
    ref={ref}
    screen={terminalScreen}
    trigger="visible"
    delay="500"
    duration="3400"
    camera="pullback"
    zoom="0.97"
    /* phones render the glass small enough that a 3x backing store is
       wasted GPU for pixels nobody can read */
    max-dpr={typeof window !== 'undefined' && window.innerWidth < 768 ? '2' : '3'}
    color="champagne"
    exposure="1.05"
    shadow="false"
    aria-label="A laptop opening to a terminal running neofetch: Arch Linux, Hyprland, Neovim, eighteen years of uptime, for gaurish@life."
  >
    <img src={terminalScreen} alt="" aria-hidden="true" />
  </macbook-open>
));

export default LaptopReveal;
