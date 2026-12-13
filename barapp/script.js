// Each clip waits behind a cover that looks like its first frame. Controls appear only once it plays,
// so a covered video never takes keyboard focus. One clip plays at a time.
document.querySelectorAll('.bp-clip').forEach((clip) => {
  const video = clip.querySelector('video');
  const cover = clip.querySelector('.bp-cover');
  cover.addEventListener('click', () => {
    cover.hidden = true;
    video.controls = true;
    video.focus();
    video.play().catch(() => {}); // a blocked autoplay leaves the controls up to press play
  });
  video.addEventListener('play', () => {
    document.querySelectorAll('.bp-clip video').forEach((other) => { if (other !== video) other.pause(); });
  });
});
