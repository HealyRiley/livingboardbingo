// The bosses that have a submissions page, and the unique drops each one has (from the OSRS wiki collection log),
// grouped by the tiers of the wiki's Bossing Ladder guide. Each item is [name, image]; the image is its address on the Old School RuneScape Wiki.
const WIKI = 'img/'; // the small item and boss pictures are kept on this site (copied from the OSRS wiki) so they load straight away

const BOSS_TIERS = ['Easy', 'Medium', 'Hard', 'Elite', 'Master']; // the order bosses are listed in

const BOSSES = {
  'brutus': {
    name: "Brutus",
    tier: 'Easy',
    tileImage: "Beef.png", // the picture shown on the board tile
    items: [
      ["Beef", "Beef.png"],
      ["Mooleta", "Mooleta.png"],
      ["Bottomless milk bucket", "Bottomless_milk_bucket_(empty).png"],
      ["Cow slippers", "Cow_slippers_(1).png"],
    ],
  },
  'wintertodt': {
    name: "Wintertodt",
    tier: 'Easy',
    tileImage: "Phoenix.png", // the picture shown on the board tile
    items: [
      ["Phoenix", "Phoenix.png"],
      ["Tome of Fire", "Tome_of_Fire_(empty).png"],
      ["Burnt page", "Burnt_page.png"],
      ["Pyromancer garb", "Pyromancer_garb.png"],
      ["Pyromancer hood", "Pyromancer_hood.png"],
      ["Pyromancer robe", "Pyromancer_robe.png"],
      ["Pyromancer boots", "Pyromancer_boots.png"],
      ["Warm gloves", "Warm_gloves.png"],
      ["Bruma torch", "Bruma_torch.png"],
      ["Dragon axe", "Dragon_axe.png"],
    ],
  },
  'tempoross': {
    name: "Tempoross",
    tier: 'Easy',
    tileImage: "Tiny_tempor.png", // the picture shown on the board tile
    items: [
      ["Tiny tempor", "Tiny_tempor.png"],
      ["Big harpoonfish", "Big_harpoonfish.png"],
      ["Spirit angler headband", "Spirit_angler_headband.png"],
      ["Spirit angler top", "Spirit_angler_top.png"],
      ["Spirit angler waders", "Spirit_angler_waders.png"],
      ["Spirit angler boots", "Spirit_angler_boots.png"],
      ["Tome of Water", "Tome_of_Water_(empty).png"],
      ["Soaked page", "Soaked_page.png"],
      ["Tackle box", "Tackle_box.png"],
      ["Fish barrel", "Fish_barrel.png"],
      ["Dragon harpoon", "Dragon_harpoon.png"],
      ["Spirit flakes", "Spirit_flakes_9.png"],
    ],
  },
  'barrows': {
    name: "Barrows",
    tier: 'Easy',
    tileImage: "Barrows_Brothers_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Karil's coif", "Karil%27s_coif.png"],
      ["Karil's leathertop", "Karil%27s_leathertop.png"],
      ["Karil's leatherskirt", "Karil%27s_leatherskirt.png"],
      ["Karil's crossbow", "Karil%27s_crossbow.png"],
      ["Ahrim's hood", "Ahrim%27s_hood.png"],
      ["Ahrim's robetop", "Ahrim%27s_robetop.png"],
      ["Ahrim's robeskirt", "Ahrim%27s_robeskirt.png"],
      ["Ahrim's staff", "Ahrim%27s_staff.png"],
      ["Dharok's helm", "Dharok%27s_helm.png"],
      ["Dharok's platebody", "Dharok%27s_platebody.png"],
      ["Dharok's platelegs", "Dharok%27s_platelegs.png"],
      ["Dharok's greataxe", "Dharok%27s_greataxe.png"],
      ["Guthan's helm", "Guthan%27s_helm.png"],
      ["Guthan's platebody", "Guthan%27s_platebody.png"],
      ["Guthan's chainskirt", "Guthan%27s_chainskirt.png"],
      ["Guthan's warspear", "Guthan%27s_warspear.png"],
      ["Torag's helm", "Torag%27s_helm.png"],
      ["Torag's platebody", "Torag%27s_platebody.png"],
      ["Torag's platelegs", "Torag%27s_platelegs.png"],
      ["Torag's hammers", "Torag%27s_hammers.png"],
      ["Verac's helm", "Verac%27s_helm.png"],
      ["Verac's brassard", "Verac%27s_brassard.png"],
      ["Verac's plateskirt", "Verac%27s_plateskirt.png"],
      ["Verac's flail", "Verac%27s_flail.png"],
      ["Bolt rack", "Bolt_rack_5.png"],
    ],
  },
  'obor': {
    name: "Obor",
    tier: 'Easy',
    tileImage: "Obor_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Hill giant club", "Hill_giant_club.png"],
    ],
  },
  'bryophyta': {
    name: "Bryophyta",
    tier: 'Easy',
    tileImage: "Bryophyta_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Bryophyta's essence", "Bryophyta%27s_essence.png"],
    ],
  },
  'deranged-archaeologist': {
    name: "Deranged archaeologist",
    tier: 'Easy',
    tileImage: "Deranged_Archaeologist_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Steel ring", "Steel_ring.png"],
    ],
  },
  'scurrius': {
    name: "Scurrius",
    tier: 'Easy',
    tileImage: "Scurry.png", // the picture shown on the board tile
    items: [
      ["Scurry", "Scurry.png"],
      ["Scurrius' spine", "Scurrius%27_spine.png"],
    ],
  },
  'shellbane-gryphon': {
    name: "Shellbane Gryphon",
    tier: 'Medium',
    tileImage: "Gull_(pet).png", // the picture shown on the board tile
    items: [
      ["Gull", "Gull_(pet).png"],
      ["Jar of Feathers", "Jar_of_Feathers.png"],
      ["Belle's folly", "Belle%27s_folly_(tarnished).png"],
      ["Gryphon feather", "Gryphon_feather.png"],
    ],
  },
  'amoxliatl': {
    name: "Amoxliatl",
    tier: 'Medium',
    tileImage: "Moxi.png", // the picture shown on the board tile
    items: [
      ["Moxi", "Moxi.png"],
      ["Glacial temotli", "Glacial_temotli.png"],
      ["Pendant of Ates", "Pendant_of_Ates_(inert).png"],
      ["Frozen tear", "Frozen_tear.png"],
    ],
  },
  'the-hueycoatl': {
    name: "The Hueycoatl",
    tier: 'Medium',
    tileImage: "Huberte.png", // the picture shown on the board tile
    items: [
      ["Huberte", "Huberte.png"],
      ["Dragon hunter wand", "Dragon_hunter_wand.png"],
      ["Tome of Earth", "Tome_of_Earth_(empty).png"],
      ["Soiled page", "Soiled_page.png"],
      ["Hueycoatl hide", "Hueycoatl_hide.png"],
      ["Huasca seed", "Huasca_seed_5.png"],
    ],
  },
  'hespori': {
    name: "Hespori",
    tier: 'Medium',
    tileImage: "Hespori_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Bottomless compost bucket", "Bottomless_compost_bucket.png"],
      ["Iasor seed", "Iasor_seed_5.png"],
      ["Kronos seed", "Kronos_seed_5.png"],
      ["Attas seed", "Attas_seed_5.png"],
    ],
  },
  'giant-mole': {
    name: "Giant Mole",
    tier: 'Medium',
    tileImage: "Baby_Mole.png", // the picture shown on the board tile
    items: [
      ["Baby Mole", "Baby_Mole.png"],
      ["Mole skin", "Mole_skin.png"],
      ["Mole claw", "Mole_claw.png"],
      ["Immaculate mole skin", "Immaculate_mole_skin.png"],
    ],
  },
  'crazy-archaeologist': {
    name: "Crazy archaeologist",
    tier: 'Medium',
    tileImage: "Crazy_Archaeologist_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Odium shard 2", "Odium_shard_2.png"],
      ["Malediction shard 2", "Malediction_shard_2.png"],
      ["Fedora", "Fedora.png"],
    ],
  },
  'chaos-fanatic': {
    name: "Chaos Fanatic",
    tier: 'Medium',
    tileImage: "Chaos_Fanatic_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Pet chaos elemental", "Pet_chaos_elemental.png"],
      ["Odium shard 1", "Odium_shard_1.png"],
      ["Malediction shard 1", "Malediction_shard_1.png"],
    ],
  },
  'kraken': {
    name: "Kraken",
    tier: 'Medium',
    tileImage: "Pet_Kraken.png", // the picture shown on the board tile
    items: [
      ["Pet Kraken", "Pet_Kraken.png"],
      ["Kraken tentacle", "Kraken_tentacle.png"],
      ["Trident of the Seas", "Trident_of_the_Seas.png"],
      ["Jar of Dirt", "Jar_of_Dirt.png"],
    ],
  },
  'sarachnis': {
    name: "Sarachnis",
    tier: 'Medium',
    tileImage: "Sraracha.png", // the picture shown on the board tile
    items: [
      ["Sraracha", "Sraracha.png"],
      ["Jar of Eyes", "Jar_of_Eyes.png"],
      ["Giant egg sac", "Giant_egg_sac(full).png"],
      ["Sarachnis cudgel", "Sarachnis_cudgel.png"],
      ["Pristine spider silk", "Pristine_spider_silk.png"],
    ],
  },
  'king-black-dragon': {
    name: "King Black Dragon",
    tier: 'Medium',
    tileImage: "Prince_Black_Dragon.png", // the picture shown on the board tile
    items: [
      ["Prince Black Dragon", "Prince_Black_Dragon.png"],
      ["Kbd heads", "Kbd_heads.png"],
      ["Dragon pickaxe", "Dragon_pickaxe.png"],
      ["Draconic visage", "Draconic_visage.png"],
    ],
  },
  'zalcano': {
    name: "Zalcano",
    tier: 'Medium',
    tileImage: "Smolcano.png", // the picture shown on the board tile
    items: [
      ["Smolcano", "Smolcano.png"],
      ["Crystal tool seed", "Crystal_tool_seed.png"],
      ["Zalcano shard", "Zalcano_shard.png"],
      ["Uncut onyx", "Uncut_onyx.png"],
    ],
  },
  'thermonuclear-smoke-devil': {
    name: "Thermonuclear smoke devil",
    tier: 'Medium',
    tileImage: "Pet_Smoke_Devil.png", // the picture shown on the board tile
    items: [
      ["Pet Smoke Devil", "Pet_Smoke_Devil.png"],
      ["Occult necklace", "Occult_necklace.png"],
      ["Smoke battlestaff", "Smoke_battlestaff.png"],
      ["Dragon chainbody", "Dragon_chainbody.png"],
      ["Jar of Smoke", "Jar_of_Smoke.png"],
    ],
  },
  'the-mimic': {
    name: "The Mimic",
    tier: 'Medium',
    tileImage: "The_Mimic_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Reward casket (elite)", "Reward_casket_(elite).png"],
      ["Reward casket (master)", "Reward_casket_(master).png"],
      ["Ring of 3rd age", "Ring_of_3rd_Age.png"],
    ],
  },
  'royal-titans': {
    name: "Royal Titans",
    tier: 'Medium',
    tileImage: "Bran.png", // the picture shown on the board tile
    items: [
      ["Bran", "Bran.png"],
      ["Deadeye prayer scroll", "Deadeye_prayer_scroll.png"],
      ["Mystic vigour prayer scroll", "Mystic_vigour_prayer_scroll.png"],
      ["Giantsoul amulet", "Giantsoul_amulet_(uncharged).png"],
      ["Ice element staff crown", "Ice_element_staff_crown.png"],
      ["Fire element staff crown", "Fire_element_staff_crown.png"],
      ["Desiccated page", "Desiccated_page.png"],
    ],
  },
  'moons-of-peril': {
    name: "Moons of Peril",
    tier: 'Medium',
    tileImage: "Blood_Moon_icon_(mobile).png", // the picture shown on the board tile
    items: [
      ["Eclipse Moon chestplate", "Eclipse_Moon_chestplate.png"],
      ["Eclipse Moon tassets", "Eclipse_Moon_tassets.png"],
      ["Eclipse Moon helm", "Eclipse_Moon_helm.png"],
      ["Eclipse atlatl", "Eclipse_atlatl.png"],
      ["Blue Moon chestplate", "Blue_Moon_chestplate.png"],
      ["Blue Moon tassets", "Blue_Moon_tassets.png"],
      ["Blue Moon helm", "Blue_Moon_helm.png"],
      ["Blue Moon spear", "Blue_Moon_spear.png"],
      ["Blood Moon chestplate", "Blood_Moon_chestplate.png"],
      ["Blood Moon tassets", "Blood_Moon_tassets.png"],
      ["Blood Moon helm", "Blood_Moon_helm.png"],
      ["Dual macuahuitl", "Dual_macuahuitl.png"],
      ["Atlatl dart", "Atlatl_dart_5.png"],
    ],
  },
  'the-mad-angel': {
    name: "The Mad Angel",
    tier: 'Medium',
    tileImage: "Aggy.png", // the picture shown on the board tile
    items: [
      ["Aggy", "Aggy.png"],
      ["Hallowfell", "Hallowfell.png"],
      ["Ardeaglais teleport", "Ardeaglais_teleport.png"],
      ["Granite dust", "Granite_dust.png"],
      ["Jar of Light", "Jar_of_Light.png"],
    ],
  },
  'scorpia': {
    name: "Scorpia",
    tier: 'Hard',
    tileImage: "Scorpia%27s_offspring.png", // the picture shown on the board tile
    items: [
      ["Scorpia's offspring", "Scorpia%27s_offspring.png"],
      ["Odium shard 3", "Odium_shard_3.png"],
      ["Malediction shard 3", "Malediction_shard_3.png"],
      ["Dragon 2h sword", "Dragon_2h_sword.png"],
    ],
  },
  'chaos-elemental': {
    name: "Chaos Elemental",
    tier: 'Hard',
    tileImage: "Pet_chaos_elemental.png", // the picture shown on the board tile
    items: [
      ["Pet chaos elemental", "Pet_chaos_elemental.png"],
      ["Dragon pickaxe", "Dragon_pickaxe.png"],
      ["Dragon 2h sword", "Dragon_2h_sword.png"],
    ],
  },
  'vet-ion-and-calvar-ion': {
    name: "Vet'ion and Calvar'ion",
    tier: 'Hard',
    tileImage: "Vet%27ion_Jr..png", // the picture shown on the board tile
    items: [
      ["Vet'ion Jr.", "Vet%27ion_Jr..png"],
      ["Ring of the gods", "Ring_of_the_gods.png"],
      ["Dragon pickaxe", "Dragon_pickaxe.png"],
      ["Dragon 2h sword", "Dragon_2h_sword.png"],
      ["Skull of Vet'ion", "Skull_of_Vet%27ion.png"],
      ["Voidwaker blade", "Voidwaker_blade.png"],
    ],
  },
  'venenatis-and-spindel': {
    name: "Venenatis and Spindel",
    tier: 'Hard',
    tileImage: "Venenatis_spiderling.png", // the picture shown on the board tile
    items: [
      ["Venenatis spiderling", "Venenatis_spiderling.png"],
      ["Treasonous ring", "Treasonous_ring.png"],
      ["Dragon pickaxe", "Dragon_pickaxe.png"],
      ["Dragon 2h sword", "Dragon_2h_sword.png"],
      ["Fangs of Venenatis", "Fangs_of_Venenatis.png"],
      ["Voidwaker gem", "Voidwaker_gem.png"],
    ],
  },
  'callisto-and-artio': {
    name: "Callisto and Artio",
    tier: 'Hard',
    tileImage: "Callisto_cub.png", // the picture shown on the board tile
    items: [
      ["Callisto cub", "Callisto_cub.png"],
      ["Tyrannical ring", "Tyrannical_ring.png"],
      ["Dragon pickaxe", "Dragon_pickaxe.png"],
      ["Dragon 2h sword", "Dragon_2h_sword.png"],
      ["Claws of Callisto", "Claws_of_Callisto.png"],
      ["Voidwaker hilt", "Voidwaker_hilt.png"],
    ],
  },
  'dagannoth-kings': {
    name: "Dagannoth Kings",
    tier: 'Hard',
    tileImage: "Pet_Dagannoth_Prime.png", // the picture shown on the board tile
    items: [
      ["Pet Dagannoth Prime", "Pet_Dagannoth_Prime.png"],
      ["Pet Dagannoth Supreme", "Pet_Dagannoth_Supreme.png"],
      ["Pet Dagannoth Rex", "Pet_Dagannoth_Rex.png"],
      ["Berserker ring", "Berserker_ring.png"],
      ["Archers ring", "Archers_ring.png"],
      ["Seers ring", "Seers_ring.png"],
      ["Warrior ring", "Warrior_ring.png"],
      ["Dragon axe", "Dragon_axe.png"],
      ["Seercull", "Seercull.png"],
      ["Mud battlestaff", "Mud_battlestaff.png"],
    ],
  },
  'grotesque-guardians': {
    name: "Grotesque Guardians",
    tier: 'Hard',
    tileImage: "Noon.png", // the picture shown on the board tile
    items: [
      ["Noon", "Noon.png"],
      ["Black tourmaline core", "Black_tourmaline_core.png"],
      ["Granite gloves", "Granite_gloves.png"],
      ["Granite ring", "Granite_ring.png"],
      ["Granite hammer", "Granite_hammer.png"],
      ["Jar of Stone", "Jar_of_Stone.png"],
      ["Granite dust", "Granite_dust.png"],
    ],
  },
  'skotizo': {
    name: "Skotizo",
    tier: 'Hard',
    tileImage: "Skotos.png", // the picture shown on the board tile
    items: [
      ["Skotos", "Skotos.png"],
      ["Jar of Darkness", "Jar_of_Darkness.png"],
      ["Dark claw", "Dark_claw.png"],
      ["Dark totem", "Dark_totem.png"],
      ["Uncut onyx", "Uncut_onyx.png"],
      ["Ancient shard", "Ancient_shard.png"],
    ],
  },
  'tztok-jad': {
    name: "TzTok-Jad",
    tier: 'Hard',
    tileImage: "TzRek-Jad.png", // the picture shown on the board tile
    items: [
      ["TzRek-Jad", "TzRek-Jad.png"],
      ["Fire cape", "Fire_cape.png"],
    ],
  },
  'demonic-gorillas': {
    name: "Demonic gorillas",
    tier: 'Hard',
    tileImage: "Zenyte_shard.png", // the picture shown on the board tile
    items: [
      ["Zenyte shard", "Zenyte_shard.png"],
      ["Ballista limbs", "Ballista_limbs.png"],
      ["Ballista spring", "Ballista_spring.png"],
      ["Light frame", "Light_frame.png"],
      ["Heavy frame", "Heavy_frame.png"],
      ["Monkey tail", "Monkey_tail.png"],
    ],
  },
  'tormented-demons': {
    name: "Tormented Demons",
    tier: 'Hard',
    tileImage: "Burning_claws.png", // the picture shown on the board tile
    items: [
      ["Tormented synapse", "Tormented_synapse.png"],
      ["Burning claw", "Burning_claw.png"],
      ["Guthixian temple teleport", "Guthixian_temple_teleport.png"],
    ],
  },
  'the-gauntlet': {
    name: "The Gauntlet",
    tier: 'Hard',
    tileImage: "Youngllef.png", // the picture shown on the board tile
    items: [
      ["Youngllef", "Youngllef.png"],
      ["Crystal armour seed", "Crystal_armour_seed.png"],
      ["Crystal weapon seed", "Crystal_weapon_seed.png"],
      ["Enhanced crystal weapon seed", "Enhanced_crystal_weapon_seed.png"],
      ["Gauntlet cape", "Gauntlet_cape.png"],
    ],
  },
  'abyssal-sire': {
    name: "Abyssal Sire",
    tier: 'Hard',
    tileImage: "Abyssal_orphan.png", // the picture shown on the board tile
    items: [
      ["Abyssal orphan", "Abyssal_orphan.png"],
      ["Unsired", "Unsired.png"],
      ["Abyssal head", "Abyssal_head.png"],
      ["Bludgeon spine", "Bludgeon_spine.png"],
      ["Bludgeon claw", "Bludgeon_claw.png"],
      ["Bludgeon axon", "Bludgeon_axon.png"],
      ["Jar of Miasma", "Jar_of_Miasma.png"],
      ["Abyssal dagger", "Abyssal_dagger.png"],
      ["Abyssal whip", "Abyssal_whip.png"],
    ],
  },
  'cerberus': {
    name: "Cerberus",
    tier: 'Hard',
    tileImage: "Hellpuppy.png", // the picture shown on the board tile
    items: [
      ["Hellpuppy", "Hellpuppy.png"],
      ["Eternal crystal", "Eternal_crystal.png"],
      ["Pegasian crystal", "Pegasian_crystal.png"],
      ["Primordial crystal", "Primordial_crystal.png"],
      ["Jar of Souls", "Jar_of_Souls.png"],
      ["Smouldering stone", "Smouldering_stone.png"],
      ["Key master teleport", "Key_master_teleport.png"],
    ],
  },
  'araxxor': {
    name: "Araxxor",
    tier: 'Hard',
    tileImage: "Nid.png", // the picture shown on the board tile
    items: [
      ["Nid", "Nid.png"],
      ["Araxyte venom sac", "Araxyte_venom_sac.png"],
      ["Spider cave teleport", "Spider_cave_teleport.png"],
      ["Araxyte fang", "Araxyte_fang.png"],
      ["Noxious point", "Noxious_point.png"],
      ["Noxious blade", "Noxious_blade.png"],
      ["Noxious pommel", "Noxious_pommel.png"],
      ["Araxyte head", "Araxyte_head.png"],
      ["Jar of Venom", "Jar_of_Venom.png"],
      ["Coagulated venom", "Coagulated_venom.png"],
    ],
  },
  'alchemical-hydra': {
    name: "Alchemical Hydra",
    tier: 'Hard',
    tileImage: "Ikkle_Hydra_(serpentine).png", // the picture shown on the board tile
    items: [
      ["Ikkle Hydra", "Ikkle_Hydra_(serpentine).png"],
      ["Hydra's claw", "Hydra%27s_claw.png"],
      ["Hydra tail", "Hydra_tail.png"],
      ["Hydra leather", "Hydra_leather.png"],
      ["Hydra's fang", "Hydra%27s_fang.png"],
      ["Hydra's eye", "Hydra%27s_eye.png"],
      ["Hydra's heart", "Hydra%27s_heart.png"],
      ["Dragon knife", "Dragon_knife.png"],
      ["Dragon thrownaxe", "Dragon_thrownaxe.png"],
      ["Jar of Chemicals", "Jar_of_Chemicals.png"],
      ["Alchemical hydra heads", "Alchemical_hydra_heads.png"],
    ],
  },
  'corporeal-beast': {
    name: "Corporeal Beast",
    tier: 'Hard',
    tileImage: "Pet_dark_core.png", // the picture shown on the board tile
    items: [
      ["Pet dark core", "Pet_dark_core.png"],
      ["Elysian sigil", "Elysian_sigil.png"],
      ["Spectral sigil", "Spectral_sigil.png"],
      ["Arcane sigil", "Arcane_sigil.png"],
      ["Holy elixir", "Holy_elixir.png"],
      ["Spirit shield", "Spirit_shield.png"],
      ["Jar of Spirits", "Jar_of_Spirits.png"],
    ],
  },
  'kalphite-queen': {
    name: "Kalphite Queen",
    tier: 'Hard',
    tileImage: "Kalphite_Princess.png", // the picture shown on the board tile
    items: [
      ["Kalphite Princess", "Kalphite_Princess.png"],
      ["Kq head", "Kq_head.png"],
      ["Jar of Sand", "Jar_of_Sand.png"],
      ["Dragon 2h sword", "Dragon_2h_sword.png"],
      ["Dragon chainbody", "Dragon_chainbody.png"],
      ["Dragon pickaxe", "Dragon_pickaxe.png"],
    ],
  },
  'commander-zilyana': {
    name: "Commander Zilyana",
    tier: 'Hard',
    tileImage: "Pet_Zilyana.png", // the picture shown on the board tile
    items: [
      ["Pet Zilyana", "Pet_Zilyana.png"],
      ["Armadyl crossbow", "Armadyl_crossbow.png"],
      ["Saradomin hilt", "Saradomin_hilt.png"],
      ["Saradomin sword", "Saradomin_sword.png"],
      ["Saradomin's light", "Saradomin%27s_light.png"],
      ["Godsword shard 1", "Godsword_shard_1.png"],
      ["Godsword shard 2", "Godsword_shard_2.png"],
      ["Godsword shard 3", "Godsword_shard_3.png"],
    ],
  },
  'k-ril-tsutsaroth': {
    name: "K'ril Tsutsaroth",
    tier: 'Hard',
    tileImage: "Pet_K%27ril_Tsutsaroth.png", // the picture shown on the board tile
    items: [
      ["Pet K'ril Tsutsaroth", "Pet_K%27ril_Tsutsaroth.png"],
      ["Staff of the Dead", "Staff_of_the_Dead.png"],
      ["Zamorakian spear", "Zamorakian_spear.png"],
      ["Steam battlestaff", "Steam_battlestaff.png"],
      ["Zamorak hilt", "Zamorak_hilt.png"],
      ["Godsword shard 1", "Godsword_shard_1.png"],
      ["Godsword shard 2", "Godsword_shard_2.png"],
      ["Godsword shard 3", "Godsword_shard_3.png"],
    ],
  },
  'zulrah': {
    name: "Zulrah",
    tier: 'Elite',
    tileImage: "Pet_Snakeling.png", // the picture shown on the board tile
    items: [
      ["Tanzanite fang", "Tanzanite_fang.png"],
      ["Magic fang", "Magic_fang.png"],
      ["Serpentine visage", "Serpentine_visage.png"],
      ["Tanzanite mutagen", "Tanzanite_mutagen.png"],
      ["Magma mutagen", "Magma_mutagen.png"],
      ["Uncut onyx", "Uncut_onyx.png"],
      ["Jar of swamp", "Jar_of_Swamp.png"],
      ["Pet snakeling", "Pet_Snakeling.png"],
    ],
  },
  'vorkath': {
    name: "Vorkath",
    tier: 'Elite',
    tileImage: "Vorki.png", // the picture shown on the board tile
    items: [
      ["Dragonbone necklace", "Dragonbone_necklace.png"],
      ["Skeletal visage", "Skeletal_visage.png"],
      ["Draconic visage", "Draconic_visage.png"],
      ["Vorkath's head", "Vorkath%27s_head.png"],
      ["Jar of decay", "Jar_of_Decay.png"],
      ["Vorki", "Vorki.png"],
    ],
  },
  'phantom-muspah': {
    name: "Phantom Muspah",
    tier: 'Elite',
    tileImage: "Muphin_(ranged).png", // the picture shown on the board tile
    items: [
      ["Muphin", "Muphin_(ranged).png"],
      ["Venator shard", "Venator_shard.png"],
      ["Ancient icon", "Ancient_icon.png"],
      ["Charged ice", "Charged_ice.png"],
      ["Frozen cache", "Frozen_cache.png"],
      ["Ancient essence", "Ancient_essence_500.png"],
    ],
  },
  'duke-sucellus': {
    name: "Duke Sucellus",
    tier: 'Elite',
    tileImage: "Baron.png", // the picture shown on the board tile
    items: [
      ["Baron", "Baron.png"],
      ["Eye of the Duke", "Eye_of_the_Duke.png"],
      ["Virtus mask", "Virtus_mask.png"],
      ["Virtus robe top", "Virtus_robe_top.png"],
      ["Virtus robe bottom", "Virtus_robe_bottom.png"],
      ["Magus vestige", "Magus_vestige.png"],
      ["Ice quartz", "Ice_quartz.png"],
      ["Frozen tablet", "Frozen_tablet.png"],
      ["Chromium ingot", "Chromium_ingot.png"],
      ["Awakener's orb", "Awakener%27s_orb.png"],
    ],
  },
  'maggot-king': {
    name: "Maggot King",
    tier: 'Elite',
    tileImage: "Maggot_marquess.png", // the picture shown on the board tile
    items: [
      ["Maggot marquess", "Maggot_marquess.png"],
      ["Crimson kisten", "Crimson_kisten.png"],
      ["Elder venator fang", "Elder_venator_fang.png"],
    ],
  },
  'kree-arra': {
    name: "Kree'arra",
    tier: 'Elite',
    tileImage: "Pet_Kree%27arra.png", // the picture shown on the board tile
    items: [
      ["Pet Kree'arra", "Pet_Kree%27arra.png"],
      ["Armadyl helmet", "Armadyl_helmet.png"],
      ["Armadyl chestplate", "Armadyl_chestplate.png"],
      ["Armadyl chainskirt", "Armadyl_chainskirt.png"],
      ["Armadyl hilt", "Armadyl_hilt.png"],
      ["Godsword shard 1", "Godsword_shard_1.png"],
      ["Godsword shard 2", "Godsword_shard_2.png"],
      ["Godsword shard 3", "Godsword_shard_3.png"],
    ],
  },
  'general-graardor': {
    name: "General Graardor",
    tier: 'Elite',
    tileImage: "Pet_General_Graardor.png", // the picture shown on the board tile
    items: [
      ["Pet General Graardor", "Pet_General_Graardor.png"],
      ["Bandos chestplate", "Bandos_chestplate.png"],
      ["Bandos tassets", "Bandos_tassets.png"],
      ["Bandos boots", "Bandos_boots.png"],
      ["Bandos hilt", "Bandos_hilt.png"],
      ["Godsword shard 1", "Godsword_shard_1.png"],
      ["Godsword shard 2", "Godsword_shard_2.png"],
      ["Godsword shard 3", "Godsword_shard_3.png"],
    ],
  },
  'the-corrupted-gauntlet': {
    name: "The Corrupted Gauntlet",
    tier: 'Elite',
    tileImage: "Youngllef.png", // the picture shown on the board tile
    items: [
      ["Youngllef", "Youngllef.png"],
      ["Crystal armour seed", "Crystal_armour_seed.png"],
      ["Crystal weapon seed", "Crystal_weapon_seed.png"],
      ["Enhanced crystal weapon seed", "Enhanced_crystal_weapon_seed.png"],
      ["Gauntlet cape", "Gauntlet_cape.png"],
    ],
  },
  'the-whisperer': {
    name: "The Whisperer",
    tier: 'Elite',
    tileImage: "Wisp.png", // the picture shown on the board tile
    items: [
      ["Wisp", "Wisp.png"],
      ["Siren's staff", "Siren%27s_staff.png"],
      ["Virtus mask", "Virtus_mask.png"],
      ["Virtus robe top", "Virtus_robe_top.png"],
      ["Virtus robe bottom", "Virtus_robe_bottom.png"],
      ["Bellator vestige", "Bellator_vestige.png"],
      ["Shadow quartz", "Shadow_quartz.png"],
      ["Sirenic tablet", "Sirenic_tablet.png"],
      ["Chromium ingot", "Chromium_ingot.png"],
      ["Awakener's orb", "Awakener%27s_orb.png"],
    ],
  },
  'the-leviathan': {
    name: "The Leviathan",
    tier: 'Elite',
    tileImage: "Lil%27viathan.png", // the picture shown on the board tile
    items: [
      ["Lil'viathan", "Lil%27viathan.png"],
      ["Leviathan's lure", "Leviathan%27s_lure.png"],
      ["Virtus mask", "Virtus_mask.png"],
      ["Virtus robe top", "Virtus_robe_top.png"],
      ["Virtus robe bottom", "Virtus_robe_bottom.png"],
      ["Venator vestige", "Venator_vestige.png"],
      ["Smoke quartz", "Smoke_quartz.png"],
      ["Scarred tablet", "Scarred_tablet.png"],
      ["Chromium ingot", "Chromium_ingot.png"],
      ["Awakener's orb", "Awakener%27s_orb.png"],
    ],
  },
  'vardorvis': {
    name: "Vardorvis",
    tier: 'Elite',
    tileImage: "Butch.png", // the picture shown on the board tile
    items: [
      ["Butch", "Butch.png"],
      ["Executioner's axe head", "Executioner%27s_axe_head.png"],
      ["Virtus mask", "Virtus_mask.png"],
      ["Virtus robe top", "Virtus_robe_top.png"],
      ["Virtus robe bottom", "Virtus_robe_bottom.png"],
      ["Ultor vestige", "Ultor_vestige.png"],
      ["Blood quartz", "Blood_quartz.png"],
      ["Strangled tablet", "Strangled_tablet.png"],
      ["Chromium ingot", "Chromium_ingot.png"],
      ["Awakener's orb", "Awakener%27s_orb.png"],
    ],
  },
  'nex': {
    name: "Nex",
    tier: 'Elite',
    tileImage: "Nexling.png", // the picture shown on the board tile
    items: [
      ["Nexling", "Nexling.png"],
      ["Ancient hilt", "Ancient_hilt.png"],
      ["Nihil horn", "Nihil_horn.png"],
      ["Zaryte vambraces", "Zaryte_vambraces.png"],
      ["Torva full helm", "Torva_full_helm_(damaged).png"],
      ["Torva platebody", "Torva_platebody_(damaged).png"],
      ["Torva platelegs", "Torva_platelegs_(damaged).png"],
      ["Nihil shard", "Nihil_shard.png"],
    ],
  },
  'yama': {
    name: "Yama",
    tier: 'Elite',
    tileImage: "Yami.png", // the picture shown on the board tile
    items: [
      ["Yami", "Yami.png"],
      ["Chasm teleport scroll", "Chasm_teleport_scroll.png"],
      ["Oathplate shards", "Oathplate_shards_20.png"],
      ["Oathplate helm", "Oathplate_helm.png"],
      ["Oathplate chest", "Oathplate_chest.png"],
      ["Oathplate legs", "Oathplate_legs.png"],
      ["Soulflame horn", "Soulflame_horn.png"],
      ["Rite of vile transference", "Rite_of_vile_transference.png"],
      ["Forgotten lockbox", "Forgotten_lockbox.png"],
      ["Dossier", "Dossier.png"],
      ["Barrel of demonic tallow", "Barrel_of_demonic_tallow_(full).png"],
    ],
  },
  'tombs-of-amascut': {
    name: "Tombs of Amascut",
    tier: 'Master',
    tileImage: "Tumeken%27s_guardian.png", // the picture shown on the board tile
    items: [
      ["Tumeken's guardian", "Tumeken%27s_guardian.png"],
      ["Tumeken's shadow", "Tumeken%27s_shadow_(uncharged).png"],
      ["Elidinis' ward", "Elidinis%27_ward.png"],
      ["Masori mask", "Masori_mask.png"],
      ["Masori body", "Masori_body.png"],
      ["Masori chaps", "Masori_chaps.png"],
      ["Lightbearer", "Lightbearer.png"],
      ["Osmumten's fang", "Osmumten%27s_fang.png"],
      ["Thread of Elidinis", "Thread_of_Elidinis.png"],
      ["Breach of the Scarab", "Breach_of_the_Scarab.png"],
      ["Eye of the Corruptor", "Eye_of_the_Corruptor.png"],
      ["Jewel of the Sun", "Jewel_of_the_Sun.png"],
      ["Jewel of Amascut", "Jewel_of_Amascut.png"],
      ["Menaphite ornament kit", "Menaphite_ornament_kit.png"],
      ["Cursed phalanx", "Cursed_phalanx.png"],
      ["Masori crafting kit", "Masori_crafting_kit.png"],
      ["Cache of runes", "Cache_of_runes.png"],
      ["Icthlarin's shroud (tier 1)", "Icthlarin%27s_shroud_(tier_1).png"],
      ["Icthlarin's shroud (tier 2)", "Icthlarin%27s_shroud_(tier_2).png"],
      ["Icthlarin's shroud (tier 3)", "Icthlarin%27s_shroud_(tier_3).png"],
      ["Icthlarin's shroud (tier 4)", "Icthlarin%27s_shroud_(tier_4).png"],
      ["Icthlarin's shroud (tier 5)", "Icthlarin%27s_shroud_(tier_5).png"],
      ["Remnant of Akkha", "Remnant_of_Akkha.png"],
      ["Remnant of Ba-Ba", "Remnant_of_Ba-Ba.png"],
      ["Remnant of Kephri", "Remnant_of_Kephri.png"],
      ["Remnant of Zebak", "Remnant_of_Zebak.png"],
      ["Ancient remnant", "Ancient_remnant.png"],
    ],
  },
  'chambers-of-xeric': {
    name: "Chambers of Xeric",
    tier: 'Master',
    tileImage: "Olmlet.png", // the picture shown on the board tile
    items: [
      ["Olmlet", "Olmlet.png"],
      ["Metamorphic dust", "Metamorphic_dust.png"],
      ["Twisted bow", "Twisted_bow.png"],
      ["Elder maul", "Elder_maul.png"],
      ["Kodai insignia", "Kodai_insignia.png"],
      ["Dragon claws", "Dragon_claws.png"],
      ["Ancestral hat", "Ancestral_hat.png"],
      ["Ancestral robe top", "Ancestral_robe_top.png"],
      ["Ancestral robe bottom", "Ancestral_robe_bottom.png"],
      ["Dinh's bulwark", "Dinh%27s_bulwark.png"],
      ["Dexterous prayer scroll", "Dexterous_prayer_scroll.png"],
      ["Arcane prayer scroll", "Arcane_prayer_scroll.png"],
      ["Dragon hunter crossbow", "Dragon_hunter_crossbow.png"],
      ["Twisted buckler", "Twisted_buckler.png"],
      ["Torn prayer scroll", "Torn_prayer_scroll.png"],
      ["Dark relic", "Dark_relic.png"],
      ["Onyx", "Onyx.png"],
      ["Twisted ancestral colour kit", "Twisted_ancestral_colour_kit.png"],
      ["Xeric's guard", "Xeric%27s_guard.png"],
      ["Xeric's warrior", "Xeric%27s_warrior.png"],
      ["Xeric's sentinel", "Xeric%27s_sentinel.png"],
      ["Xeric's general", "Xeric%27s_general.png"],
      ["Xeric's champion", "Xeric%27s_champion.png"],
    ],
  },
  'the-nightmare': {
    name: "The Nightmare",
    tier: 'Master',
    tileImage: "Little_Nightmare.png", // the picture shown on the board tile
    items: [
      ["Little Nightmare", "Little_Nightmare.png"],
      ["Inquisitor's mace", "Inquisitor%27s_mace.png"],
      ["Inquisitor's great helm", "Inquisitor%27s_great_helm.png"],
      ["Inquisitor's hauberk", "Inquisitor%27s_hauberk.png"],
      ["Inquisitor's plateskirt", "Inquisitor%27s_plateskirt.png"],
      ["Nightmare staff", "Nightmare_staff.png"],
      ["Volatile orb", "Volatile_orb.png"],
      ["Harmonised orb", "Harmonised_orb.png"],
      ["Eldritch orb", "Eldritch_orb.png"],
      ["Jar of Dreams", "Jar_of_Dreams.png"],
      ["Slepey tablet", "Slepey_tablet.png"],
      ["Parasitic egg", "Parasitic_egg.png"],
    ],
  },
  'demonic-brutus': {
    name: "Demonic Brutus",
    tier: 'Master',
    tileImage: "Brutus_Boss_icon.png", // the picture shown on the board tile
    items: [
      ["Brutus slippers", "Brutus_slippers.png"],
    ],
  },
  'doom-of-mokhaiotl': {
    name: "Doom of Mokhaiotl",
    tier: 'Master',
    tileImage: "Dom.png", // the picture shown on the board tile
    items: [
      ["Dom", "Dom.png"],
      ["Avernic treads", "Avernic_treads.png"],
      ["Eye of Ayak", "Eye_of_Ayak_(uncharged).png"],
      ["Mokhaiotl cloth", "Mokhaiotl_cloth.png"],
      ["Mokhaiotl waystone", "Mokhaiotl_waystone_5.png"],
      ["Demon tear", "Demon_tear.png"],
    ],
  },
  'the-fractured-archive': {
    name: "The Fractured Archive",
    tier: 'Master',
    tileImage: "Orion.png", // the picture shown on the board tile
    items: [
      ["Orion", "Orion.png"],
      ["Obligator", "Obligator_(uncharged).png"],
      ["Ascension crossbows", "Ascension_crossbows.png"],
      ["Zorya's tome", "Zorya%27s_tome_(uncharged).png"],
      ["Rondache", "Rondache.png"],
      ["Horn of Bran", "Horn_of_Bran.png"],
      ["Fragment of whispering wind", "Fragment_of_whispering_wind.png"],
      ["Fragment of burning fire", "Fragment_of_burning_fire.png"],
      ["Fragment of deep water", "Fragment_of_deep_water.png"],
      ["Fragment of living earth", "Fragment_of_living_earth.png"],
      ["Ascension shards", "Ascension_shards.png"],
      ["Archivist's folio", "Archivist%27s_folio_(inert).png"],
      ["Living record (tier 1)", "Living_record_(tier_1).png"],
      ["Living record (tier 2)", "Living_record_(tier_2).png"],
      ["Living record (tier 3)", "Living_record_(tier_3).png"],
      ["Living record (tier 4)", "Living_record_(tier_4).png"],
      ["Living record (tier 5)", "Living_record_(tier_5).png"],
    ],
  },
  'theatre-of-blood': {
    name: "Theatre of Blood",
    tier: 'Master',
    tileImage: "Lil%27_Zik.png", // the picture shown on the board tile
    items: [
      ["Lil' Zik", "Lil%27_Zik.png"],
      ["Scythe of Vitur", "Scythe_of_Vitur_(uncharged).png"],
      ["Ghrazi rapier", "Ghrazi_rapier.png"],
      ["Sanguinesti staff", "Sanguinesti_staff_(uncharged).png"],
      ["Justiciar faceguard", "Justiciar_faceguard.png"],
      ["Justiciar chestguard", "Justiciar_chestguard.png"],
      ["Justiciar legguards", "Justiciar_legguards.png"],
      ["Avernic defender hilt", "Avernic_defender_hilt.png"],
      ["Vial of blood", "Vial_of_blood.png"],
      ["Sinhaza shroud tier 1", "Sinhaza_shroud_tier_1.png"],
      ["Sinhaza shroud tier 2", "Sinhaza_shroud_tier_2.png"],
      ["Sinhaza shroud tier 3", "Sinhaza_shroud_tier_3.png"],
      ["Sinhaza shroud tier 4", "Sinhaza_shroud_tier_4.png"],
      ["Sinhaza shroud tier 5", "Sinhaza_shroud_tier_5.png"],
      ["Sanguine dust", "Sanguine_dust.png"],
      ["Holy ornament kit", "Holy_ornament_kit.png"],
      ["Sanguine ornament kit", "Sanguine_ornament_kit.png"],
    ],
  },
  'sol-heredit': {
    name: "Sol Heredit",
    tier: 'Master',
    tileImage: "Smol_Heredit.png", // the picture shown on the board tile
    items: [
      ["Smol Heredit", "Smol_Heredit.png"],
      ["Dizana's quiver", "Dizana%27s_quiver_(uncharged).png"],
      ["Sunfire fanatic cuirass", "Sunfire_fanatic_cuirass.png"],
      ["Sunfire fanatic chausses", "Sunfire_fanatic_chausses.png"],
      ["Sunfire fanatic helm", "Sunfire_fanatic_helm.png"],
      ["Echo crystal", "Echo_crystal.png"],
      ["Tonalztics of Ralos", "Tonalztics_of_Ralos_(uncharged).png"],
      ["Sunfire splinters", "Sunfire_splinters_4.png"],
      ["Uncut onyx", "Uncut_onyx.png"],
    ],
  },
  'tzkal-zuk': {
    name: "TzKal-Zuk",
    tier: 'Master',
    tileImage: "Jal-Nib-Rek.png", // the picture shown on the board tile
    items: [
      ["Jal-Nib-Rek", "Jal-Nib-Rek.png"],
      ["Infernal cape", "Infernal_cape.png"],
    ],
  },
};

