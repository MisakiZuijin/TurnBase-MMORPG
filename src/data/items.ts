import { CraftingRecipe, ItemAffix, ItemInstance, ItemTemplate, Rarity } from '../types/game';

export const RARITY_CONFIG: Record<Rarity, { label: string; color: string; bg: string; mult: number }> = {
  common: { label: 'Umum', color: '#cbd5e1', bg: '#334155', mult: 1.0 },
  uncommon: { label: 'Tidak Umum', color: '#4ade80', bg: '#14532d', mult: 1.14 },
  rare: { label: 'Langka', color: '#60a5fa', bg: '#1e3a8a', mult: 1.3 },
  epic: { label: 'Epik', color: '#c084fc', bg: '#581c87', mult: 1.5 },
  legendary: { label: 'Legendaris', color: '#fbbf24', bg: '#78350f', mult: 1.75 },
};

export const ITEM_TEMPLATES: Record<string, ItemTemplate> = {
  // === WEAPONS (rebalanced / slightly nerfed for tighter progression) ===
  wpn_sword_iron: {
    id: 'wpn_sword_iron', name: 'Pedang Besi Valdris', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Pedang baja seimbang untuk Ksatria dan prajurit garis depan.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'sword', range: 1, atk: 8, def: 1, crit: 4,
  },
  wpn_sword_silver: {
    id: 'wpn_sword_silver', name: 'Pedang Perak Fajar', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Bilah berlapis perak murni, sangat efektif melawan kegelapan.', baseValue: 210, stackable: false,
    rarity: 'rare', minLevel: 7, weaponType: 'sword', range: 1, atk: 18, def: 3, crit: 7,
  },
  wpn_sword_dragon: {
    id: 'wpn_sword_dragon', name: 'Pedang Api Ignis', category: 'weapon', spriteKey: 'icon_sword',
    description: 'Pedang legendaris yang ditempa dari sisik naga vulkanik.', baseValue: 680, stackable: false,
    rarity: 'legendary', minLevel: 15, weaponType: 'sword', range: 1, atk: 34, mag: 10, def: 5, crit: 11,
  },
  wpn_axe_iron: {
    id: 'wpn_axe_iron', name: 'Kapak Perang Besi', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Kapak dua tangan berat dengan daya tebas menghancurkan.', baseValue: 60, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'axe', range: 1, atk: 9, crit: 5,
  },
  wpn_axe_obsidian: {
    id: 'wpn_axe_obsidian', name: 'Kapak Obsidian Merah', category: 'weapon', spriteKey: 'icon_axe',
    description: 'Bilah obsidian tajam yang menyala hangat oleh bara bumi.', baseValue: 320, stackable: false,
    rarity: 'epic', minLevel: 11, weaponType: 'axe', range: 1, atk: 27, crit: 9,
  },
  wpn_bow_hunter: {
    id: 'wpn_bow_hunter', name: 'Busur Pemburu Kayu Ek', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Busur lentur untuk serangan presisi jarak jauh.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'bow', range: 4, atk: 8, crit: 8,
  },
  wpn_bow_elven: {
    id: 'wpn_bow_elven', name: 'Busur Angin Rimba', category: 'weapon', spriteKey: 'icon_bow',
    description: 'Busur panjang ringan berakurasi mematikan untuk pemanah berpengalaman.', baseValue: 230, stackable: false,
    rarity: 'rare', minLevel: 6, weaponType: 'bow', range: 5, atk: 18, crit: 12,
  },
  wpn_dagger_shadow: {
    id: 'wpn_dagger_shadow', name: 'Belati Bayangan', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Belati tipis berujung tajam, unggul dalam serangan kritis.', baseValue: 50, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'dagger', range: 1, atk: 7, crit: 11,
  },
  wpn_dagger_alch: {
    id: 'wpn_dagger_alch', name: 'Belati Peracik', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Belati beralur khusus untuk meneteskan ramuan racun.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'dagger', range: 1, atk: 6, mag: 6, crit: 8,
  },
  wpn_dagger_viper: {
    id: 'wpn_dagger_viper', name: 'Belati Taring Rawa', category: 'weapon', spriteKey: 'icon_dagger',
    description: 'Belati epik berlapis kristal racun dari Rawa Terkutuk.', baseValue: 310, stackable: false,
    rarity: 'epic', minLevel: 10, weaponType: 'dagger', range: 1, atk: 21, mag: 8, crit: 16,
  },
  wpn_staff_apprentice: {
    id: 'wpn_staff_apprentice', name: 'Tongkat Kristal Aether', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Menyalurkan energi sihir murni bagi penyihir pemula.', baseValue: 60, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'staff', range: 3, atk: 3, mag: 10, crit: 5,
  },
  wpn_staff_arcane: {
    id: 'wpn_staff_arcane', name: 'Tongkat Bintang Kuno', category: 'weapon', spriteKey: 'icon_staff',
    description: 'Relik penyihir kuno yang melipatgandakan daya ledak elemen.', baseValue: 330, stackable: false,
    rarity: 'epic', minLevel: 11, weaponType: 'staff', range: 4, atk: 6, mag: 27, maxMp: 18, crit: 9,
  },
  wpn_mace_oak: {
    id: 'wpn_mace_oak', name: 'Gada Suci Kayu Besi', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Senjata para Pendeta yang diberkati untuk memukul mundur undead.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'mace', range: 1, atk: 7, mag: 8, crit: 4,
  },
  wpn_mace_sun: {
    id: 'wpn_mace_sun', name: 'Gada Mentari Valdris', category: 'weapon', spriteKey: 'icon_mace',
    description: 'Memancarkan cahaya hangat yang memperkuat sihir penyembuhan.', baseValue: 235, stackable: false,
    rarity: 'rare', minLevel: 7, weaponType: 'mace', range: 1, atk: 15, mag: 18, maxMp: 12, crit: 6,
  },
  wpn_hammer_forge: {
    id: 'wpn_hammer_forge', name: 'Palu Tungku Berat', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Palu baja padat milik Pandai Besi untuk meremukkan zirah.', baseValue: 60, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'hammer', range: 1, atk: 9, def: 1, crit: 5,
  },
  wpn_hammer_titan: {
    id: 'wpn_hammer_titan', name: 'Palu Golem Magma', category: 'weapon', spriteKey: 'icon_hammer',
    description: 'Palu raksasa dengan inti bara yang menghancurkan batu sekalipun.', baseValue: 360, stackable: false,
    rarity: 'epic', minLevel: 12, weaponType: 'hammer', range: 1, atk: 29, def: 4, crit: 8,
  },
  wpn_grimoire_bone: {
    id: 'wpn_grimoire_bone', name: 'Grimoire Tulang', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Kitab kelam untuk memanggil sekutu tengkorak dan menyerap nyawa.', baseValue: 65, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'grimoire', range: 3, atk: 3, mag: 10, maxMp: 8, crit: 5,
  },
  wpn_grimoire_abyss: {
    id: 'wpn_grimoire_abyss', name: 'Kitab Roh Terkutuk', category: 'weapon', spriteKey: 'icon_grimoire',
    description: 'Grimoire kuno berisi mantra terlarang dari ruang bawah tanah.', baseValue: 340, stackable: false,
    rarity: 'epic', minLevel: 11, weaponType: 'grimoire', range: 4, atk: 5, mag: 27, maxMp: 22, crit: 9,
  },
  wpn_lute_traveler: {
    id: 'wpn_lute_traveler', name: 'Kecapi Pengelana', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Kecapi kayu kenari yang memancarkan gelombang nada tajam.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, weaponType: 'lute', range: 3, atk: 6, mag: 7, crit: 8,
  },
  wpn_lute_royal: {
    id: 'wpn_lute_royal', name: 'Kecapi Emas Bangsawan', category: 'weapon', spriteKey: 'icon_lute',
    description: 'Alat musik langka yang menggetarkan semangat dan mengacaukan lawan.', baseValue: 230, stackable: false,
    rarity: 'rare', minLevel: 7, weaponType: 'lute', range: 4, atk: 12, mag: 18, crit: 10,
  },

  // === ARMOR, HELM, BOOTS, ACCESSORIES (rebalanced / slightly nerfed) ===
  arm_cloth_novice: {
    id: 'arm_cloth_novice', name: 'Jubah Kain Pengelana', category: 'armor', spriteKey: 'icon_armor',
    description: 'Jubah ringan nyaman bagi Penyihir, Nekromanser, dan Pendeta.', baseValue: 45, stackable: false,
    rarity: 'common', minLevel: 1, armorClass: 'light', def: 3, mag: 3, maxMp: 10,
  },
  arm_leather: {
    id: 'arm_leather', name: 'Zirah Kulit Pengelana', category: 'armor', spriteKey: 'icon_armor',
    description: 'Zirah sedang serbaguna untuk hutan dan padang rumput.', baseValue: 55, stackable: false,
    rarity: 'common', minLevel: 1, armorClass: 'medium', def: 4, maxHp: 12,
  },
  arm_iron_guard: {
    id: 'arm_iron_guard', name: 'Zirah Besi Penjaga', category: 'armor', spriteKey: 'icon_armor',
    description: 'Zirah berat awal khusus Ksatria, Amukan, dan Pandai Besi.', baseValue: 110, stackable: false,
    rarity: 'uncommon', minLevel: 4, armorClass: 'heavy', def: 9, maxHp: 24,
  },
  arm_chainmail: {
    id: 'arm_chainmail', name: 'Zirah Rantai Baja', category: 'armor', spriteKey: 'icon_armor',
    description: 'Zirah sedang solid untuk penjelajah tingkat menengah.', baseValue: 165, stackable: false,
    rarity: 'uncommon', minLevel: 5, armorClass: 'medium', def: 10, maxHp: 28,
  },
  arm_robe_mystic: {
    id: 'arm_robe_mystic', name: 'Jubah Aether Malam', category: 'armor', spriteKey: 'icon_armor',
    description: 'Jubah penyihir langka yang memperkuat sihir dan cadangan Mana.', baseValue: 220, stackable: false,
    rarity: 'rare', minLevel: 7, armorClass: 'light', def: 7, mag: 9, maxMp: 28,
  },
  arm_plate_royal: {
    id: 'arm_plate_royal', name: 'Zirah Lempeng Valdris', category: 'armor', spriteKey: 'icon_armor',
    description: 'Zirah berat tertinggi untuk garis depan di dungeon & gunung api.', baseValue: 380, stackable: false,
    rarity: 'epic', minLevel: 11, armorClass: 'heavy', def: 19, maxHp: 58,
  },
  helm_cloth_hood: {
    id: 'helm_cloth_hood', name: 'Tudung Kain Aether', category: 'helm', spriteKey: 'icon_helm',
    description: 'Tudung ringan yang menjaga fokus merapal mantra.', baseValue: 45, stackable: false,
    rarity: 'common', minLevel: 1, armorClass: 'light', def: 2, mag: 2, maxMp: 8,
  },
  helm_iron: {
    id: 'helm_iron', name: 'Ketopong Besi', category: 'helm', spriteKey: 'icon_helm',
    description: 'Pelindung kepala baja untuk kelas zirah sedang & berat.', baseValue: 75, stackable: false,
    rarity: 'common', minLevel: 3, armorClass: 'medium', def: 4, maxHp: 10,
  },
  helm_steel_heavy: {
    id: 'helm_steel_heavy', name: 'Ketopong Baja Ksatria', category: 'helm', spriteKey: 'icon_helm',
    description: 'Ketopong berat kokoh penahan serangan Boss.', baseValue: 185, stackable: false,
    rarity: 'rare', minLevel: 8, armorClass: 'heavy', def: 9, maxHp: 24,
  },
  helm_crown_sage: {
    id: 'helm_crown_sage', name: 'Mahkota Bijak Kuno', category: 'helm', spriteKey: 'icon_helm',
    description: 'Lingkar kepala berhias safir untuk pengguna sihir tingkat tinggi.', baseValue: 250, stackable: false,
    rarity: 'rare', minLevel: 10, armorClass: 'light', def: 6, mag: 10, maxMp: 22,
  },
  boots_traveler: {
    id: 'boots_traveler', name: 'Sepatu Kulit Cepat', category: 'boots', spriteKey: 'icon_boots',
    description: 'Nyaman dipakai semua petualang pemula.', baseValue: 45, stackable: false,
    rarity: 'common', minLevel: 1, armorClass: 'all', def: 2, crit: 2,
  },
  boots_steel: {
    id: 'boots_steel', name: 'Sepatu Baja Tempa', category: 'boots', spriteKey: 'icon_boots',
    description: 'Sepatu perang berlapis besi untuk kelas zirah berat.', baseValue: 160, stackable: false,
    rarity: 'uncommon', minLevel: 6, armorClass: 'heavy', def: 7, maxHp: 18,
  },
  boots_wind: {
    id: 'boots_wind', name: 'Sepatu Langkah Angin', category: 'boots', spriteKey: 'icon_boots',
    description: 'Ditenun bulu elang untuk kelincahan tinggi.', baseValue: 215, stackable: false,
    rarity: 'rare', minLevel: 8, armorClass: 'medium', def: 6, crit: 6, maxHp: 14,
  },
  acc_shield_buckler: {
    id: 'acc_shield_buckler', name: 'Perisai Bundar Kayu Besi', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Perisai ringan penambah pertahanan (khusus zirah sedang/berat).', baseValue: 85, stackable: false,
    rarity: 'uncommon', minLevel: 3, armorClass: 'medium', def: 5, maxHp: 16,
  },
  acc_ring_luck: {
    id: 'acc_ring_luck', name: 'Cincin Keberuntungan', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Meningkatkan peluang kritis dan kekuatan untuk semua Job.', baseValue: 180, stackable: false,
    rarity: 'rare', minLevel: 5, armorClass: 'all', crit: 7, atk: 4, mag: 4,
  },
  acc_amulet_dragon: {
    id: 'acc_amulet_dragon', name: 'Jimat Jantung Naga', category: 'accessory', spriteKey: 'icon_ring',
    description: 'Relik legendaris yang berdenyut dengan kekuatan api purba.', baseValue: 640, stackable: false,
    rarity: 'legendary', minLevel: 14, armorClass: 'all', atk: 12, mag: 12, def: 9, maxHp: 50, maxMp: 24, crit: 9,
  },

  // === POTIONS & BUFF ELIXIRS ===
  pot_hp_small: {
    id: 'pot_hp_small', name: 'Ramuan HP Kecil', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Memulihkan 45 HP secara instan.', baseValue: 20, stackable: true, rarity: 'common', healHp: 45,
  },
  pot_hp_med: {
    id: 'pot_hp_med', name: 'Ramuan HP Sedang', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Memulihkan 100 HP secara instan.', baseValue: 55, stackable: true, rarity: 'uncommon', healHp: 100,
  },
  pot_hp_large: {
    id: 'pot_hp_large', name: 'Ramuan HP Besar', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Memulihkan 210 HP secara instan.', baseValue: 110, stackable: true, rarity: 'rare', healHp: 210,
  },
  pot_mp_small: {
    id: 'pot_mp_small', name: 'Ramuan MP Biru', category: 'potion', spriteKey: 'icon_potion_blue',
    description: 'Memulihkan 45 MP untuk merapal skill.', baseValue: 25, stackable: true, rarity: 'common', healMp: 45,
  },
  pot_stamina: {
    id: 'pot_stamina', name: 'Tonik Stamina', category: 'potion', spriteKey: 'icon_potion_green',
    description: 'Memulihkan 60 Stamina dan 15 Haus.', baseValue: 22, stackable: true, rarity: 'common', healStamina: 60, thirstRestore: 15,
  },
  pot_full_elixir: {
    id: 'pot_full_elixir', name: 'Eliksir Penuh', category: 'potion', spriteKey: 'icon_potion_gold',
    description: 'Memulihkan penuh HP, MP, dan Stamina serta menghapus semua racun.', baseValue: 240, stackable: true, rarity: 'epic',
    healHp: 999, healMp: 999, healStamina: 999, cureStatus: ['poison', 'burn', 'bleed', 'curse', 'slow'],
  },
  pot_antidote: {
    id: 'pot_antidote', name: 'Penawar Racun', category: 'potion', spriteKey: 'icon_potion_green',
    description: 'Menyembuhkan status Racun & Kutukan segera.', baseValue: 24, stackable: true, rarity: 'common',
    cureStatus: ['poison', 'curse'], healHp: 15,
  },
  pot_bandage: {
    id: 'pot_bandage', name: 'Perban Herbal', category: 'potion', spriteKey: 'icon_potion_red',
    description: 'Menghentikan Pendarahan & Luka Bakar serta memulihkan 25 HP.', baseValue: 22, stackable: true, rarity: 'common',
    cureStatus: ['bleed', 'burn'], healHp: 25,
  },
  pot_buff_str: {
    id: 'pot_buff_str', name: 'Ramuan Kekuatan', category: 'potion', spriteKey: 'icon_potion_gold',
    description: 'Meningkatkan STR (+12) selama 8 giliran.', baseValue: 45, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_str', turns: 8, power: 12 },
  },
  pot_buff_def: {
    id: 'pot_buff_def', name: 'Ramuan Kulit Besi', category: 'potion', spriteKey: 'icon_potion_gold',
    description: 'Meningkatkan DEF (+14) selama 8 giliran.', baseValue: 45, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_def', turns: 8, power: 14 },
  },
  pot_buff_agi: {
    id: 'pot_buff_agi', name: 'Ramuan Kilat', category: 'potion', spriteKey: 'icon_potion_blue',
    description: 'Meningkatkan AGI & Dodge (+12) selama 8 giliran.', baseValue: 45, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_agi', turns: 8, power: 12 },
  },
  pot_buff_int: {
    id: 'pot_buff_int', name: 'Ramuan Fokus Aether', category: 'potion', spriteKey: 'icon_potion_purple',
    description: 'Meningkatkan INT & Crit (+12) selama 8 giliran.', baseValue: 48, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'buff_int', turns: 8, power: 12 },
  },
  pot_night_vision: {
    id: 'pot_night_vision', name: 'Ramuan Mata Malam', category: 'potion', spriteKey: 'icon_potion_purple',
    description: 'Menerangi kegelapan malam & dungeon selama 25 giliran.', baseValue: 35, stackable: true, rarity: 'uncommon',
    applyBuff: { type: 'night_vision', turns: 25, power: 1 },
  },

  // === UTILITY & THROWABLE FLASKS ===
  util_smoke_bomb: {
    id: 'util_smoke_bomb', name: 'Bom Asap', category: 'utility', spriteKey: 'icon_potion_purple',
    description: 'Menghapus aggro musuh dan memberi status Siluman selama 3 giliran.', baseValue: 40, stackable: true, rarity: 'uncommon',
    utilityAction: 'smoke_bomb',
  },
  util_return_scroll: {
    id: 'util_return_scroll', name: 'Gulungan Pulang', category: 'utility', spriteKey: 'icon_scroll',
    description: 'Teleportasi instan kembali ke Alun-Alun Desa Valdris.', baseValue: 50, stackable: true, rarity: 'uncommon',
    utilityAction: 'return_scroll',
  },
  util_fire_flask: {
    id: 'util_fire_flask', name: 'Labu Api Lempar', category: 'utility', spriteKey: 'icon_potion_red',
    description: 'Lempar ke kotak musuh (jarak 4): ledakan api AoE + status Terbakar.', baseValue: 42, stackable: true, rarity: 'uncommon',
    throwable: { range: 4, aoeRadius: 1, damage: 45, damageType: 'fire', status: 'burn' },
  },
  util_poison_flask: {
    id: 'util_poison_flask', name: 'Labu Racun Lempar', category: 'utility', spriteKey: 'icon_potion_green',
    description: 'Lempar ke kotak musuh (jarak 4): kabut racun AoE + status Racun.', baseValue: 42, stackable: true, rarity: 'uncommon',
    throwable: { range: 4, aoeRadius: 1, damage: 34, damageType: 'poison', status: 'poison' },
  },

  // === FOOD & DRINKS (SURVIVAL) ===
  food_bread: {
    id: 'food_bread', name: 'Roti Gandum Hangat', category: 'food', spriteKey: 'icon_food',
    description: 'Memulihkan 32 Lapar dan 10 HP.', baseValue: 12, stackable: true, rarity: 'common',
    hungerRestore: 32, healHp: 10,
  },
  food_berry: {
    id: 'food_berry', name: 'Buah Beri Hutan', category: 'food', spriteKey: 'icon_food',
    description: 'Segar dan manis. Memulihkan 16 Lapar dan 10 Haus.', baseValue: 8, stackable: true, rarity: 'common',
    hungerRestore: 16, thirstRestore: 10,
  },
  food_roast_meat: {
    id: 'food_roast_meat', name: 'Daging Panggang Bumbu', category: 'food', spriteKey: 'icon_meat',
    description: 'Memulihkan 55 Lapar, 30 HP, dan memberi buff STR (+6) selama 6 giliran.', baseValue: 32, stackable: true, rarity: 'uncommon',
    hungerRestore: 55, healHp: 30, applyBuff: { type: 'buff_str', turns: 6, power: 6 },
  },
  food_warm_soup: {
    id: 'food_warm_soup', name: 'Sup Herbal Hangat', category: 'food', spriteKey: 'icon_food',
    description: 'Memulihkan 45 Lapar, 25 Haus, 35 HP, dan 20 MP.', baseValue: 38, stackable: true, rarity: 'uncommon',
    hungerRestore: 45, thirstRestore: 25, healHp: 35, healMp: 20,
  },
  food_ration: {
    id: 'food_ration', name: 'Ransum Petualang', category: 'food', spriteKey: 'icon_food',
    description: 'Bekal padat tahan lama. Memulihkan 65 Lapar dan 35 Stamina.', baseValue: 30, stackable: true, rarity: 'common',
    hungerRestore: 65, healStamina: 35,
  },
  drink_water: {
    id: 'drink_water', name: 'Kantung Air Mata Air', category: 'drink', spriteKey: 'icon_drink',
    description: 'Jernih dan menyegarkan. Memulihkan 45 Haus dan 15 Stamina.', baseValue: 10, stackable: true, rarity: 'common',
    thirstRestore: 45, healStamina: 15,
  },
  drink_berry_juice: {
    id: 'drink_berry_juice', name: 'Jus Beri Segar', category: 'drink', spriteKey: 'icon_drink',
    description: 'Memulihkan 50 Haus, 12 Lapar, dan 25 Stamina.', baseValue: 24, stackable: true, rarity: 'uncommon',
    thirstRestore: 50, hungerRestore: 12, healStamina: 25,
  },
  drink_mead: {
    id: 'drink_mead', name: 'Ale Madu Kedai', category: 'drink', spriteKey: 'icon_drink',
    description: 'Minuman khas penginapan. Memulihkan 40 Haus, 20 MP, dan buff DEF (+6).', baseValue: 28, stackable: true, rarity: 'uncommon',
    thirstRestore: 40, healMp: 20, applyBuff: { type: 'buff_def', turns: 6, power: 6 },
  },

  // === KEYS & LOCKPICKS ===
  key_bronze: {
    id: 'key_bronze', name: 'Kunci Perunggu', category: 'key', spriteKey: 'icon_key_bronze',
    description: 'Membuka Peti Perunggu tanpa risiko.', baseValue: 35, stackable: true, rarity: 'uncommon', keyTier: 'bronze',
  },
  key_silver: {
    id: 'key_silver', name: 'Kunci Perak', category: 'key', spriteKey: 'icon_key_silver',
    description: 'Membuka Peti Perak berisi senjata & item langka.', baseValue: 85, stackable: true, rarity: 'rare', keyTier: 'silver',
  },
  key_gold: {
    id: 'key_gold', name: 'Kunci Emas', category: 'key', spriteKey: 'icon_key_gold',
    description: 'Membuka Peti Emas bernilai tinggi.', baseValue: 180, stackable: true, rarity: 'epic', keyTier: 'gold',
  },
  key_ancient: {
    id: 'key_ancient', name: 'Kunci Dungeon Kuno', category: 'key', spriteKey: 'icon_key_ancient',
    description: 'Kunci pusaka dari Mini-Boss / Boss untuk membuka Peti Kuno.', baseValue: 350, stackable: true, rarity: 'legendary', keyTier: 'ancient',
  },
  util_lockpick: {
    id: 'util_lockpick', name: 'Kawat Lockpick', category: 'key', spriteKey: 'icon_lockpick',
    description: 'Alat membongkar peti terkunci tanpa kunci (dipengaruhi DEX & skill Lockpicking).', baseValue: 18, stackable: true, rarity: 'common', utilityAction: 'lockpick',
  },

  // === CRAFTING MATERIALS ===
  mat_raw_meat: {
    id: 'mat_raw_meat', name: 'Daging Mentah', category: 'material', spriteKey: 'icon_meat',
    description: 'Masak di Api Unggun untuk membuat Daging Panggang bergizi.', baseValue: 10, stackable: true, rarity: 'common',
  },
  mat_herb: {
    id: 'mat_herb', name: 'Daun Herbal Hijau', category: 'material', spriteKey: 'icon_material',
    description: 'Bahan dasar pembuatan Ramuan HP, Sup, dan Perban.', baseValue: 12, stackable: true, rarity: 'common',
  },
  mat_swamp_shroom: {
    id: 'mat_swamp_shroom', name: 'Jamur Bercahaya Rawa', category: 'material', spriteKey: 'icon_material',
    description: 'Bahan alkemia langka dari Rawa Terkutuk untuk ramuan kuat & racun.', baseValue: 32, stackable: true, rarity: 'rare',
  },
  mat_iron_ore: {
    id: 'mat_iron_ore', name: 'Bijih Besi', category: 'material', spriteKey: 'icon_material',
    description: 'Logam mentah untuk menempa senjata, zirah, dan lockpick.', baseValue: 18, stackable: true, rarity: 'common',
  },
  mat_obsidian: {
    id: 'mat_obsidian', name: 'Bongkahan Obsidian', category: 'material', spriteKey: 'icon_material',
    description: 'Batu vulkanik super keras untuk menempa perlengkapan Epik.', baseValue: 65, stackable: true, rarity: 'epic',
  },
  mat_slime_gel: {
    id: 'mat_slime_gel', name: 'Gel Slime', category: 'material', spriteKey: 'icon_material',
    description: 'Cairan kenyal untuk bahan ramuan dan labu alkemis.', baseValue: 10, stackable: true, rarity: 'common',
  },
  mat_bone_shard: {
    id: 'mat_bone_shard', name: 'Serpihan Tulang Kuno', category: 'material', spriteKey: 'icon_material',
    description: 'Sisa tengkorak dungeon yang menyimpan energi gelap.', baseValue: 26, stackable: true, rarity: 'uncommon',
  },
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // Cooking
  {
    id: 'rec_roast_meat', name: 'Daging Panggang Bumbu', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, requiresCampfireOrTown: true, outputItemId: 'food_roast_meat', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 1 }],
    description: 'Panggang daging mentah di api unggun untuk pemulihan Lapar & buff STR.',
  },
  {
    id: 'rec_warm_soup', name: 'Sup Herbal Hangat', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, requiresCampfireOrTown: true, outputItemId: 'food_warm_soup', outputQty: 1,
    ingredients: [{ itemId: 'mat_raw_meat', qty: 1 }, { itemId: 'mat_herb', qty: 1 }],
    description: 'Memulihkan Lapar, Haus, HP, dan MP sekaligus.',
  },
  {
    id: 'rec_berry_juice', name: 'Jus Beri Segar', station: 'cooking', requiredLifeSkill: 'cooking',
    minSkillLevel: 1, outputItemId: 'drink_berry_juice', outputQty: 1,
    ingredients: [{ itemId: 'food_berry', qty: 2 }],
    description: 'Peras buah beri hutan menjadi minuman penyegar Haus & Stamina.',
  },
  // Alchemy
  {
    id: 'rec_hp_pot', name: 'Ramuan HP Sedang', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_hp_med', outputQty: 1,
    ingredients: [{ itemId: 'mat_herb', qty: 2 }, { itemId: 'mat_slime_gel', qty: 1 }],
    description: 'Racik ramuan pemulih 100 HP.',
  },
  {
    id: 'rec_mp_pot', name: 'Ramuan MP Biru', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_mp_small', outputQty: 2,
    ingredients: [{ itemId: 'mat_herb', qty: 1 }, { itemId: 'food_berry', qty: 1 }],
    description: 'Racik 2 botol Ramuan MP.',
  },
  {
    id: 'rec_antidote', name: 'Penawar Racun', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 1, outputItemId: 'pot_antidote', outputQty: 2,
    ingredients: [{ itemId: 'mat_herb', qty: 2 }],
    description: 'Sangat penting sebelum memasuki Rawa Terkutuk.',
  },
  {
    id: 'rec_fire_flask', name: 'Labu Api Lempar', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, outputItemId: 'util_fire_flask', outputQty: 2,
    ingredients: [{ itemId: 'mat_slime_gel', qty: 2 }, { itemId: 'mat_iron_ore', qty: 1 }],
    description: 'Bom api lempar AoE untuk semua Job.',
  },
  {
    id: 'rec_poison_flask', name: 'Labu Racun Lempar', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 2, outputItemId: 'util_poison_flask', outputQty: 2,
    ingredients: [{ itemId: 'mat_swamp_shroom', qty: 1 }, { itemId: 'mat_slime_gel', qty: 1 }],
    description: 'Bom racun pekat AoE.',
  },
  {
    id: 'rec_full_elixir', name: 'Eliksir Penuh', station: 'alchemy', requiredLifeSkill: 'alchemy',
    minSkillLevel: 3, outputItemId: 'pot_full_elixir', outputQty: 1,
    ingredients: [{ itemId: 'mat_swamp_shroom', qty: 2 }, { itemId: 'mat_herb', qty: 3 }],
    description: 'Ramuan puncak yang memulihkan seluruh HP, MP, dan Stamina.',
  },
  // Smithing
  {
    id: 'rec_lockpicks', name: 'Kawat Lockpick (x3)', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, outputItemId: 'util_lockpick', outputQty: 3,
    ingredients: [{ itemId: 'mat_iron_ore', qty: 1 }],
    description: 'Tempa bijih besi menjadi 3 kawat pembongkar peti.',
  },
  {
    id: 'rec_chainmail', name: 'Zirah Rantai Baja', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 1, outputItemId: 'arm_chainmail', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ore', qty: 3 }],
    description: 'Zirah menengah tangguh untuk eksplorasi hutan & dungeon.',
  },
  {
    id: 'rec_silver_sword', name: 'Pedang Perak Fajar', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 2, outputItemId: 'wpn_sword_silver', outputQty: 1,
    ingredients: [{ itemId: 'mat_iron_ore', qty: 3 }, { itemId: 'mat_bone_shard', qty: 2 }],
    description: 'Pedang langka berkualitas tinggi.',
  },
  {
    id: 'rec_obsidian_axe', name: 'Kapak Obsidian Merah', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, outputItemId: 'wpn_axe_obsidian', outputQty: 1,
    ingredients: [{ itemId: 'mat_obsidian', qty: 2 }, { itemId: 'mat_iron_ore', qty: 2 }],
    description: 'Senjata Epik dari bongkahan obsidian vulkanik.',
  },
  {
    id: 'rec_plate_royal', name: 'Zirah Lempeng Valdris', station: 'smithing', requiredLifeSkill: 'smithing',
    minSkillLevel: 3, outputItemId: 'arm_plate_royal', outputQty: 1,
    ingredients: [{ itemId: 'mat_obsidian', qty: 2 }, { itemId: 'mat_iron_ore', qty: 4 }],
    description: 'Zirah pertahanan tertinggi yang dapat ditempa.',
  },
];

