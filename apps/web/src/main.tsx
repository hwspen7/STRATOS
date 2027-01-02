import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles/base/cockpit.css';
import './styles/workspace/monitor.css';
import './styles/base/responsive.css';
import './styles/flight-deck/flight-deck.css';
import './styles/mobile/mobile-controls.css';
import './styles/mobile/mobile-visual-refinement.css';
import './styles/mobile/mobile-speed-tape-refinement.css';
import './styles/mobile/mobile-width-expansion.css';
import './styles/mobile/mobile-flaps-spacious.css';
import './styles/mobile/mobile-ground-turn-refinement.css';
import './styles/mobile/mobile-touch-guard.css';
import './styles/workspace/workbench.css';
import './styles/workspace/fixed-workbench.css';
import './styles/workspace/unified-panels.css';
import './styles/mobile/mobile-obsidian-theme.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
