import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { ToastProvider } from './components/Toast';
import { ensureSeed } from './lib/db';
import './styles.css';

registerSW({ immediate: true });
// Demande au navigateur de ne pas effacer la base locale en cas de manque d'espace.
navigator.storage?.persist?.();

ensureSeed().then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode><ToastProvider><App /></ToastProvider></StrictMode>,
  ),
);
