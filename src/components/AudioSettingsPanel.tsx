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
    key: 'master' | 'bgm' | 'sfx';
    value: number;
    icon: React.ReactNode;
    accent: string;
    onChange: (val: number) => void;
  }[] = [
    {
      label: 'Master Volume',
      key: 'master',
      value: settings.master,
      icon: <Volume2 className="w-3.5 h-3.5 text-amber-300" />,
      accent: 'accent-amber-400',
      onChange: (val) => audio.setMasterVolume(val),
    },
    {
      label: 'BGM Volume',
      key: 'bgm',
      value: settings.bgm,
      icon: <Music className="w-3.5 h-3.5 text-sky-300" />,
      accent: 'accent-sky-400',
      onChange: (val) => audio.setBgmVolume(val),
    },
    {
      label: 'SFX Volume',
      key: 'sfx',
      value: settings.sfx,
      icon: <Sparkles className="w-3.5 h-3.5 text-emerald-300" />,
      accent: 'accent-emerald-400',
      onChange: (val) => audio.setSfxVolume(val),
    },
  ];

  return (
    <div
      className={`bg-[#19130e] border border-[#3d3022] rounded ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-bold text-[#f3e5c9]">Audio & Volume Controls</h4>
          <p className="text-[11px] text-[#9f8d72]">
            Enhanced +50% dynamic audio mix with compressor protection. Saved automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => audio.toggleMute()}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer transition-colors ${
            settings.muted
              ? 'bg-red-950/60 border-red-700/70 text-red-200 hover:bg-red-900/60'
              : 'bg-[#261d14] border-[#523f2b] text-amber-200 hover:bg-[#34281c]'
          }`}
        >
          {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{settings.muted ? 'Muted' : 'Sound On'}</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {sliders.map((s) => (
          <div key={s.key} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[#e6d5b8]">
                {s.icon}
                {s.label}
              </span>
              <span className="font-mono-num text-amber-300 font-bold tabular-nums">
                {settings.muted ? '0%' : `${Math.round(s.value * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(s.value * 100)}
              onChange={(e) => s.onChange(Number(e.target.value) / 100)}
              className={`w-full h-1.5 bg-[#2c2219] rounded-lg cursor-pointer ${s.accent}`}
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-1.5 border-t border-[#2d2319]">
        <span className="text-[10px] text-[#8d7c63]">
          Test combat chime & fanfare balance
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => audio.guardClang()}
            className="px-2.5 py-1 rounded bg-[#241b13] hover:bg-[#32261b] border border-[#4a3927] text-[11px] font-semibold text-[#e6d5b8] cursor-pointer"
          >
            Test SFX
          </button>
          <button
            type="button"
            onClick={() => audio.baseLevelUp()}
            className="px-2.5 py-1 rounded bg-[#2b2013] hover:bg-[#3a2b19] border border-[#6e522d] text-[11px] font-semibold text-amber-200 cursor-pointer"
          >
            Test Fanfare
          </button>
        </div>
      </div>
    </div>
  );
};
