import type { DetectionMatch } from '@core/types';
import { useCoreServices } from '@hooks/index';
import { PluginPopupShell } from '@components/PluginPopupShell';

export interface ActivePopupState {
  pluginId: string;
  seedValue?: string;
  match?: DetectionMatch;
}

interface PluginPopupHostProps {
  active: ActivePopupState | null;
  onClose: () => void;
}

/** Docks the active plugin's popup to the bottom-right of the viewport. */
export function PluginPopupHost({ active, onClose }: PluginPopupHostProps): JSX.Element | null {
  const services = useCoreServices();
  if (!active) return null;

  const plugin = services.pluginManager.get(active.pluginId);
  if (!plugin?.PopupComponent) return null;
  const PopupComponent = plugin.PopupComponent;

  return (
    <div className="pointer-events-auto fixed bottom-4 right-4 z-[2147483400]">
      <PluginPopupShell metadata={plugin.metadata} onClose={onClose}>
        <PopupComponent
          match={active.match}
          seedValue={active.seedValue}
          onClose={onClose}
          services={services}
        />
      </PluginPopupShell>
    </div>
  );
}