const AFFIX_POOL: ItemAffix[] = [
  { label: 'Tajam', atk: 4 },
  { label: 'Ganas', atk: 6, crit: 4 },
  { label: 'Aether', mag: 5, maxMp: 10 },
  { label: 'Kokoh', def: 4, maxHp: 15 },
  { label: 'Presisi', crit: 7 },
  { label: 'Naga', atk: 7, mag: 7, def: 3 },
  { label: 'Vampir', atk: 5, maxHp: 20 },
  { label: 'Kilat', crit: 5, atk: 3 },
];

let uidCounter = 1;

export function createItemInstance(
  templateId: string,
  quantity = 1,
  overrideRarity?: Rarity
): ItemInstance {
  const tpl = ITEM_TEMPLATES[templateId];
  if (!tpl) {
    throw new Error(`Unknown item template: ${templateId}`);
  }
  const rarity = overrideRarity || tpl.rarity;
  const isEquip = ['weapon', 'helm', 'armor', 'boots', 'accessory'].includes(tpl.category);

  const affixes: ItemAffix[] = [];
  let bonusAtk = 0;
  let bonusMag = 0;
  let bonusDef = 0;
  let bonusCrit = 0;

  if (isEquip) {
    const rarityMult = RARITY_CONFIG[rarity].mult;
    if (tpl.atk) bonusAtk += Math.round(tpl.atk * (rarityMult - 1));
    if (tpl.mag) bonusMag += Math.round(tpl.mag * (rarityMult - 1));
    if (tpl.def) bonusDef += Math.round(tpl.def * (rarityMult - 1));

    const affixCount =
      rarity === 'legendary' ? 2 : rarity === 'epic' ? 2 : rarity === 'rare' || rarity === 'uncommon' ? 1 : 0;

    for (let i = 0; i < affixCount; i++) {
      const af = AFFIX_POOL[Math.floor(Math.random() * AFFIX_POOL.length)];
      if (!affixes.some((a) => a.label === af.label)) {
        affixes.push(af);
        bonusAtk += af.atk || 0;
        bonusMag += af.mag || 0;
        bonusDef += af.def || 0;
        bonusCrit += af.crit || 0;
      }
    }
  }

  const displayName =
    affixes.length > 0 && isEquip ? `${tpl.name} [${affixes[0].label}]` : tpl.name;

  return {
    uid: `itm_${Date.now().toString(36)}_${uidCounter++}_${Math.floor(Math.random() * 999)}`,
    templateId,
    name: displayName,
    rarity,
    quantity,
    affixes,
    bonusAtk,
    bonusMag,
    bonusDef,
    bonusCrit,
    durability: isEquip ? 100 : undefined,
    maxDurability: isEquip ? 100 : undefined,
  };
}