// Skilling tiles: one per skill, shown with its 99 cape. They have no drops, only the hidden custom-text box, instructions and submissions.
['Attack','Defence','Strength','Hitpoints','Ranging','Prayer','Magic','Cooking','Woodcutting','Fletching','Fishing','Firemaking','Crafting','Smithing','Mining','Herblore','Agility','Thieving','Slayer','Farming','Runecraft','Hunter','Construction','Sailing'].forEach((skill) => {
  BOSSES[skill.toLowerCase()] = { name: skill === 'Ranging' ? 'Ranged' : skill, tier: 'Skilling', skill: true, tileImage: skill + '_cape.png', items: [] };
});

// Challenge tiles: 70 tiles with an everyday item on them. Their names start blank; the admin or an Event Coordinator types one in (stored on the map).
const CHALLENGE_SIZES = {Rope:[31,20],Knife:[19,30],Charcoal:[22,25],Tinderbox:[30,28],Hammer:[23,29],Bucket:[20,29],Pot:[26,28],Shears:[22,29],Spade:[30,28],Logs:[31,25],Feather:[20,32],Bronze_axe:[22,27],Needle:[20,29],Thread:[26,28],Chisel:[20,27],Cabbage:[29,24],Egg:[15,20],Bread:[27,25],Beer:[25,26],Cake:[30,24],Bones:[26,19],Coins_1000:[30,21],Bronze_pickaxe:[29,29],Candle:[8,25],Bowl:[31,23],Jug:[25,28],Bronze_dagger:[21,31],Onion:[17,13],Tuna:[28,23],Fishing_rod:[25,30],Pot_of_flour:[26,28],Raw_chicken:[29,24],Cooked_meat:[28,30],Lobster_pot:[29,27],Ball_of_wool:[26,24],Grimy_guam_leaf:[29,25],Iron_ore:[32,28],Copper_ore:[32,28],Tin_ore:[32,28],Air_rune:[29,28],Fire_rune:[29,28],Oak_logs:[31,25],Cowhide:[29,28],Pizza_base:[30,23],Watermelon:[24,28],Shrimps:[31,23],Redberry_pie:[31,21],Tomato:[21,20],Cheese:[22,16],Vial:[21,30],Eye_of_newt:[13,12],Compost:[20,29],Skull:[25,25],Garlic:[17,13],Marrentill:[29,25],Black_mask:[28,28],Wooden_shield:[27,26],Leather_gloves:[30,26],Amulet_of_glory:[18,29],Mind_rune:[29,28],Leather_boots:[28,29],Cooked_chicken:[29,24],Raw_beef:[28,30],Bucket_of_water:[20,29],Coal:[32,28],Gold_bar:[28,22],Bronze_bar:[28,22],Water_rune:[29,28],Earth_rune:[29,28],Willow_logs:[31,25]}; // each picture's own size in pixels, so tiles can be drawn at a matching scale
['Rope','Knife','Charcoal','Tinderbox','Hammer','Bucket','Pot','Shears','Spade','Logs','Feather','Bronze_axe','Needle','Thread','Chisel','Cabbage','Egg','Bread','Beer','Cake','Bones','Coins_1000','Bronze_pickaxe','Candle','Bowl','Jug','Bronze_dagger','Onion','Tuna','Fishing_rod','Pot_of_flour','Raw_chicken','Cooked_meat','Lobster_pot','Ball_of_wool','Grimy_guam_leaf','Iron_ore','Copper_ore','Tin_ore','Air_rune','Fire_rune','Oak_logs','Cowhide','Pizza_base','Watermelon','Shrimps','Redberry_pie','Tomato','Cheese','Vial','Eye_of_newt','Compost','Skull','Garlic','Marrentill','Black_mask','Wooden_shield','Leather_gloves','Amulet_of_glory','Mind_rune','Leather_boots','Cooked_chicken','Raw_beef','Bucket_of_water','Coal','Gold_bar','Bronze_bar','Water_rune','Earth_rune','Willow_logs'].forEach((item, n) => {
  BOSSES['challenge' + (n + 1)] = { name: '', tier: 'Challenge', skill: true, challenge: true, tileImage: 'ch_' + item + '.png', tileSize: CHALLENGE_SIZES[item], items: [] };
});

// The server uses this file too, to know which bosses exist
if (typeof module !== 'undefined') module.exports = { WIKI, BOSSES, BOSS_TIERS };
