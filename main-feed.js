// The main page's Submissions box: every boss's submissions, newest first. Players can't post here;
// they post on the boss pages. Organisers can approve, deny and delete from here too.
(() => {
  const status = document.getElementById('status');
  let fade;
  const say = (text, isError) => {
    status.textContent = text;
    status.className = 'status' + (isError ? ' error' : '');
    clearTimeout(fade);
    fade = setTimeout(() => { status.textContent = ''; }, 6000);
  };
  const feed = makeFeed({
    shots: document.getElementById('shots'),
    none: document.getElementById('none'),
    say,
    listUrl: '/api/submissions?all=1',
    showBoss: true,
    folders: true, // earlier days' approved pictures go into one folder per day
  });
  window.whoAmI.then((me) => {
    feed.setMe(me);
    feed.refresh();
  });
  setInterval(() => { if (!document.hidden) feed.load(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) feed.load(); });
})();
