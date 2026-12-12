import type { GroceryCategory } from '../types';

export interface AisleMetadata {
  id: GroceryCategory;
  aisleNumber: string;
  shortLabel: string;
  description: string;
}

export const AISLE_ORDER: GroceryCategory[] = [
  'Produce',
  'Bakery & Bread',
  'Proteins',
  'Dairy & Eggs',
  'Pantry & Grains',
  'Oils, Sauces & Condiments',
  'Herbs & Spices',
  'Frozen & Beverages',
  'Other',
];

export const AISLE_METADATA: Record<GroceryCategory, AisleMetadata> = {
  Produce: {
    id: 'Produce',
    aisleNumber: '01',
    shortLabel: 'Produce',
    description: 'Fresh vegetables, fruits, salad greens & aromatics',
  },
  'Bakery & Bread': {
    id: 'Bakery & Bread',
    aisleNumber: '02',
    shortLabel: 'Bakery',
    description: 'Fresh loaves, flatbreads, tortillas, pita & rolls',
  },
  Proteins: {
    id: 'Proteins',
    aisleNumber: '03',
    shortLabel: 'Proteins',
    description: 'Seafood, poultry, meats, tofu, tempeh & plant proteins',
  },
  'Dairy & Eggs': {
    id: 'Dairy & Eggs',
    aisleNumber: '04',
    shortLabel: 'Dairy & Eggs',
    description: 'Milk, yogurt, cheeses, butter, eggs & plant milks',
  },
  'Pantry & Grains': {
    id: 'Pantry & Grains',
    aisleNumber: '05',
    shortLabel: 'Pantry & Grains',
    description: 'Grains, pasta, beans, canned goods, nuts & baking staples',
  },
  'Oils, Sauces & Condiments': {
    id: 'Oils, Sauces & Condiments',
    aisleNumber: '06',
    shortLabel: 'Oils & Sauces',
    description: 'Cooking oils, vinegars, soy sauce, pastes & sweeteners',
  },
  'Herbs & Spices': {
    id: 'Herbs & Spices',
    aisleNumber: '07',
    shortLabel: 'Herbs & Spices',
    description: 'Dried spices, fresh herbs, spice blends, salt & pepper',
  },
  'Frozen & Beverages': {
    id: 'Frozen & Beverages',
    aisleNumber: '08',
    shortLabel: 'Frozen & Drinks',
    description: 'Frozen produce, ice, coffee, tea & refreshing drinks',
  },
  Other: {
    id: 'Other',
    aisleNumber: '09',
    shortLabel: 'Other',
    description: 'Specialty & household items',
  },
};

export interface AisleClassificationResult {
  aisle: GroceryCategory;
  confidence: 'high' | 'medium' | 'fallback';
  matchedKeyword?: string;
}

interface AisleRule {
  aisle: GroceryCategory;
  patterns: RegExp[];
}

/**
 * Priority-ordered disambiguation rules.
 * Specific compound ingredients (e.g., "frozen peas", "garlic powder", "coconut milk",
 * "peanut butter", "olive oil", "bell pepper", "crushed tomatoes") are evaluated BEFORE
 * single-word rules so they never land in the wrong aisle.
 */
