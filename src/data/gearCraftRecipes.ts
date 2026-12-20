import { CraftingRecipe, ItemTemplate } from '../types/game';

/**
 * Generates level-scaled Smithing crafting recipes for all Weapons, Sub-Weapons,
 * Body Armor, Helms, Boots, and Accessories across Lv. 1–50 with balanced
 * Base Level AND Smithing Skill Level unlock thresholds.
 */

export interface GearCraftTierSpec {
  minBaseLevel: number;
  minSkillLevel: number;
  craftTier: 1 | 2 | 3;
  primaryMetal: string;
  secondaryMetal: string;
  clothReagent: string;
  leatherReagent: string;
  qtyBase: number;
}

export function getGearCraftTierSpec(itemMinLevel = 1): GearCraftTierSpec {
  const lv = Math.max(1, itemMinLevel);
  if (lv >= 50) {
    return {
      minBaseLevel: 50,
      minSkillLevel: 12,
      craftTier: 3,
      primaryMetal: 'mat_adamantite_ingot',
      secondaryMetal: 'mat_obsidian_alloy',
      clothReagent: 'mat_bloodbloom',
      leatherReagent: 'mat_obsidian_alloy',
      qtyBase: 3,
    };
  }
  if (lv >= 45) {
    return {
      minBaseLevel: 45,
      minSkillLevel: 10,
      craftTier: 3,
      primaryMetal: 'mat_adamantite_ingot',
      secondaryMetal: 'mat_obsidian_alloy',
      clothReagent: 'mat_bloodbloom',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 2,
    };
  }
  if (lv >= 40) {
    return {
      minBaseLevel: 40,
      minSkillLevel: 9,
      craftTier: 3,
      primaryMetal: 'mat_adamantite_ingot',
      secondaryMetal: 'mat_mithril_ingot',
      clothReagent: 'mat_bloodbloom',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 2,
    };
  }
  if (lv >= 35) {
    return {
      minBaseLevel: 35,
      minSkillLevel: 8,
      craftTier: 3,
      primaryMetal: 'mat_obsidian_alloy',
      secondaryMetal: 'mat_mithril_ingot',
      clothReagent: 'mat_moonpetal',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 2,
    };
  }
  if (lv >= 30) {
    return {
      minBaseLevel: 30,
      minSkillLevel: 7,
      craftTier: 3,
      primaryMetal: 'mat_mithril_ingot',
      secondaryMetal: 'mat_gold_ingot',
      clothReagent: 'mat_moonpetal',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 2,
    };
  }
  if (lv >= 25) {
    return {
      minBaseLevel: 25,
      minSkillLevel: 6,
      craftTier: 2,
      primaryMetal: 'mat_mithril_ingot',
      secondaryMetal: 'mat_silver_ingot',
      clothReagent: 'mat_arcane_essence',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 2,
    };
  }
  if (lv >= 20) {
    return {
      minBaseLevel: 20,
      minSkillLevel: 5,
      craftTier: 2,
      primaryMetal: 'mat_gold_ingot',
      secondaryMetal: 'mat_silver_ingot',
      clothReagent: 'mat_arcane_essence',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 2,
    };
  }
  if (lv >= 15) {
    return {
      minBaseLevel: 15,
      minSkillLevel: 4,
      craftTier: 2,
      primaryMetal: 'mat_steel_ingot',
      secondaryMetal: 'mat_silver_ingot',
      clothReagent: 'mat_arcane_essence',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 2,
    };
  }
  if (lv >= 10) {
    return {
      minBaseLevel: 10,
      minSkillLevel: 3,
      craftTier: 2,
      primaryMetal: 'mat_steel_ingot',
      secondaryMetal: 'mat_iron_ingot',
      clothReagent: 'mat_arcane_essence',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 1,
    };
  }
  if (lv >= 5) {
    return {
      minBaseLevel: 5,
      minSkillLevel: 2,
      craftTier: 1,
      primaryMetal: 'mat_iron_ingot',
      secondaryMetal: 'mat_copper_ingot',
      clothReagent: 'mat_mana_crystal',
      leatherReagent: 'mat_cured_leather',
      qtyBase: 1,
    };
  }
  return {
    minBaseLevel: 1,
    minSkillLevel: 1,
    craftTier: 1,
    primaryMetal: 'mat_copper_ingot',
    secondaryMetal: 'mat_iron_ingot',
    clothReagent: 'mat_sunleaf',
    leatherReagent: 'mat_cured_leather',
    qtyBase: 1,
  };
}