export function rollRarity(
  luckBonus = 0,
  minTier: Rarity = 'common',
  source: 'normal' | 'elite' | 'boss' | 'chest' | 'craft' = 'normal'
): Rarity {
  const order: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const luckShift = Math.min(18, luckBonus * 0.45);
  const r = Math.random() * 100;

  let picked: Rarity = 'common';
  if (source === 'normal') {
    // 68% Umum, 24% Tidak Umum, 6.5% Langka, 1.5% Epik, 0% Legendaris
    if (r < 1.5 + luckShift * 0.12) picked = 'epic';
    else if (r < 8 + luckShift * 0.4) picked = 'rare';
    else if (r < 32 + luckShift * 0.9) picked = 'uncommon';
    else picked = 'common';
  } else if (source === 'elite') {
    // 42% Tidak Umum, 38% Langka, 17% Epik, 3% Legendaris
    if (r < 3 + luckShift * 0.25) picked = 'legendary';
    else if (r < 20 + luckShift * 0.6) picked = 'epic';
    else if (r < 58 + luckShift * 0.8) picked = 'rare';
    else picked = 'uncommon';
  } else if (source === 'boss') {
    // 14% Legendaris, 40% Epik, 46% Langka
    if (r < 14 + luckShift * 0.5) picked = 'legendary';
    else if (r < 54 + luckShift * 0.7) picked = 'epic';
    else picked = 'rare';
  } else {
    // Chest / Craft
    if (r < 4 + luckShift * 0.3) picked = 'legendary';
    else if (r < 18 + luckShift * 0.5) picked = 'epic';
    else if (r < 46 + luckShift * 0.7) picked = 'rare';
    else if (r < 78) picked = 'uncommon';
    else picked = 'common';
  }

  return order.indexOf(picked) < order.indexOf(minTier) ? minTier : picked;
}

