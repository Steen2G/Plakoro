export function pulse(scene, target, props) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    scene.tweens.add({ targets: target, ...props, duration: 340, ease: 'Sine.Out' });
}

export function animate(
  scene,
  sprite,
  { start, attack, delta, won, finished, ended, declare, own },
) {
  const scale = sprite.scaleX;
  if (finished && won === false) sprite.setAlpha(0.48);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (start) pulse(scene, sprite, { y: { from: sprite.y - 36, to: sprite.y } });
  if (attack || declare)
    pulse(scene, sprite, {
      x: { from: sprite.x + (own ? 1 : -1) * (attack ? 64 : 20), to: sprite.x },
    });
  if (delta)
    pulse(scene, sprite, {
      alpha: { from: 0.2, to: sprite.alpha },
      scale: { from: scale * (delta > 0 ? 0.75 : 1.16), to: scale },
    });
  if (ended && won != null)
    pulse(scene, sprite, { y: { from: sprite.y + (won ? 32 : -24), to: sprite.y } });
  if (!finished)
    scene.tweens.add({
      targets: sprite,
      y: sprite.y - 4,
      delay: 400,
      duration: 950,
      ease: 'Sine.InOut',
      yoyo: true,
      repeat: -1,
    });
}
