// The bosses that have a submissions page, and the unique items each one drops.
// Each item is [name, image]; the image is its address on the Old School RuneScape Wiki.
const WIKI = 'https://oldschool.runescape.wiki/images/';

const BOSSES = {
  zulrah: {
    name: 'Zulrah',
    tileImage: 'Pet_Snakeling.png', // the picture shown on the board tile (the boss's pet)
    items: [
      ['Tanzanite fang', 'Tanzanite_fang.png'],
      ['Magic fang', 'Magic_fang.png'],
      ['Serpentine visage', 'Serpentine_visage.png'],
      ['Tanzanite mutagen', 'Tanzanite_mutagen.png'],
      ['Magma mutagen', 'Magma_mutagen.png'],
      ['Uncut onyx', 'Uncut_onyx.png'],
      ['Jar of swamp', 'Jar_of_Swamp.png'],
      ['Pet snakeling', 'Pet_Snakeling.png'],
    ],
  },
  vorkath: {
    name: 'Vorkath',
    tileImage: 'Vorki.png',
    items: [
      ['Dragonbone necklace', 'Dragonbone_necklace.png'],
      ['Skeletal visage', 'Skeletal_visage.png'],
      ['Draconic visage', 'Draconic_visage.png'],
      ["Vorkath's head", 'Vorkath%27s_head.png'],
      ['Jar of decay', 'Jar_of_Decay.png'],
      ['Vorki', 'Vorki.png'],
    ],
  },
};
