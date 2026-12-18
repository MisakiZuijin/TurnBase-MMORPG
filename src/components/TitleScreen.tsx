import React, { useMemo, useState } from 'react';
import { JOB_LIST, JOBS, WEAPON_TYPE_LABELS } from '../data/jobs';
import { JobId, ScreenMode } from '../types/game';
import { getSpriteDataUrl } from '../engine/sprites';
import { audio } from '../engine/audio';

interface TitleScreenProps {
  mode: 'TITLE' | 'CREATE';
  hasSave: boolean;
  onGoCreate: () => void;
  onBackTitle: () => void;
  onContinue: () => void;
  onStartNew: (name: string, jobId: JobId) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  mode,
  hasSave,
  onGoCreate,
  onBackTitle,
  onContinue,
  onStartNew,
}) => {
  const [heroName, setHeroName] = useState('Kaelen');
  const [selectedJob, setSelectedJob] = useState<JobId>('knight');

  const activeJobDef = JOBS[selectedJob];

  const spriteUrls = useMemo(() => {
    const map: Record<string, string> = {};
    JOB_LIST.forEach((j) => {
      map[j.id] = getSpriteDataUrl(`job_${j.id}`);
    });
    return map;
  }, []);

  if (mode === 'TITLE') {
    return (
      <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-6 py-12 bg-gradient-to-b from-[#0d0b09]/70 via-[#0d0b09]/45 to-[#0d0b09]/88">
        <div className="text-xs tracking-[0.22em] text-[#c8b392] uppercase">
          Dunia Terbuka Taktis · HD-2D Medieval RPG
        </div>

        <div className="flex flex-col items-center text-center max-w-2xl">
          {/* Bespoke inline SVG medieval crest */}
          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            fill="none"
            className="mb-4"
            aria-hidden="true"
          >
            <path
              d="M32 4L54 14V31C54 45.5 44.2 55.6 32 60C19.8 55.6 10 45.5 10 31V14L32 4Z"
              fill="#1b1510"
              stroke="#d4a24c"
              strokeWidth="2.5"
            />
            <path d="M32 13V49" stroke="#f5d78e" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M23 23H41" stroke="#f5d78e" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="32" cy="23" r="3" fill="#d4a24c" />
            <path d="M26 43L32 50L38 43" stroke="#d4a24c" strokeWidth="2" strokeLinecap="round" />
          </svg>

          <h1 className="font-display text-5xl md:text-6xl font-extrabold tracking-wider text-[#f7ebd4] drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
            KRONIK VALDRIS
          </h1>
          <p className="mt-3 text-sm md:text-base text-[#d5c5ab] max-w-lg leading-relaxed">
            Jelajahi enam wilayah terbuka, kuasai sepuluh Job bebas, kelola perbekalan, bongkar peti harta karun, dan pimpin party melawan penguasa kegelapan.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => {
                audio.uiClick();
                onGoCreate();
              }}
              className="px-7 py-3 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-sm tracking-wide rounded border border-[#f5d78e]/60 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              Mulai Petualangan Baru
            </button>
            {hasSave && (
              <button
                onClick={() => {
                  audio.uiClick();
                  onContinue();
                }}
                className="px-6 py-3 bg-[#1d1712] hover:bg-[#2a2119] text-[#f3e6cf] font-semibold text-sm tracking-wide rounded border border-[#6b5336] transition-colors cursor-pointer whitespace-nowrap"
              >
                Lanjutkan Permainan
              </button>
            )}
          </div>
        </div>

        <div className="text-xs text-[#b8a58a] text-center font-mono-num">
          WASD / Klik Kotak: Gerak &amp; Serang · 1–8: Skill &amp; Item · C I K B Q M: Panel · Spasi: Tunggu Giliran
        </div>
      </div>
    );
  }

  // CREATE CHARACTER SCREEN
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 md:p-6 bg-[#0d0b09]/82 overflow-y-auto">
      <div className="w-full max-w-5xl bg-[#16120e] border border-[#4a3a28] rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#34291d] bg-[#1c1611]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f4e6cc]">Pendaftaran Petualang Valdris</h2>
            <p className="text-xs text-[#a8957a] mt-0.5">
              Pilih 1 dari 10 Job awal · Multi-Job &amp; Cross-Class Passive dapat dibuka di Guild Petualang
            </p>
          </div>
          <button
            onClick={() => {
              audio.uiClick();
              onBackTitle();
            }}
            className="px-3.5 py-1.5 text-xs font-medium text-[#cbbba0] hover:text-white border border-[#4a3a28] rounded hover:bg-[#2a2118] cursor-pointer whitespace-nowrap"
          >
            Kembali
          </button>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* Left: Name + 10 Job Grid */}
          <div className="lg:col-span-7 p-5 border-b lg:border-b-0 lg:border-r border-[#34291d] flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#c8b392] mb-1.5">
                Nama Karakter
              </label>
              <input
                type="text"
                maxLength={18}
                value={heroName}
                onChange={(e) => setHeroName(e.target.value)}
                placeholder="Masukkan nama petualang..."
                className="w-full px-3.5 py-2 bg-[#0f0c09] border border-[#4a3a28] rounded text-sm text-[#f4e6cc] focus:outline-none focus:border-[#d4a24c]"
              />
            </div>

            <div>
              <div className="text-xs font-semibold text-[#c8b392] mb-2">
                Pilih Job Awal (10 Kelas Tersedia)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
                {JOB_LIST.map((job) => {
                  const active = job.id === selectedJob;
                  return (
                    <button
                      key={job.id}
                      onClick={() => {
                        audio.uiClick();
                        setSelectedJob(job.id);
                      }}
                      className={`flex items-center gap-3 p-2.5 rounded border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2a2016] border-[#d4a24c] text-[#fef3d6]'
                          : 'bg-[#120e0b] border-[#2e241a] text-[#bfb097] hover:bg-[#1c1610] hover:border-[#4a3a28]'
                      }`}
                    >
                      <img
                        src={spriteUrls[job.id]}
                        alt={job.name}
                        className="w-10 h-11 pixelated shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{job.name}</div>
                        <div className="text-[11px] text-[#9c8a70] truncate">{job.role}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Selected Job Preview */}
          <div className="lg:col-span-5 p-5 bg-[#120e0b] flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-[#2e241a]">
                <div className="w-20 h-22 bg-[#1c1610] border border-[#4a3a28] rounded flex items-center justify-center shrink-0">
                  <img
                    src={spriteUrls[activeJobDef.id]}
                    alt={activeJobDef.name}
                    className="w-16 h-18 pixelated animate-float-slow"
                  />
                </div>
                <div>
                  <div className="text-xs text-[#d4a24c] font-semibold">{activeJobDef.role}</div>
                  <h3 className="font-display text-2xl font-bold text-[#f7ebd4]">{activeJobDef.name}</h3>
                  <div className="text-xs text-[#a8957a] mt-0.5">
                    Senjata Utama: {activeJobDef.preferredWeapons.map((w) => WEAPON_TYPE_LABELS[w]).join(', ')}
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#cfc0a8] leading-relaxed">{activeJobDef.description}</p>

              {/* Base Stats */}
              <div>
                <div className="text-xs font-semibold text-[#c8b392] mb-2">Statistik Dasar</div>
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {(['str', 'dex', 'int', 'vit', 'agi', 'wis', 'luk'] as const).map((st) => (
                    <div key={st} className="bg-[#1b1510] border border-[#31261b] rounded py-1.5">
                      <div className="text-[10px] text-[#9b896f] uppercase">{st}</div>
                      <div className="text-sm font-bold font-mono-num text-[#f3e6cf]">
                        {activeJobDef.baseStats[st]}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Skills & Passive */}
              <div>
                <div className="text-xs font-semibold text-[#c8b392] mb-1.5">Skill Awal &amp; Pasif Cross-Class</div>
                <div className="space-y-1.5">
                  {activeJobDef.skills.slice(0, 2).map((sk) => (
                    <div key={sk.id} className="text-xs bg-[#19140f] border border-[#2d2319] rounded px-2.5 py-1.5">
                      <span className="font-semibold text-[#f3e6cf]">{sk.name}</span>
                      <span className="text-[#8e7c64]"> · {sk.description}</span>
                    </div>
                  ))}
                  <div className="text-xs bg-[#1f1810] border border-[#523d23] rounded px-2.5 py-1.5">
                    <span className="font-semibold text-[#fbbf24]">Pasif: {activeJobDef.passive.name}</span>
                    <span className="text-[#b8a58a]"> · {activeJobDef.passive.description}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#2e241a]">
              <div className="text-[11px] text-[#9c8a70] mb-3">
                Bekal Awal: Senjata Job · Zirah Kulit · Roti &amp; Air · Ramuan HP/MP · 2 Lockpick · 1 Kunci Perunggu
              </div>
              <button
                onClick={() => {
                  audio.levelUp();
                  onStartNew(heroName, selectedJob);
                }}
                className="w-full py-3 bg-[#c88d32] hover:bg-[#dba142] text-[#140f0a] font-bold text-sm tracking-wide rounded border border-[#f5d78e]/60 transition-transform active:scale-[0.99] cursor-pointer"
              >
                Masuk ke Desa Valdris sebagai {activeJobDef.name}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
