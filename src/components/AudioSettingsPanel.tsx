import React, { useEffect, useState } from 'react';
import { audio, AudioVolumeSettings } from '../engine/audio';
import { Music, Sparkles, Volume2, VolumeX } from 'lucide-react';

interface AudioSettingsPanelProps {
  compact?: boolean;
}

export const AudioSettingsPanel: React.FC<AudioSettingsPanelProps> = ({ compact }) => {
  const [settings, setSettings] = useState<AudioVolumeSettings>(() => audio.getSettings());

  useEffect(() => {
    return audio.subscribe(setSettings);
  }, []);

  const sliders: {
    label: string;
    desc: string;
    key: 'master' | 'bgm' | 'sfx';
    value: number;
    icon: React.ReactNode;
    accent: string;
    barColor: string;
    onChange: (val: number) => void;
  }[] = [
    {
      label: 'Master Volume',
      desc: 'Overall game output level',
      key: 'master',
      value: settings.master,
      icon: <Volume2 className="w-4 h-4 text-amber-300" />,
      accent: 'accent-amber-400',
      barColor: 'text-amber-300',
      onChange: (val) => audio.setMasterVolume(val),
    },
    {
      label: 'Music (BGM)',
      desc: 'Town themes, exploration & boss tracks',
      key: 'bgm',
      value: settings.bgm,
      icon: <Music className="w-4 h-4 text-sky-300" />,
      accent: 'accent-sky-400',
      barColor: 'text-sky-300',
      onChange: (val) => audio.setBgmVolume(val),
    },
    {
      label: 'Sound Effects (SFX)',
      desc: 'Combat hits, skills, chimes & UI clicks',
      key: 'sfx',
      value: settings.sfx,
      icon: <Sparkles className="w-4 h-4 text-emerald-300" />,
      accent: 'accent-emerald-400',
      barColor: 'text-emerald-300',
      onChange: (val) => audio.setSfxVolume(val),
    },
  ];

  return (
    <div
      className={`bg-[#17120d] border border-[#3d3022] rounded-lg ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      {/* Header Row + Master Mute Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#2c2218]">
        <div>
          <h4 className="font-display text-sm font-bold text-[#f7ebd4]">Audio Mixer</h4>
          <p className="text-[11px] text-[#9f8d72]">
            Changes apply immediately and are saved automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => audio.toggleMute()}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-bold cursor-pointer transition-colors ${
            settings.muted
              ? 'bg-rose-950/65 border-rose-600/70 text-rose-200 hover:bg-rose-900/60'
              : 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200 hover:bg-emerald-900/50'
          }`}
        >
          {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{settings.muted ? 'Muted' : 'Sound On'}</span>
        </button>
      </div>

      {/* Volume Sliders */}
      <div className="space-y-2.5">
        {sliders.map((s) => (
          <div
            key={s.key}
            className="px-3 py-2.5 rounded-md bg-[#120e0a] border border-[#2c2117] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="shrink-0">{s.icon}</span>
                <div className="min-w-0">
                  <div className="font-semibold text-[#f0e2c8] leading-tight">{s.label}</div>
                  {!compact && (
                    <div className="text-[10px] text-[#8d7c63] truncate">{s.desc}</div>
                  )}
                </div>
              </div>
              <span className={`font-mono-num font-bold tabular-nums shrink-0 ${s.barColor}`}>
                {settings.muted ? '0%' : `${Math.round(s.value * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              disabled={settings.muted}
              value={Math.round(s.value * 100)}
              onChange={(e) => s.onChange(Number(e.target.value) / 100)}
              className={`w-full h-1.5 bg-[#2c2219] rounded-lg cursor-pointer disabled:opacity-35 ${s.accent}`}
            />
          </div>
        ))}
      </div>

      {/* Audio Preview Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2c2218]">
        <span className="text-[11px] text-[#9b896f]">Preview sound balance</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => audio.guardClang()}
            className="px-3 py-1.5 rounded-md bg-[#221a12] hover:bg-[#302419] border border-[#4a3927] text-[11px] font-semibold text-[#e6d5b8] cursor-pointer transition-colors"
          >
            Test SFX
          </button>
          <button
            type="button"
            onClick={() => audio.baseLevelUp()}
            className="px-3 py-1.5 rounded-md bg-[#2a1f12] hover:bg-[#3a2b19] border border-[#6e522d] text-[11px] font-semibold text-amber-200 cursor-pointer transition-colors"
          >
            Test Fanfare
          </button>
        </div>
      </div>
    </div>
  );
};
