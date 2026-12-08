import React, { useEffect, useState } from "react";
import { TacticsArena } from "./components/TacticsArena";
import { UniversePortal } from "./components/UniversePortal";
import { audioManager } from "./lib/audio";
import {
  type ControlMode,
  persistControlMode,
  resolveInitialControlMode,
} from "./lib/controlMode";
import { FirebaseProvider } from "./lib/firebase";

function shouldAutostart(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.get("autostart") === "1";
}

export const App: React.FC = () => {
  const [controlMode, setControlMode] = useState<ControlMode>(() => resolveInitialControlMode());
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [enteredArena, setEnteredArena] = useState<boolean>(() => shouldAutostart());

  useEffect(() => {
    persistControlMode(controlMode);
  }, [controlMode]);

  const handleToggleAudio = () => {
    setAudioEnabled((prev) => {
      const next = !prev;
      audioManager.setEnabled(next);
      return next;
    });
  };

  return (
    <FirebaseProvider>
      {enteredArena ? (
        <TacticsArena
          controlMode={controlMode}
          onChangeControlMode={setControlMode}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
        />
      ) : (
        <UniversePortal
          controlMode={controlMode}
          onChangeControlMode={setControlMode}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          onEnterArena={() => setEnteredArena(true)}
        />
      )}
    </FirebaseProvider>
  );
};

export default App;
