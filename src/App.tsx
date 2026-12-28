import { useEffect, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { KeybindsPlanner } from './tools/keybinds/KeybindsPlanner';
import { loadTheme, saveTheme } from './tools/keybinds/storage';
import type { ThemeMode } from './tools/keybinds/types';
import { SkinRecolorEditor } from './tools/skin/SkinRecolorEditor';
import { loadActiveTool, saveActiveTool } from './tools/skin/storage';

export default function App() {
  const [activeTool, setActiveTool] = useState<'keybinds' | 'skin'>(() => loadActiveTool());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveActiveTool(activeTool);
  }, [activeTool]);

  return (
    <div className="min-h-screen">
      <AppHeader
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      <main>
        {activeTool === 'keybinds' ? (
          <KeybindsPlanner theme={theme} />
        ) : (
          <SkinRecolorEditor theme={theme} />
        )}
      </main>
    </div>
  );
}