export const MERCHANT_SHOP_STOCK: string[] = [
  'pot_hp_small',
  'pot_hp_med',
  'pot_mp_small',
  'pot_stamina',
  'pot_antidote',
  'pot_bandage',
  'pot_buff_str',
  'pot_buff_def',
  'pot_buff_agi',
  'pot_buff_int',
  'pot_night_vision',
  'util_smoke_bomb',
  'util_return_scroll',
  'util_fire_flask',
  'util_poison_flask',
  'food_bread',
  'food_ration',
  'food_roast_meat',
  'drink_water',
  'drink_mead',
  'util_lockpick',
  'key_bronze',
  'key_silver',
];

export const BLACKSMITH_SHOP_STOCK: string[] = [
  'wpn_sword_iron',
  'wpn_axe_iron',
  'wpn_bow_hunter',
  'wpn_dagger_shadow',
  'wpn_staff_apprentice',
  'wpn_mace_oak',
  'wpn_hammer_forge',
  'wpn_grimoire_bone',
  'wpn_lute_traveler',
  'wpn_sword_silver',
  'wpn_bow_elven',
  'wpn_mace_sun',
  'wpn_lute_royal',
];

export const EQUIPMENT_MERCHANT_STOCK: string[] = [
  // Grade Lv 1 Starter Gear for all classes
  'arm_cloth_novice',
  'arm_leather',
  'helm_cloth_hood',
  'boots_traveler',
  // Grade Lv 3-5 Mid-Early Gear
  'helm_iron',
  'acc_shield_buckler',
  'arm_iron_guard',
  'arm_chainmail',
  'acc_ring_luck',
  // Grade Lv 6-10 Advanced Gear
  'boots_steel',
  'arm_robe_mystic',
  'helm_steel_heavy',
  'boots_wind',
  'helm_crown_sage',
  // Grade Lv 11+ High-Tier Gear
  'arm_plate_royal',
  'wpn_sword_silver',
  'wpn_bow_elven',
  'wpn_mace_sun',
  'wpn_lute_royal',
];

