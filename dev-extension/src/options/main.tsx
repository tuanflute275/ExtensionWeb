import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createCoreServices, initCoreServices } from '@core/createCoreServices';
import { registerAllPlugins } from '@plugins/index';
import { OptionsApp } from './OptionsApp';
import './options.css';

async function bootstrap(): Promise<void> {
  const services = createCoreServices();
  registerAllPlugins(services.pluginManager);
  await initCoreServices(services);

  const container = document.getElementById('root');
  if (!container) throw new Error('DevLens options: #root element missing');

  createRoot(container).render(
    <StrictMode>
      <OptionsApp services={services} />
    </StrictMode>,
  );
}

void bootstrap();
