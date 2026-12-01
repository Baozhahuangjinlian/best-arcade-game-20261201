// Comet Courier — everything the player sees: the starfield, the ship, parcels,
// the beacon, asteroids, particles, the HUD and every screen. One draw call
// per frame from main.js; the world never draws itself.

import { CFG } from './config.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStars(ctx, world) {
  for (const star of world.stars) {
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(world.time * star.twinkle + star.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = CFG.colours.star;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawBeacon(ctx, world) {
  const beacon = world.beacon;
  const pulse = 1 + 0.1 * Math.sin(beacon.pulse * 3);
  const radius = CFG.beaconRadius * pulse;
  // Outer glow ring.
  ctx.save();
  ctx.strokeStyle = CFG.colours.beacon;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, radius + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  // Rotating dashes mark the delivery ring.
  ctx.lineWidth = 3;
  ctx.strokeStyle = CFG.colours.beaconRing;
  ctx.setLineDash([14, 18]);
  ctx.lineDashOffset = -world.time * 40;
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, radius + 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // Centre label.
  ctx.fillStyle = CFG.colours.beacon;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DELIVER', beacon.x, beacon.y);
}

function drawParcel(ctx, parcel) {
  const bob = Math.sin(parcel.phase) * 2;
  const size = CFG.parcelRadius;
  ctx.save();
  ctx.translate(parcel.x, parcel.y + bob);
  ctx.rotate(Math.sin(parcel.phase * 0.6) * 0.25);
  ctx.shadowColor = CFG.colours.parcel;
  ctx.shadowBlur = 14;
  ctx.fillStyle = CFG.colours.parcel;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.8, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = CFG.colours.parcelGlow;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.55);
  ctx.lineTo(size * 0.42, 0);
  ctx.lineTo(0, size * 0.55);
  ctx.lineTo(-size * 0.42, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAsteroid(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rotation);
  ctx.beginPath();
  const n = rock.bumps.length;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = rock.radius * rock.bumps[i % n];
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = CFG.colours.asteroid;
  ctx.fill();
  ctx.fillStyle = CFG.colours.asteroidDark;
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rock.radius * 0.3, rock.radius * 0.28, rock.radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Red rim: this rock hurts.
  ctx.strokeStyle = CFG.colours.asteroidRim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, world) {
  const ship = world.ship;
  // Engine trail: fading line through recent positions.
  if (ship.trail.length > 1) {
    ctx.save();
    for (let i = 1; i < ship.trail.length; i++) {
      const t = i / ship.trail.length;
      ctx.globalAlpha = t * 0.55;
      ctx.strokeStyle = CFG.colours.trail;
      ctx.lineWidth = 1 + t * 4;
      ctx.beginPath();
      ctx.moveTo(ship.trail[i - 1].x, ship.trail[i - 1].y);
      ctx.lineTo(ship.trail[i].x, ship.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Blink while invulnerable so the player can see the protection.
  if (ship.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.facing);
  ctx.shadowColor = CFG.colours.ship;
  ctx.shadowBlur = 16;
  ctx.fillStyle = CFG.colours.ship;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-13, -12);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Cockpit dot.
  ctx.fillStyle = CFG.colours.shipGlow;
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Carried parcels ride on the ship as a gold stack.
  for (let i = 0; i < world.carried; i++) {
    const ox = -6 - i * 9;
    const oy = 15;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.facing);
    ctx.fillStyle = CFG.colours.parcel;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 5);
    ctx.lineTo(ox + 5, oy);
    ctx.lineTo(ox, oy + 5);
    ctx.lineTo(ox - 5, oy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Near-miss spark.
  if (world.nearMissFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.nearMissFlash * 3);
    ctx.strokeStyle = CFG.colours.shipGlow;
    ctx.lineWidth = 2.5;
    const r = 26 + (0.35 - world.nearMissFlash) * 60;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + world.time * 2;
      ctx.beginPath();
      ctx.moveTo(ship.x + Math.cos(a) * (r - 8), ship.y + Math.sin(a) * (r - 8));
      ctx.lineTo(ship.x + Math.cos(a) * r, ship.y + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.timer);
    ctx.fillStyle = f.colour;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(f.text, f.x, f.y - (1.1 - f.timer) * 34);
  }
  ctx.globalAlpha = 1;
}

function drawShipIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = CFG.colours.ship;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.65, -size * 0.6);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.65, size * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// --- HUD: score top centre, lives top left, wave top right, cargo pips and
// dash bar. Visible on every screen, including the title.
function drawHud(ctx, world) {
  const { viewWidth } = CFG;
  ctx.textBaseline = 'middle';
  // Score.
  ctx.textAlign = 'center';
  ctx.fillStyle = CFG.colours.text;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(String(world.score), viewWidth / 2, 34);
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('SCORE', viewWidth / 2, 64);
  // Best.
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, viewWidth / 2, 84);
  // Lives, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('LIVES', 24, 24);
  for (let i = 0; i < world.lives; i++) drawShipIcon(ctx, 40 + i * 30, 48, 11);
  // Dash cooldown bar under the lives.
  const dashReady = world.ship.dashCooldown <= 0;
  const dashFill = dashReady ? 1 : 1 - world.ship.dashCooldown / CFG.dashCooldown;
  ctx.fillStyle = '#1b2547';
  roundRect(ctx, 24, 66, 92, 8, 4);
  ctx.fill();
  ctx.fillStyle = dashReady ? CFG.colours.ship : CFG.colours.dimText;
  if (dashFill > 0) {
    roundRect(ctx, 24, 66, 92 * dashFill, 8, 4);
    ctx.fill();
  }
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(dashReady ? 'DASH READY [SPACE]' : 'DASH…', 24, 88);
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = CFG.colours.text;
  ctx.font = `bold 28px ${FONT}`;
  ctx.fillText(`WAVE ${world.wave}`, viewWidth - 24, 34);
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`DELIVER ${world.deliveredThisWave}/${world.deliveriesToClear}`, viewWidth - 24, 62);
  // Carried parcels as gold pips under the score.
  const pipCount = CFG.maxCarry;
  const pipGap = 26;
  const startX = viewWidth / 2 - ((pipCount - 1) * pipGap) / 2;
  for (let i = 0; i < pipCount; i++) {
    const x = startX + i * pipGap;
    const y = 108;
    ctx.save();
    ctx.translate(x, y);
    if (i < world.carried) {
      ctx.fillStyle = CFG.colours.parcel;
      ctx.shadowColor = CFG.colours.parcel;
      ctx.shadowBlur = 8;
    } else {
      ctx.fillStyle = '#2a3358';
    }
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`CARGO ${world.carried}/${CFG.maxCarry} — deliver 5 for +250`, viewWidth / 2, 130);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, world.banner.timer);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CFG.colours.text;
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText(world.banner.text, CFG.viewWidth / 2, CFG.viewHeight / 2 - 90);
  ctx.fillStyle = CFG.colours.gold;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(world.banner.sub, CFG.viewWidth / 2, CFG.viewHeight / 2 - 40);
  ctx.restore();
}

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 22, 0.62)';
  ctx.fillRect(0, 0, CFG.viewWidth, CFG.viewHeight);
}

