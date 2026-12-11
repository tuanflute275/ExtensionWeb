import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createCoreServices, initCoreServices } from '@core/createCoreServices';
import { registerAllPlugins } from '@plugins/index';
import { PopupApp } from './PopupApp';
import './popup.css';

async function bootstrap(): Promise<void> {
  const services = createCoreServices();
  registerAllPlugins(services.pluginManager);
  await initCoreServices(services);

  const container = document.getElementById('root');
  if (!container) throw new Error('DevLens popup: #root element missing');

  createRoot(container).render(
    <StrictMode>
      <PopupApp services={services} />
    </StrictMode>,
  );
}

void bootstrap();
