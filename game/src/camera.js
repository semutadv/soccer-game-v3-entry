// The broadcast camera: the whole pitch framed like a television gantry —
// high, side-on, the far touchline near the top of the picture and the near
// touchline at the bottom. The projection carries a real perspective: the
// far touchline is drawn narrower than the near one, so the ground is a
// trapezoid plane seen from the side and can never read as a plan view.
// A gentle pan leans toward the ball, and player scale grows as they come
// toward the near touchline.

import { PITCH, VIEW } from './config.js';
import { clamp, lerp } from './random.js';

export const FRAME = {
  left: 62,
  right: VIEW.width - 62,
  farY: 348,    // far touchline on screen
  nearY: 692,   // near touchline on screen
};

export class Camera {
  constructor() {
    this.panX = 0;
  }

  /** Lean a few pixels toward the action; never enough to lose a goal. */
  follow(ball, dt) {
    const lean = clamp((ball.x - PITCH.centreX) / PITCH.centreX, -1, 1) * 13;
    this.panX = lerp(this.panX, lean, Math.min(1, dt * 2.2));
  }

  projectX(x, y = PITCH.centreY) {
    const t = clamp(y / PITCH.width, 0, 1);
    const spread = 0.88 + 0.24 * t; // far line at 88% width, near line at 112%
    const centre = (FRAME.left + FRAME.right) / 2;
    const unit = (FRAME.right - FRAME.left) / PITCH.length;
    return centre + (x - PITCH.length / 2) * unit * spread + this.panX;
  }

  projectY(y) {
    return FRAME.farY + (y / PITCH.width) * (FRAME.nearY - FRAME.farY);
  }

  project(x, y) {
    return { x: this.projectX(x, y), y: this.projectY(y) };
  }

  /** Players and the ball grow as they come down the picture. */
  scaleAt(y) {
    return 0.92 + 0.58 * (y / PITCH.width);
  }

  /** One world unit across the screen, in pixels. */
  unitX() {
    return (FRAME.right - FRAME.left) / PITCH.length;
  }
}
