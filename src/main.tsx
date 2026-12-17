import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/jellico.css';
import { ThemeProvider } from './theme/ThemeContext';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
