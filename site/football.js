'use strict';

// Coordinates are in pitch pixels. The goal line matches the original background at y=31.
class Football {
  static line = 31;
  static post = 11.5;
  static radius = 3.8;

  constructor(width, bottom) {
    this.score = 0;
    this.resize(width, bottom);
    this.reset();
  }

  reset() {
    this.player = {x:-.5, y:88, face:'front', stride:0, moving:false, kick:0};
    this.ball = {x:7.5, y:88, vx:0, vy:0, spin:0, held:true, cooldown:0};
    this.celebration = 0;
  }

  resize(width, bottom) {
    this.side = width / 2;
    this.bottom = bottom;
    if (this.player) {
      this.keepPlayerInside();
      if (this.ball.held && Math.abs(this.player.x - this.ball.x) > 10) {
        this.ball.x = this.player.x + Math.sign(this.ball.x - this.player.x) * 8.5;
      }
      this.keepBallInside();
    }
  }

  keepPlayerInside() {
    const p = this.player;
    p.x = Math.max(-this.side + 9, Math.min(this.side - 9, p.x));
    p.y = Math.max(42, Math.min(this.bottom - 4, p.y));
  }

  keepBallInside() {
    const b = this.ball, r = Football.radius;
    b.x = Math.max(-this.side + r, Math.min(this.side - r, b.x));
    b.y = Math.min(this.bottom - r, b.y);
  }

  // Keyboard shots go upfield by default. A tap aims at the tapped spot.
  shoot(dx = 0, dy = -1) {
    const b = this.ball, p = this.player;
    // A straight shot from in front of the net aims at its centre.
    if (dx === 0 && dy === -1 && Math.abs(b.x) <= Football.post) {
      dx = -b.x / (b.y - Football.line);
    }
    const length = Math.hypot(dx, dy);
    if (this.celebration || !b.held || length < .01) return false;
    b.held = false;
    b.cooldown = .22;
    b.vx = 153 * dx / length;
    b.vy = 153 * dy / length;
    p.kick = .19;
    p.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy < 0 ? 'back' : 'front');
    return true;
  }

  step(dt, dx, dy) {
    if (this.celebration > 0) {
      this.celebration -= dt;
      if (this.celebration <= 0) this.reset();
      return;
    }
    const p = this.player, b = this.ball;
    const distance = Math.hypot(dx, dy);
    p.kick = Math.max(0, p.kick - dt);
    p.moving = distance > 0;
    if (p.moving) {
      const stride = dt * (b.held ? 42 : 52);
      dx /= distance;
      dy /= distance;
      p.x += dx * stride;
      p.y += dy * stride;
      this.keepPlayerInside();
      p.stride += stride;
      if (!p.kick) p.face = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'back' : 'front') : (dx < 0 ? 'left' : 'right');
    }
    const oldX = b.x, oldY = b.y;
    if (b.held) {
      // Keep the ball visible beside a foot, including when running towards the net.
      if (p.moving) {
        const foot = Math.sign(dx || b.x - p.x) || 1;
        const target = p.x + foot * (8.7 + Math.sin(p.stride * .6) * .6);
        const follow = 1 - Math.exp(-28 * dt);
        b.x += (target - b.x) * follow;
        b.y += (p.y + dy * 5 - b.y) * follow;
        this.keepBallInside();
      }
    } else {
      const r = Football.radius;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.abs(b.x) > this.side - r) b.vx *= -.74;
      if (b.y > this.bottom - r) b.vy *= -.7;
      this.keepBallInside();
      const inMouth = Math.abs(b.x) + r <= Football.post;
      if (b.y < Football.line + r && !inMouth) {
        b.y = Football.line + r;
        b.vy = Math.abs(b.vy) * .66;
      } else if (b.y <= Football.line - r && inMouth) {
        this.score++;
        this.celebration = 1.25;
        b.vx = b.vy = 0;
        return;
      }
      // Return a shot that stopped short of fully crossing the line.
      if (b.y < Football.line + r && Math.abs(b.vy) < 2) b.vy = 25;
      const speed = Math.hypot(b.vx, b.vy);
      const friction = speed ? Math.max(0, 1 - dt * (1.24 + 19 / speed)) : 0;
      b.vx *= friction;
      b.vy *= friction;
      b.cooldown = Math.max(0, b.cooldown - dt);
      if (!b.cooldown && Math.hypot(p.x - b.x, p.y - b.y) <= 11) {
        b.held = true;
        b.vx = b.vy = 0;
        b.x = p.x + (b.x < p.x ? -8.5 : 8.5);
        b.y = p.y;
        this.keepBallInside();
      }
    }
    b.spin += Math.hypot(b.x - oldX, b.y - oldY) / Football.radius;
  }
}

if (typeof module !== 'undefined') module.exports = Football;
