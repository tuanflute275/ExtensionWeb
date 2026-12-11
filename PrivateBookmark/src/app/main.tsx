import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastProvider } from '@/components/Toast';
import { SettingsProvider } from '@/hooks/useSettings';
import { VaultProvider } from '@/hooks/useVault';
import '@/styles/index.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <ToastProvider>
        <VaultProvider>
          <App />
        </VaultProvider>
      </ToastProvider>
    </SettingsProvider>
  </StrictMode>,
);
