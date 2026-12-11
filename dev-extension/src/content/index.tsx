import { createRoot } from 'react-dom/client';
import { createCoreServices, initCoreServices } from '@core/createCoreServices';
import { registerAllPlugins } from '@plugins/index';
import { ContentApp } from './ContentApp';
import stylesText from './styles.css?inline';

const HOST_ID = 'devlens-host';

async function bootstrap(): Promise<void> {
  if (document.getElementById(HOST_ID)) return; // guard against double-injection

  const services = createCoreServices();
  registerAllPlugins(services.pluginManager);
  await initCoreServices(services);

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;';
  document.documentElement.appendChild(host);

  const shadowRoot = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = stylesText;
  shadowRoot.appendChild(style);

  const container = document.createElement('div');
  container.id = 'devlens-root';
  container.style.cssText = 'pointer-events:none;';
  shadowRoot.appendChild(container);

  createRoot(container).render(<ContentApp services={services} rootElement={container} />);
}

void bootstrap();