function mergeIngredients(raw: { itemId: string; qty: number }[]): { itemId: string; qty: number }[] {
  const map = new Map<string, number>();
  for (const entry of raw) {
    if (entry.qty <= 0) continue;
    map.set(entry.itemId, (map.get(entry.itemId) || 0) + entry.qty);
  }
  return Array.from(map.entries()).map(([itemId, qty]) => ({ itemId, qty }));
}

function buildIngredientsForItem(tpl: ItemTemplate, spec: GearCraftTierSpec): { itemId: string; qty: number }[] {
  const q = spec.qtyBase;
  const lv = tpl.minLevel || 1;
  const isSmallPiece = tpl.category === 'helm' || tpl.category === 'boots' || tpl.category === 'accessory';
  const mainQty = isSmallPiece ? Math.max(1, q) : Math.max(1, q + (lv >= 20 ? 1 : 0));

  if (tpl.category === 'weapon') {
    switch (tpl.weaponType) {
      case 'staff':
      case 'wand':
      case 'grimoire':
        return mergeIngredients([
          { itemId: spec.clothReagent, qty: Math.max(1, q) },
          { itemId: lv >= 15 ? 'mat_arcane_essence' : 'mat_mana_crystal', qty: Math.max(1, q) },
          { itemId: spec.secondaryMetal, qty: 1 },
        ]);
      case 'scythe':
        return mergeIngredients([
          { itemId: spec.primaryMetal, qty: mainQty },
          { itemId: lv >= 15 ? 'mat_arcane_essence' : 'mat_mana_crystal', qty: Math.max(1, q) },
          { itemId: spec.secondaryMetal, qty: 1 },
        ]);
      case 'bow':
      case 'hand_crossbow':
      case 'lute':
        return mergeIngredients([
          { itemId: 'mat_wood_plank', qty: Math.max(1, q) },
          { itemId: spec.primaryMetal, qty: Math.max(1, q) },
          { itemId: 'mat_cured_leather', qty: 1 },
        ]);
      case 'spear':
        return mergeIngredients([
          { itemId: spec.primaryMetal, qty: mainQty },
          { itemId: 'mat_wood_plank', qty: Math.max(1, q) },
          { itemId: 'mat_cured_leather', qty: 1 },
        ]);
      case 'dagger':
      case 'rapier':
      case 'katana':
        return mergeIngredients([
          { itemId: spec.primaryMetal, qty: Math.max(1, tpl.weaponType === 'katana' ? mainQty : q) },
          { itemId: 'mat_cured_leather', qty: 1 },
          ...(lv >= 15 || tpl.weaponType === 'katana' ? [{ itemId: spec.secondaryMetal, qty: 1 }] : []),
        ]);
      default:
        // sword, greatsword, hatchet, axe, mace, hammer
        return mergeIngredients([
          { itemId: spec.primaryMetal, qty: mainQty },
          { itemId: lv >= 10 ? spec.secondaryMetal : 'mat_wood_plank', qty: Math.max(1, Math.ceil(q * 0.7)) },
          ...(lv >= 30 ? [{ itemId: 'mat_cured_leather', qty: 1 }] : []),
        ]);
    }
  }

  if (tpl.category === 'subWeapon') {
    const isMagicSub = (tpl.mag || 0) > (tpl.atk || 0) && (tpl.mag || 0) >= (tpl.def || 0);
    if (isMagicSub) {
      return mergeIngredients([
        { itemId: spec.clothReagent, qty: Math.max(1, q) },
        { itemId: spec.secondaryMetal, qty: Math.max(1, q) },
        ...(lv >= 20 ? [{ itemId: 'mat_arcane_essence', qty: 1 }] : []),
      ]);
    }
    if (tpl.subWeaponKind === 'heavy_shield' || tpl.subWeaponKind === 'medium_guard') {
      return mergeIngredients([
        { itemId: spec.primaryMetal, qty: Math.max(1, q) },
        { itemId: lv >= 15 ? spec.secondaryMetal : 'mat_wood_plank', qty: 1 },
        { itemId: 'mat_cured_leather', qty: 1 },
      ]);
    }
    return mergeIngredients([
      { itemId: spec.primaryMetal, qty: Math.max(1, q) },
      { itemId: 'mat_cured_leather', qty: 1 },
      ...(lv >= 25 ? [{ itemId: spec.secondaryMetal, qty: 1 }] : []),
    ]);
  }

  if (tpl.category === 'armor' || tpl.category === 'helm' || tpl.category === 'boots') {
    if (tpl.armorClass === 'light') {
      return mergeIngredients([
        { itemId: spec.clothReagent, qty: isSmallPiece ? Math.max(1, q) : Math.max(1, q + 1) },
        { itemId: lv >= 15 ? 'mat_arcane_essence' : 'mat_mana_crystal', qty: 1 },
        { itemId: 'mat_cured_leather', qty: 1 },
      ]);
    }
    if (tpl.armorClass === 'medium') {
      return mergeIngredients([
        { itemId: spec.leatherReagent, qty: isSmallPiece ? Math.max(1, q) : Math.max(2, q + 1) },
        { itemId: spec.primaryMetal, qty: Math.max(1, isSmallPiece ? 1 : q) },
        ...(lv >= 25 ? [{ itemId: spec.secondaryMetal, qty: 1 }] : []),
      ]);
    }
    // heavy armor
    return mergeIngredients([
      { itemId: spec.primaryMetal, qty: mainQty },
      { itemId: 'mat_cured_leather', qty: isSmallPiece ? 1 : Math.max(1, Math.ceil(q * 0.8)) },
      ...(lv >= 15 ? [{ itemId: spec.secondaryMetal, qty: 1 }] : []),
    ]);
  }

  // accessory
  return mergeIngredients([
    { itemId: spec.primaryMetal, qty: Math.max(1, q) },
    { itemId: lv >= 15 ? 'mat_arcane_essence' : 'mat_mana_crystal', qty: 1 },
  ]);
}