const PRIORITY_RULES: AisleRule[] = [
  // 1. Frozen items always belong in Frozen & Beverages even if they name produce/proteins
  {
    aisle: 'Frozen & Beverages',
    patterns: [
      /\bfrozen\b/,
      /\bice cream\b/,
      /\bsorbet\b/,
      /\bgelato\b/,
      /\bedamame\b/,
      /\bsparkling water\b/,
      /\bclub soda\b/,
      /\bmineral water\b/,
      /\bseltzer\b/,
      /\bkombucha\b/,
      /\bmatcha\b/,
      /\bcoffee\b/,
      /\bespresso\b/,
      /\bgreen tea\b/,
      /\bblack tea\b/,
      /\bherbal tea\b/,
      /\bchai tea\b/,
      /\bapple juice\b/,
      /\borange juice\b/,
      /\bcranberry juice\b/,
      /\bpomegranate juice\b/,
      /\bcoconut water\b/,
    ],
  },

  // 2. Dried / ground spice powders, spice blends, peppercorns, and fresh culinary herbs
  {
    aisle: 'Herbs & Spices',
    patterns: [
      /\bgarlic powder\b/,
      /\bonion powder\b/,
      /\bchili powder\b/,
      /\bchile powder\b/,
      /\bcurry powder\b/,
      /\bfive[- ]spice\b/,
      /\bblack pepper\b/,
      /\bwhite pepper\b/,
      /\bcayenne\b/,
      /\bred pepper flakes\b/,
      /\bcrushed red pepper\b/,
      /\bpeppercorn\b/,
      /\bsea salt\b/,
      /\bkosher salt\b/,
      /\bflaky salt\b/,
      /\btable salt\b/,
      /\bsalt\b/,
      /\bgaram masala\b/,
      /\bras el hanout\b/,
      /\bberbere\b/,
      /\bza'?atar\b/,
      /\bsumac\b/,
      /\bkhmeli suneli\b/,
      /\bgochugaru\b/,
      /\bpiment[oó]n\b/,
      /\bpaprika\b/,
      /\bturmeric\b/,
      /\bcumin\b/,
      /\bcoriander\b/,
      /\bcardamom\b/,
      /\bcinnamon\b/,
      /\bnutmeg\b/,
      /\bcloves?\b(?!\s*(?:garlic|of garlic))/,
      /\ballspice\b/,
      /\bstar anise\b/,
      /\bfennel seeds?\b/,
      /\bmustard seeds?\b/,
      /\bcaraway\b/,
      /\bfenugreek\b/,
      /\bsaffron\b/,
      /\bvanilla extract\b/,
      /\bvanilla bean\b/,
      /\bbay lea(?:f|ves)\b/,
      /\bcurry lea(?:f|ves)\b/,
      /\bkaffir lime\b/,
      /\boregano\b/,
      /\bthyme\b/,
      /\brosemary\b/,
      /\bbasil\b/,
      /\bcilantro\b/,
      /\bparsley\b/,
      /\bdill\b/,
      /\bmint\b/,
      /\bsage\b/,
      /\btarragon\b/,
      /\bchives?\b/,
      /\bmarjoram\b/,
      /\blemon zest\b/,
      /\blime zest\b/,
      /\bherbs?\b/,
      /\bspice(?:s| blend)?\b/,
      /\bseasoning\b/,
    ],
  },

  // 3. Oils, Sauces, Vinegars, Pastes & Condiments
  {
    aisle: 'Oils, Sauces & Condiments',
    patterns: [
      /\bolive oil\b/,
      /\bsesame oil\b/,
      /\bavocado oil\b/,
      /\bcoconut oil\b/,
      /\bvegetable oil\b/,
      /\bcanola oil\b/,
      /\bgrapeseed oil\b/,
      /\bpeanut oil\b/,
      /\bchili oil\b/,
      /\btruffle oil\b/,
      /\bcooking oil\b/,
      /\bsoy sauce\b/,
      /\btamari\b/,
      /\bfish sauce\b/,
      /\boyster sauce\b/,
      /\bhoisin\b/,
      /\bteriyaki\b/,
      /\bworcestershire\b/,
      /\bhot sauce\b/,
      /\bsriracha\b/,
      /\bharissa\b/,
      /\bgochujang\b/,
      /\bdoenjang\b/,
      /\bsambal\b/,
      /\bchili crisp\b/,
      /\bcurry paste\b/,
      /\bmiso\b/,
      /\btahini\b/,
      /\bpesto\b/,
      /\bsalsa\b/,
      /\bchimichurri\b/,
      /\bchutney\b/,
      /\btamarind paste\b/,
      /\btamarind\b/,
      /\bvinegar\b/,
      /\bbalsamic\b/,
      /\bmirin\b/,
      /\bmustard\b/,
      /\bdijon\b/,
      /\bmayo(?:nnaise)?\b/,
      /\bketchup\b/,
      /\bbbq sauce\b/,
      /\bmarinara\b/,
      /\btomato sauce\b/,
      /\bmaple syrup\b/,
      /\bhoney\b/,
      /\bagave\b/,
      /\bmolasses\b/,
      /\bjam\b/,
      /\bpreserves\b/,
      /\bdressing\b/,
      /\bcapers\b/,
      /\bpickles?\b/,
      /\bolives?\b/,
    ],
  },

  // 4. Canned / shelf-stable pantry items that could otherwise collide with Produce or Dairy
  {
    aisle: 'Pantry & Grains',
    patterns: [
      /\bcoconut milk\b/,
      /\bcoconut cream\b/,
      /\bpeanut butter\b/,
      /\balmond butter\b/,
      /\bcashew butter\b/,
      /\bsunflower butter\b/,
      /\btomato paste\b/,
      /\bcrushed tomato(?:es)?\b/,
      /\bdiced tomato(?:es)?\b/,
      /\bcanned tomato(?:es)?\b/,
      /\bsun[- ]dried tomato(?:es)?\b/,
      /\bpassata\b/,
      /\bbroth\b/,
      /\bstock\b/,
      /\bbouillon\b/,
      /\bchickpeas?\b/,
      /\bgarbanzo\b/,
      /\blentils?\b/,
      /\bblack beans?\b/,
      /\bkidney beans?\b/,
      /\bpinto beans?\b/,
      /\bcannellini\b/,
      /\bwhite beans?\b/,
      /\bnavy beans?\b/,
      /\brefried beans?\b/,
      /\bbeans?\b/,
      /\bquinoa\b/,
      /\brice\b/,
      /\bbasmati\b/,
      /\bjasmine\b/,
      /\barborio\b/,
      /\bfarro\b/,
      /\bbarley\b/,
      /\bbulgur\b/,
      /\bcouscous\b/,
      /\bmillet\b/,
      /\bfreekeh\b/,
      /\bteff\b/,
      /\bpolenta\b/,
      /\bcornmeal\b/,
      /\bgrits\b/,
      /\boats?\b/,
      /\boatmeal\b/,
      /\bgranola\b/,
      /\bpasta\b/,
      /\bspaghetti\b/,
      /\bpenne\b/,
      /\brigatoni\b/,
      /\bfusilli\b/,
      /\borzo\b/,
      /\bfettuccine\b/,
      /\blinguine\b/,
      /\bnoodles?\b/,
      /\bsoba\b/,
      /\budon\b/,
      /\bramen\b/,
      /\bvermicelli\b/,
      /\bflour\b/,
      /\bcornstarch\b/,
      /\bbaking powder\b/,
      /\bbaking soda\b/,
      /\byeast\b/,
      /\bsugar\b/,
      /\bcocoa\b/,
      /\bchocolate chips?\b/,
      /\bchia seeds?\b/,
      /\bflax\b/,
      /\bhemp\b/,
      /\bsesame seeds?\b/,
      /\bpumpkin seeds?\b/,
      /\bpepitas\b/,
      /\bsunflower seeds?\b/,
      /\bpine nuts?\b/,
      /\bwalnuts?\b/,
      /\balmonds?\b/,
      /\bcashews?\b/,
      /\bpeanuts?\b/,
      /\bpecans?\b/,
      /\bpistachios?\b/,
      /\bhazelnuts?\b/,
      /\braisins?\b/,
      /\bdates?\b/,
      /\bdried cranberr(?:y|ies)\b/,
      /\bdried apricots?\b/,
      /\bcrackers?\b/,
      /\bchips\b/,
      /\bpopcorn\b/,
      /\bprotein powder\b/,
      /\bnutritional yeast\b/,
    ],
  },

  // 5. Bakery & Bread
  {
    aisle: 'Bakery & Bread',
    patterns: [
      /\bsourdough\b/,
      /\bbread\b/,
      /\bbaguette\b/,
      /\bciabatta\b/,
      /\bbrioche\b/,
      /\bfocaccia\b/,
      /\bpita\b/,
      /\bnaan\b/,
      /\bflatbread\b/,
      /\btortillas?\b/,
      /\bwraps?\b/,
      /\blavash\b/,
      /\binjera\b/,
      /\bbagels?\b/,
      /\benglish muffins?\b/,
      /\bcroissants?\b/,
      /\bbuns?\b/,
      /\brolls?\b/,
      /\bloaf\b/,
      /\bcroutons?\b/,
      /\bbreadcrumbs?\b/,
      /\bpanko\b/,
      /\bpizza dough\b/,
      /\bpie crust\b/,
      /\bmuffins?\b/,
    ],
  },

  // 6. Dairy & Eggs (including refrigerated plant milks & cheeses)
  {
    aisle: 'Dairy & Eggs',
    patterns: [
      /\beggs?\b/,
      /\begg whites?\b/,
      /\bmilk\b/,
      /\bbuttermilk\b/,
      /\bhalf[- ]and[- ]half\b/,
      /\bheavy cream\b/,
      /\bwhipping cream\b/,
      /\bsour cream\b/,
      /\bcr[eè]me fra[iî]che\b/,
      /\byogurt\b/,
      /\bskyr\b/,
      /\bkefir\b/,
      /\blabneh\b/,
      /\bbutter\b/,
      /\bghee\b/,
      /\bcheese\b/,
      /\bcheddar\b/,
      /\bmozzarella\b/,
      /\bparmesan\b/,
      /\bparmigiano\b/,
      /\bpecorino\b/,
      /\bfeta\b/,
      /\bricotta\b/,
      /\bpaneer\b/,
      /\bhalloumi\b/,
      /\bcotija\b/,
      /\bqueso\b/,
      /\bbrie\b/,
      /\bgouda\b/,
      /\bgruy[eè]re\b/,
      /\bprovolone\b/,
      /\bswiss\b/,
      /\bmascarpone\b/,
      /\bcream cheese\b/,
      /\bcottage cheese\b/,
      /\bgoat cheese\b/,
    ],
  },

  // 7. Proteins (meat, seafood & plant-based refrigerated proteins)
  {
    aisle: 'Proteins',
    patterns: [
      /\bsalmon\b/,
      /\btuna\b/,
      /\bcod\b/,
      /\bhalibut\b/,
      /\btilapia\b/,
      /\btrout\b/,
      /\bmackerel\b/,
      /\bsardines?\b/,
      /\banchov(?:y|ies)\b/,
      /\bsea bass\b/,
      /\bsnapper\b/,
      /\bshrimp\b/,
      /\bprawns?\b/,
      /\bscallops?\b/,
      /\bmussels?\b/,
      /\bclams?\b/,
      /\bcrab\b/,
      /\blobster\b/,
      /\bcalamari\b/,
      /\bsquid\b/,
      /\bfish\b/,
      /\bchicken\b/,
      /\bturkey\b/,
      /\bduck\b/,
      /\bbeef\b/,
      /\bsteak\b/,
      /\bsirloin\b/,
      /\bbrisket\b/,
      /\bpork\b/,
      /\bbacon\b/,
      /\bham\b/,
      /\bprosciutto\b/,
      /\bpancetta\b/,
      /\bsausage\b/,
      /\bchorizo\b/,
      /\blamb\b/,
      /\bvenison\b/,
      /\btofu\b/,
      /\btempeh\b/,
      /\bseitan\b/,
      /\bjackfruit\b/,
      /\bplantain? protein\b/,
    ],
  },

  // 8. Produce (fresh fruits, vegetables, aromatics, greens, roots)
  {
    aisle: 'Produce',
    patterns: [
      /\bspinach\b/,
      /\bkale\b/,
      /\barugula\b/,
      /\blettuce\b/,
      /\bromaine\b/,
      /\bchard\b/,
      /\bcollard\b/,
      /\bbok choy\b/,
      /\bnapa cabbage\b/,
      /\bcabbage\b/,
      /\bwatercress\b/,
      /\bsprouts?\b/,
      /\bmicrogreens?\b/,
      /\bmixed greens\b/,
      /\bsalad\b/,
      /\btomato(?:es)?\b/,
      /\bcherry tomato(?:es)?\b/,
      /\bonions?\b/,
      /\bshallots?\b/,
      /\bscallions?\b/,
      /\bgreen onions?\b/,
      /\bleeks?\b/,
      /\bgarlic\b/,
      /\bginger\b/,
      /\bgalangal\b/,
      /\blemongrass\b/,
      /\bpotato(?:es)?\b/,
      /\bsweet potato(?:es)?\b/,
      /\byams?\b/,
      /\bcarrots?\b/,
      /\bcelery\b/,
      /\bcucumbers?\b/,
      /\bzucchini\b/,
      /\bcourgette\b/,
      /\bsquash\b/,
      /\bbutternut\b/,
      /\bpumpkin\b/,
      /\beggplant\b/,
      /\baubergine\b/,
      /\bbroccoli\b/,
      /\bbroccolini\b/,
      /\bcauliflower\b/,
      /\bbrussels?\b/,
      /\basparagus\b/,
      /\bgreen beans?\b/,
      /\bsnap peas?\b/,
      /\bsnow peas?\b/,
      /\bpeas\b/,
      /\bcorn\b/,
      /\bbell peppers?\b/,
      /\bred peppers?\b/,
      /\bgreen peppers?\b/,
      /\bjalape[nñ]o\b/,
      /\bserrano\b/,
      /\bpoblano\b/,
      /\bhabanero\b/,
      /\bscotch bonnet\b/,
      /\bchili peppers?\b/,
      /\bchiles?\b/,
      /\baj[ií]\b/,
      /\bmushrooms?\b/,
      /\bshiitake\b/,
      /\bcremini\b/,
      /\bportobello\b/,
      /\bbeets?\b/,
      /\bradishes?\b/,
      /\bturnips?\b/,
      /\bparsnips?\b/,
      /\bfennel\b/,
      /\bartichokes?\b/,
      /\bokra\b/,
      /\bplantains?\b/,
      /\byuca\b/,
      /\bcassava\b/,
      /\bjicama\b/,
      /\bavocados?\b/,
      /\blemons?\b/,
      /\blimes?\b/,
      /\boranges?\b/,
      /\bgrapefruits?\b/,
      /\btangerines?\b/,
      /\bapples?\b/,
      /\bpears?\b/,
      /\bbananas?\b/,
      /\bberr(?:y|ies)\b/,
      /\bblueberr(?:y|ies)\b/,
      /\bstrawberr(?:y|ies)\b/,
      /\braspberr(?:y|ies)\b/,
      /\bblackberr(?:y|ies)\b/,
      /\bcranberr(?:y|ies)\b/,
      /\bmango(?:es)?\b/,
      /\bpineapple\b/,
      /\bpapaya\b/,
      /\bpeaches?\b/,
      /\bnectarines?\b/,
      /\bplums?\b/,
      /\bgrapes?\b/,
      /\bpomegranate\b/,
      /\bfigs?\b/,
      /\bkiwi\b/,
      /\bmelon\b/,
      /\bwatermelon\b/,
      /\bcantaloupe\b/,
      /\bcherries\b/,
    ],
  },
];

