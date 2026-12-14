// Shows one boss's unique items. The boss comes from the address, e.g. boss.html?boss=zulrah
const boss = BOSSES[new URLSearchParams(location.search).get('boss')];

if (!boss) {
  document.getElementById('missing').hidden = false;
} else {
  document.title = boss.name + ' submissions - Living Board Bingo';
  document.getElementById('title').textContent = boss.name;
  const list = document.getElementById('items');
  boss.items.forEach(([name, image]) => {
    const card = document.createElement('div');
    card.className = 'item';
    const pic = document.createElement('div');
    pic.className = 'pic';
    const img = document.createElement('img');
    img.src = WIKI + image;
    img.alt = '';
    img.addEventListener('error', () => img.remove()); // if a picture can't load, the name still shows
    pic.appendChild(img);
    const label = document.createElement('div');
    label.className = 'name';
    label.textContent = name;
    card.append(pic, label);
    list.appendChild(card);
  });
}