function formatRecipeSummary(tpl: ItemTemplate): string {
  const stats: string[] = [];
  if (tpl.atk) stats.push(`ATK+${tpl.atk}`);
  if (tpl.mag) stats.push(`MAG+${tpl.mag}`);
  if (tpl.def) stats.push(`DEF+${tpl.def}`);
  if (tpl.maxHp) stats.push(`HP+${tpl.maxHp}`);
  if (tpl.maxMp) stats.push(`MP+${tpl.maxMp}`);
  if (tpl.guardRate) stats.push(`Block ${tpl.guardRate}%`);
  if (tpl.followUpChance) stats.push(`Follow-Up ${tpl.followUpChance}%`);
  const statStr = stats.length > 0 ? stats.join(' · ') : 'Equipment';
  const lvTag = `Lv.${tpl.minLevel || 1}`;
  return `${lvTag} gear (${statStr}). Rolls random rarity & stat bonus.`;
}

const GEAR_CATEGORIES = new Set<ItemTemplate['category']>([
  'weapon',
  'subWeapon',
  'armor',
  'helm',
  'boots',
  'accessory',
]);

export function buildGearCraftRecipes(
  allItems: Record<string, ItemTemplate>,
  existingOutputIds: Set<string>,
): CraftingRecipe[] {
  const generated: CraftingRecipe[] = [];

  for (const tpl of Object.values(allItems)) {
    if (!GEAR_CATEGORIES.has(tpl.category)) continue;
    if (existingOutputIds.has(tpl.id)) continue;

    const spec = getGearCraftTierSpec(tpl.minLevel || 1);
    generated.push({
      id: `rec_forge_${tpl.id}`,
      name: tpl.name,
      station: 'smithing',
      requiredLifeSkill: 'smithing',
      minSkillLevel: spec.minSkillLevel,
      minBaseLevel: spec.minBaseLevel,
      craftTier: spec.craftTier,
      outputItemId: tpl.id,
      outputQty: 1,
      ingredients: buildIngredientsForItem(tpl, spec),
      description: formatRecipeSummary(tpl),
    });
  }

  // Sort cleanly by Base Level ascending, then category order, then name
  const catOrder: Record<string, number> = {
    weapon: 0,
    subWeapon: 1,
    armor: 2,
    helm: 3,
    boots: 4,
    accessory: 5,
  };
  generated.sort((a, b) => {
    const lvDiff = (a.minBaseLevel || 1) - (b.minBaseLevel || 1);
    if (lvDiff !== 0) return lvDiff;
    const catA = catOrder[allItems[a.outputItemId]?.category || ''] ?? 9;
    const catB = catOrder[allItems[b.outputItemId]?.category || ''] ?? 9;
    if (catA !== catB) return catA - catB;
    return a.name.localeCompare(b.name);
  });

  return generated;
}