/**
 * Automatically determines the best supermarket aisle for an ingredient name.
 * Optional fallbackCategory is preserved when no keyword matches confidently.
 */
export function categorizeIngredientByAisle(
  ingredientName: string,
  fallbackCategory?: GroceryCategory
): AisleClassificationResult {
  const normalized = ingredientName
    .toLowerCase()
    .replace(/[()[\],]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return {
      aisle: fallbackCategory || 'Other',
      confidence: 'fallback',
    };
  }

  for (const rule of PRIORITY_RULES) {
    for (const pattern of rule.patterns) {
      const match = normalized.match(pattern);
      if (match) {
        return {
          aisle: rule.aisle,
          confidence: 'high',
          matchedKeyword: match[0],
        };
      }
    }
  }

  // Secondary broad heuristics
  if (/\b(canned|jarred|dried|dry|box|bag|whole grain|whole wheat)\b/.test(normalized)) {
    return { aisle: 'Pantry & Grains', confidence: 'medium', matchedKeyword: 'pantry staple' };
  }
  if (/\b(sauce|oil|glaze|syrup|paste|marinade|condiment)\b/.test(normalized)) {
    return { aisle: 'Oils, Sauces & Condiments', confidence: 'medium', matchedKeyword: 'sauce/oil' };
  }
  if (/\b(juice|tea|soda|drink|beverage|water|broth)\b/.test(normalized)) {
    return { aisle: 'Frozen & Beverages', confidence: 'medium', matchedKeyword: 'beverage' };
  }
  if (/\b(fresh|organic|bunch|head|stalks?|leaves)\b/.test(normalized)) {
    return { aisle: 'Produce', confidence: 'medium', matchedKeyword: 'fresh produce' };
  }

  return {
    aisle: fallbackCategory || 'Other',
    confidence: 'fallback',
  };
}

