import { Keyboard, Moon, Paintbrush, Sun } from 'lucide-react';
import type { ThemeMode } from '../tools/keybinds/types';

interface AppHeaderProps {
  activeTool: 'keybinds' | 'skin';
  onSelectTool: (tool: 'keybinds' | 'skin') => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function AppHeader({ activeTool, onSelectTool, theme, onToggleTheme }: AppHeaderProps) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, transparent)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-[1680px] items-center justify-between px-4 py-3 sm:px-6 2xl:px-8">
        <div className="flex items-center gap-5">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="CraftLab" className="h-8 w-8 rounded-lg shadow-xs" />
            <span className="font-pixel text-base leading-none tracking-tight">CRAFTLAB</span>
          </div>

          {/* Unified Tool Tabs */}
          <nav
            className="flex items-center gap-1 rounded-lg p-1"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            <button
              type="button"
              onClick={() => onSelectTool('keybinds')}
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm"
              style={
                activeTool === 'keybinds'
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.16)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <Keyboard
                className="h-4 w-4"
                style={{ color: activeTool === 'keybinds' ? 'var(--accent)' : undefined }}
              />
              <span>PvP Keybinds</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTool('skin')}
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm"
              style={
                activeTool === 'skin'
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.16)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <Paintbrush
                className="h-4 w-4"
                style={{ color: activeTool === 'skin' ? 'var(--accent)' : undefined }}
              />
              <span>Skin Recolor</span>
            </button>
          </nav>
        </div>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-indigo-500" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
