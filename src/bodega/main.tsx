import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { BodegaApp } from './BodegaApp';

/**
 * Entrada de bodega.html. Las etiquetas 3D se dibujan con canvas, así que primero
 * se esperan las tipografías de marca (si no cargan, se usan las del sistema).
 */
async function start() {
  const fonts = ['800 64px "Bricolage Grotesque"', '700 30px "DM Sans"', '500 20px "JetBrains Mono"', '600 52px "Caveat"'];
  await Promise.race([
    Promise.all(fonts.map((f) => document.fonts.load(f))),
    new Promise((resolve) => setTimeout(resolve, 2500))
  ]).catch(() => undefined);

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BodegaApp />
    </StrictMode>
  );
}

start();