function drawTitle(ctx, world) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CFG.colours.gold;
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('COMET COURIER', CFG.viewWidth / 2, 250);
  ctx.fillStyle = CFG.colours.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Grab parcels. Dodge the rocks. Deliver to the beacon.', CFG.viewWidth / 2, 320);
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('WASD / arrows to fly  •  hold mouse to steer  •  SPACE to dash', CFG.viewWidth / 2, 372);
  ctx.fillText('Deliver 5 parcels at once for +250 — one hit scatters them all', CFG.viewWidth / 2, 406);
  ctx.fillStyle = CFG.colours.ship;
  ctx.font = `bold 30px ${FONT}`;
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS SPACE TO START', CFG.viewWidth / 2, 480);
  ctx.globalAlpha = 1;
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('P pause  •  M mute', CFG.viewWidth / 2, 530);
}

function drawPause(ctx, world) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CFG.colours.text;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('PAUSED', CFG.viewWidth / 2, 330);
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `24px ${FONT}`;
  ctx.fillText('Press P or Esc to keep flying', CFG.viewWidth / 2, 400);
}

function drawGameOver(ctx, world) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CFG.colours.danger;
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('GAME OVER', CFG.viewWidth / 2, 260);
  ctx.fillStyle = CFG.colours.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`FINAL SCORE  ${world.score}`, CFG.viewWidth / 2, 350);
  const best = Math.max(world.best, world.score);
  ctx.fillStyle = CFG.colours.gold;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`BEST  ${best}`, CFG.viewWidth / 2, 408);
  ctx.fillStyle = CFG.colours.dimText;
  ctx.font = `22px ${FONT}`;
  ctx.fillText(`You reached wave ${world.wave} — delivered ${world.deliveredThisWave} of ${world.deliveriesToClear} this wave`, CFG.viewWidth / 2, 456);
  ctx.fillStyle = CFG.colours.ship;
  ctx.font = `bold 30px ${FONT}`;
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS SPACE TO RETRY', CFG.viewWidth / 2, 520);
  ctx.globalAlpha = 1;
}

// Draw one frame. The world is always drawn live behind the title / pause /
// game-over screens, so the menu feels like part of the game.
export function drawWorld(ctx, world) {
  ctx.save();
  // Background.
  const gradient = ctx.createLinearGradient(0, 0, 0, CFG.viewHeight);
  gradient.addColorStop(0, CFG.colours.spaceTop);
  gradient.addColorStop(1, CFG.colours.spaceBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CFG.viewWidth, CFG.viewHeight);
  // Screen shake on a hit.
  if (world.shake > 0) {
    const mag = world.shake;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawStars(ctx, world);
  drawBeacon(ctx, world);
  for (const parcel of world.parcels) drawParcel(ctx, parcel);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock);
  drawShip(ctx, world);
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  ctx.restore();
  drawBanner(ctx, world);
  drawHud(ctx, world);
  if (world.screen === 'title') drawTitle(ctx, world);
  else if (world.screen === 'pause') drawPause(ctx, world);
  else if (world.screen === 'over') drawGameOver(ctx, world);
}