const KNOWN_UNITS = new Set([
  'cup', 'cups', 'tbsp', 'tsp', 'oz', 'lb', 'lbs', 'g', 'kg', 'ml', 'l',
  'bunch', 'bunches', 'clove', 'cloves', 'can', 'cans', 'jar', 'jars',
  'bag', 'bags', 'box', 'boxes', 'bottle', 'bottles', 'pack', 'packs',
  'loaf', 'loaves', 'slice', 'slices', 'head', 'heads', 'stalk', 'stalks',
  'piece', 'pieces', 'fillet', 'fillets', 'dozen', 'pint', 'pints', 'quart', 'quarts',
  'gallon', 'gallons', 'sprig', 'sprigs', 'item', 'items', 'whole', 'medium', 'large', 'small',
]);

export interface ParsedGroceryLine {
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
}

/**
 * Parses a natural-language grocery line like "2 lb honeycrisp apples" or "smoked paprika"
 * into quantity, unit, clean name, and auto-detected supermarket aisle.
 */
export function parseQuickGroceryLine(rawLine: string): ParsedGroceryLine | null {
  const cleaned = rawLine.replace(/^[-*•\d.)\s]+(?=[a-zA-Z])/, '').trim();
  const trimmed = rawLine.replace(/^[-*•]\s*/, '').trim();
  if (!trimmed) return null;

  let quantity = 1;
  let unit = 'item';
  let name = trimmed;

  // Match leading quantity like "2", "1.5", "1/2"
  const qtyMatch = trimmed.match(/^(\d+(?:\.\d+)?|\d+\/\d+)\s+(.+)$/);
  if (qtyMatch) {
    const qtyRaw = qtyMatch[1];
    if (qtyRaw.includes('/')) {
      const [num, den] = qtyRaw.split('/').map(Number);
      if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
        quantity = Math.max(0.25, Math.round((num / den) * 100) / 100);
      }
    } else {
      const parsedNum = Number(qtyRaw);
      if (Number.isFinite(parsedNum) && parsedNum > 0) {
        quantity = Math.min(1000, parsedNum);
      }
    }

    const rest = qtyMatch[2].trim();
    const parts = rest.split(/\s+/);
    if (parts.length >= 2 && KNOWN_UNITS.has(parts[0].toLowerCase().replace(/\.$/, ''))) {
      unit = parts[0].replace(/\.$/, '').slice(0, 32);
      name = parts.slice(1).join(' ');
    } else {
      name = rest;
    }
  } else if (cleaned) {
    name = cleaned;
  }

  name = name.trim().slice(0, 100);
  if (!name) return null;

  const { aisle } = categorizeIngredientByAisle(name);
  return {
    name,
    quantity,
    unit,
    category: aisle,
  };
}
