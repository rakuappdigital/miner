'use strict';

// ============================================================
// POLYFILL — roundRect (Safari < 15.4)
// ============================================================
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    this.beginPath();
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r);
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r);
    this.lineTo(x, y + r);
    this.quadraticCurveTo(x, y, x + r, y);
    this.closePath();
  };
}

// ============================================================
// SOUND MANAGER  (Web Audio API — no external files needed)
// ============================================================
class SoundManager {
  constructor() {
    try { this._ac = new (window.AudioContext || window.webkitAudioContext)(); }
    catch(e) { this._ac = null; }
  }

  _resume() { if (this._ac?.state === 'suspended') this._ac.resume(); }

  _play(fn) {
    if (!this._ac) return;
    this._resume();
    try { fn(this._ac); } catch(e) {}
  }

  playLaunch() {
    this._play(ac => {
      const osc = ac.createOscillator(), g = ac.createGain();
      osc.connect(g); g.connect(ac.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(700, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(160, ac.currentTime + 0.28);
      g.gain.setValueAtTime(0.3, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.28);
      osc.start(); osc.stop(ac.currentTime + 0.28);
    });
  }

  playGrab() {
    this._play(ac => {
      // metallic clank via noise burst + bandpass
      const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.14), ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++)
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.18));
      const src = ac.createBufferSource();
      const filt = ac.createBiquadFilter();
      const g = ac.createGain();
      filt.type = 'bandpass'; filt.frequency.value = 1400; filt.Q.value = 3;
      src.buffer = buf;
      src.connect(filt); filt.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.55, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
      src.start(); src.stop(ac.currentTime + 0.14);
    });
  }

  playRetract() {
    this._play(ac => {
      // rope-creak / pulley rumble
      const osc = ac.createOscillator(), g = ac.createGain();
      osc.connect(g); g.connect(ac.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(85, ac.currentTime);
      osc.frequency.linearRampToValueAtTime(140, ac.currentTime + 0.9);
      g.gain.setValueAtTime(0.13, ac.currentTime);
      g.gain.setValueAtTime(0.13, ac.currentTime + 0.6);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.9);
      osc.start(); osc.stop(ac.currentTime + 0.9);
    });
  }

  playDeliver() {
    this._play(ac => {
      [523, 659, 784, 1047].forEach((f, i) => {
        const osc = ac.createOscillator(), g = ac.createGain();
        osc.connect(g); g.connect(ac.destination);
        const t = ac.currentTime + i * 0.07;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.start(t); osc.stop(t + 0.14);
      });
    });
  }
}

// ============================================================
// UTILS
// ============================================================
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist  = (ax, ay, bx, by) => Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);
const rand  = (lo, hi) => Math.random() * (hi - lo) + lo;
const randI = (lo, hi) => Math.floor(rand(lo, hi + 1));

// ============================================================
// INPUT MANAGER
// Tracks: actionJustPressed, clickX/Y in canvas coords
// Works with mouse, keyboard (Space/ArrowDown) and touch
// ============================================================
class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this._fired     = false;
    this._prevFired = false;
    this.clickX = 0;
    this.clickY = 0;

    // Held state: true while key is pressed
    this.held = {};
    // Keys pressed this frame (cleared each update)
    this._justDown   = {};
    this.justDown    = {};

    const fire = (cx, cy) => {
      const r = canvas.getBoundingClientRect();
      // Use logical game coords (independent of DPR)
      this.clickX = (cx - r.left) * (CONFIG.CANVAS.W / r.width);
      this.clickY = (cy - r.top)  * (CONFIG.CANVAS.H / r.height);
      this._fired = true;
    };

    const NAV = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter','Escape'];

    canvas.addEventListener('click',     e => fire(e.clientX, e.clientY));
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      fire(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, { passive: false });

    window.addEventListener('keydown', e => {
      if (NAV.includes(e.code)) e.preventDefault();
      if (!this.held[e.code]) this._justDown[e.code] = true;
      this.held[e.code] = true;
      if (e.code === 'Space' || e.code === 'ArrowDown') this._fired = true;
    });

    window.addEventListener('keyup', e => {
      this.held[e.code] = false;
    });
  }

  update() {
    this.justPressed = !this._prevFired && this._fired;
    this._prevFired  = this._fired;
    this._fired      = false;
    this.justDown    = this._justDown;
    this._justDown   = {};
  }

  /** True while key is held down */
  isHeld(code) { return !!this.held[code]; }
  /** True only on the first frame a key was pressed */
  keyDown(code) { return !!this.justDown[code]; }
}

// ============================================================
// HOOK
// ============================================================
const HS = { SWINGING: 0, EXTENDING: 1, RETRACTING: 2 };

class Hook {
  constructor(ox, oy) {
    this.ox = ox; this.oy = oy;
    this.angle    = 0;
    this.angVel   = CONFIG.HOOK.SWING_SPEED;
    this.length   = 0;
    this.state    = HS.SWINGING;
    this.item     = null;      // grabbed item
    this.retSpeed = CONFIG.HOOK.RETRACT_BASE_SPEED;
    this.tntFuse  = 0;
  }

  get tipX() { return this.ox + Math.sin(this.angle) * this.length; }
  get tipY() { return this.oy + Math.cos(this.angle) * this.length; }

  shoot() {
    if (this.state !== HS.SWINGING) return;
    this.state = HS.EXTENDING;
  }

  grab(item, mult) {
    this.item  = item;
    item.grabbed = true;
    const spd = Math.max(
      CONFIG.HOOK.MIN_RETRACT_SPEED,
      (CONFIG.HOOK.RETRACT_BASE_SPEED * mult) / item.def.weight
    );
    this.retSpeed = spd;
    this.state    = HS.RETRACTING;
    if (item.type === 'TNT') this.tntFuse = CONFIG.TNT.FUSE_TIME;
  }

  // Returns item reference then clears it; hook keeps retracting empty
  detachItem() {
    const it = this.item;
    this.item    = null;
    this.tntFuse = 0;
    this.retSpeed = CONFIG.HOOK.RETRACT_BASE_SPEED * 2;
    return it;
  }

  update(dt, onDelivered, held = {}) {
    if (this.state === HS.SWINGING) {
      const goLeft  = held['ArrowLeft']  || held['KeyA'];
      const goRight = held['ArrowRight'] || held['KeyD'];

      if (goLeft && !goRight) {
        // Manual: steer left, auto-swing continues but angle pulled leftward
        this.angVel = -Math.abs(this.angVel || CONFIG.HOOK.SWING_SPEED);
        this.angle  = Math.max(-CONFIG.HOOK.SWING_RANGE, this.angle + this.angVel * dt * 2.2);
      } else if (goRight && !goLeft) {
        this.angVel = Math.abs(this.angVel || CONFIG.HOOK.SWING_SPEED);
        this.angle  = Math.min(CONFIG.HOOK.SWING_RANGE, this.angle + this.angVel * dt * 2.2);
      } else {
        // Auto pendulum swing
        this.angle += this.angVel * dt;
        if (Math.abs(this.angle) >= CONFIG.HOOK.SWING_RANGE) {
          this.angVel *= -1;
          this.angle   = Math.sign(this.angle) * CONFIG.HOOK.SWING_RANGE;
        }
      }
      this.length = 0;

    } else if (this.state === HS.EXTENDING) {
      this.length += CONFIG.HOOK.EXTEND_SPEED * dt;
      if (this.length >= CONFIG.HOOK.MAX_LENGTH) {
        this.length   = CONFIG.HOOK.MAX_LENGTH;
        this.retSpeed = CONFIG.HOOK.RETRACT_BASE_SPEED * 2;
        this.state    = HS.RETRACTING;
      }

    } else {
      // RETRACTING
      if (this.tntFuse > 0) this.tntFuse -= dt;

      this.length -= this.retSpeed * dt;
      if (this.item) {
        this.item.x = this.tipX;
        this.item.y = this.tipY;
      }

      if (this.length <= 0) {
        this.length = 0;
        this.state  = HS.SWINGING;
        const delivered = this.item;
        this.item    = null;
        this.tntFuse = 0;
        onDelivered(delivered);
      }
    }
  }

  draw(ctx) {
    // Swinging: show just the dangling hook head — direction visible, no path hint
    if (this.state === HS.SWINGING) {
      const dangle = 28; // short rope from origin
      const hx = this.ox + Math.sin(this.angle) * dangle;
      const hy = this.oy + Math.cos(this.angle) * dangle;

      // Short rope segment
      ctx.beginPath();
      ctx.moveTo(this.ox, this.oy);
      ctx.lineTo(hx, hy);
      ctx.strokeStyle = '#3A3A3A';
      ctx.lineWidth   = 2.5;
      ctx.stroke();

      // Hook claw
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(this.angle);
      ctx.fillStyle   = '#555';
      ctx.strokeStyle = NOIR.BLACK;
      ctx.lineWidth   = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#888'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      [[-8,-6],[0,-8],[8,-6]].forEach(([tx,ty]) => {
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(0, 4); ctx.stroke();
      });
      ctx.strokeStyle = NOIR.BLACK; ctx.lineWidth = 1;
      [[-8,-6],[0,-8],[8,-6]].forEach(([tx,ty]) => {
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(0, 4); ctx.stroke();
      });
      ctx.restore();
      return;
    }

    // Cable rope — slight sag curve based on length + angle velocity
    const sagX = Math.sin(this.angle) * this.length * 0.06 + this.angVel * 8;
    const midX  = (this.ox + this.tipX) / 2 + sagX;
    const midY  = (this.oy + this.tipY) / 2 + this.length * 0.04;

    // Rope shadow
    ctx.beginPath();
    ctx.moveTo(this.ox + 2, this.oy + 2);
    ctx.quadraticCurveTo(midX + 2, midY + 2, this.tipX + 2, this.tipY + 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth   = 4;
    ctx.stroke();

    // Main rope
    ctx.beginPath();
    ctx.moveTo(this.ox, this.oy);
    ctx.quadraticCurveTo(midX, midY, this.tipX, this.tipY);
    ctx.strokeStyle = '#3A3A3A';
    ctx.lineWidth   = 3;
    ctx.stroke();

    // Specular highlight on rope
    ctx.beginPath();
    ctx.moveTo(this.ox, this.oy);
    ctx.quadraticCurveTo(midX - 1, midY - 1, this.tipX, this.tipY);
    ctx.strokeStyle = 'rgba(200,200,200,0.14)';
    ctx.lineWidth   = 1;
    ctx.stroke();

    // Grappling hook claw
    ctx.save();
    ctx.translate(this.tipX, this.tipY);
    ctx.rotate(this.angle);

    // Hook body
    ctx.fillStyle   = '#555';
    ctx.strokeStyle = NOIR.BLACK;
    ctx.lineWidth   = 2;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // 3 tines
    ctx.strokeStyle = '#888';
    ctx.lineWidth   = 2.5;
    [[-9,-7],[0,-9],[9,-7]].forEach(([hx,hy]) => {
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(0, 5); ctx.stroke();
    });
    ctx.strokeStyle = NOIR.BLACK;
    ctx.lineWidth   = 1;
    [[-9,-7],[0,-9],[9,-7]].forEach(([hx,hy]) => {
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(0, 5); ctx.stroke();
    });

    ctx.restore();

    // Smoke bomb fuse flash
    if (this.tntFuse > 0) {
      const flash = Math.sin(Date.now() / 80) > 0;
      if (flash) {
        ctx.fillStyle  = '#88CC44';
        ctx.font       = 'bold 13px monospace';
        ctx.textAlign  = 'center';
        ctx.fillText(`💨 ${this.tntFuse.toFixed(1)}s`, this.tipX, this.tipY - 26);
      }
    }
  }
}

// ============================================================
// ITEM
// ============================================================
class Item {
  constructor(type, x, y) {
    this.type    = type;
    this.def     = ITEMS[type];
    this.x       = x;
    this.y       = y;
    this.grabbed = false;
    this.gone    = false;
    this.pulse   = rand(0, Math.PI * 2);

    // Grab jolt & sway (activated by triggerJolt)
    this.joltX    = 0; this.joltY = 0;
    this.swayAmp  = 0; this.swayPhase = 0; this.swayFreq = 5;

    // Mystery bag: randomise value at spawn
    this.value = (type === 'MYSTERY_BAG') ? randI(50, 800) : this.def.value;

    // Moving items
    if (this.def.moving) {
      this.startX    = x;
      this.moveDir   = Math.random() > 0.5 ? 1 : -1;
      this.moveRange = rand(40, 90);
    }
  }

  triggerJolt() {
    this.joltX    = (Math.random() - 0.5) * 24;
    this.joltY    = -7 - Math.random() * 11;
    this.swayAmp  = 11 + Math.random() * 13;
    this.swayPhase = Math.random() * Math.PI * 2;
    this.swayFreq  = 3.6 + Math.random() * 3.0;
  }

  update(dt) {
    if (this.gone) return;
    this.pulse += dt * 2.2;
    if (this.grabbed) {
      // Damped jolt decay
      const jd = Math.exp(-5.5 * dt);
      this.joltX *= jd; this.joltY *= jd;
      // Damped pendulum sway
      this.swayAmp   *= Math.exp(-0.9 * dt);
      this.swayPhase += this.swayFreq * dt;
      return;
    }
    if (this.def.moving) {
      this.x += this.moveDir * this.def.moveSpeed * dt;
      if (Math.abs(this.x - this.startX) > this.moveRange) this.moveDir *= -1;
      this.x = clamp(this.x, CONFIG.GAME.AREA_LEFT + this.def.radius, CONFIG.GAME.AREA_RIGHT - this.def.radius);
    }
  }

  hits(px, py) {
    if (this.grabbed || this.gone) return false;
    return dist(this.x, this.y, px, py) <= this.def.radius;
  }

  draw(ctx) {
    if (this.gone) return;
    const { x, y, def, type } = this;
    const r = def.radius;
    const s = 1 + Math.sin(this.pulse) * 0.035;

    // Sway/jolt offset applied when grabbed
    const offX = this.grabbed ? (this.joltX + Math.sin(this.swayPhase) * this.swayAmp) : 0;
    const offY = this.grabbed ? this.joltY : 0;
    const dx = x + offX, dy = y + offY;

    // Thin wire from hook tip to item when swaying
    if (this.grabbed && (Math.abs(offX) > 2 || Math.abs(offY) > 2)) {
      ctx.save();
      ctx.strokeStyle = '#555';
      ctx.lineWidth   = 1.5;
      ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(dx, dy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(dx, dy);

    // Drop shadow
    ctx.beginPath();
    ctx.ellipse(4, r * 0.45 + 4, r * 0.72, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();

    ctx.scale(s, s);

    // ── TABLOLAR ───────────────────────────────────────────────
    if (def.shape === 'painting_sm' || def.shape === 'painting_md' || def.shape === 'painting_lg') {
      const fw = r * 1.62, fh = r * 1.9;
      const fw2 = fw / 2, fh2 = fh / 2;
      const brd = r * 0.18;
      const iw = fw - brd * 2, ih = fh - brd * 2;

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(-fw2+5, -fh2+5, fw, fh);

      // Gold frame
      const fg = ctx.createLinearGradient(-fw2,-fh2,fw2,fh2);
      fg.addColorStop(0,'#F2CC48'); fg.addColorStop(0.35,NOIR.GOLD);
      fg.addColorStop(0.7,'#B08800'); fg.addColorStop(1,'#7A5200');
      ctx.fillStyle = fg; ctx.fillRect(-fw2,-fh2,fw,fh);
      // Bevel highlight/shadow
      ctx.fillStyle='rgba(255,230,90,0.22)'; ctx.fillRect(-fw2+2,-fh2+2,fw-4,3);
      ctx.fillStyle='rgba(255,230,90,0.12)'; ctx.fillRect(-fw2+2,-fh2+2,3,fh-4);
      ctx.fillStyle='rgba(0,0,0,0.3)'; ctx.fillRect(-fw2+2,fh2-5,fw-4,3);
      ctx.fillStyle='rgba(0,0,0,0.2)'; ctx.fillRect(fw2-5,-fh2+2,3,fh-4);
      // Canvas background
      ctx.fillStyle='#0C0C14'; ctx.fillRect(-iw/2,-ih/2,iw,ih);

      if (def.shape === 'painting_sm') {
        // ── Klimt-inspired rose window ──
        // Background
        ctx.fillStyle='#060610'; ctx.fillRect(-iw/2,-ih/2,iw,ih);
        // Radiating spokes
        ctx.strokeStyle='rgba(212,160,23,0.3)'; ctx.lineWidth=0.7;
        for(let li=0;li<12;li++){const a=(li/12)*Math.PI*2; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a)*iw*0.46,Math.sin(a)*ih*0.46); ctx.stroke();}
        // Concentric rings (alternating gold / white)
        [0.38,0.28,0.18,0.10].forEach((frac,ri)=>{
          ctx.strokeStyle=ri%2===0?'#D4A017':'rgba(255,255,220,0.28)';
          ctx.lineWidth=ri%2===0?1.8:0.9;
          ctx.beginPath(); ctx.arc(0,0,iw*frac,0,Math.PI*2); ctx.stroke();
        });
        // Petal shapes at mid-ring
        ctx.fillStyle='rgba(212,160,23,0.45)';
        for(let pi=0;pi<8;pi++){const a=(pi/8)*Math.PI*2; ctx.beginPath(); ctx.ellipse(Math.cos(a)*iw*0.2,Math.sin(a)*ih*0.2,iw*0.06,iw*0.03,a,0,Math.PI*2); ctx.fill();}
        // Center jewel
        const cj=ctx.createRadialGradient(-iw*0.02,-iw*0.02,0,0,0,iw*0.11);
        cj.addColorStop(0,'#FFFFD0'); cj.addColorStop(1,'#C8A000');
        ctx.fillStyle=cj; ctx.beginPath(); ctx.arc(0,0,iw*0.1,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(255,255,220,0.7)'; ctx.beginPath(); ctx.arc(-iw*0.03,-iw*0.03,iw*0.04,0,Math.PI*2); ctx.fill();

      } else if (def.shape === 'painting_md') {
        // ── Moonlit landscape ──
        ctx.fillStyle='#040410'; ctx.fillRect(-iw/2,-ih/2,iw,ih);
        // Sky
        const skyG=ctx.createLinearGradient(0,-ih/2,0,ih*0.08);
        skyG.addColorStop(0,'#03030C'); skyG.addColorStop(1,'#07072A');
        ctx.fillStyle=skyG; ctx.fillRect(-iw/2,-ih/2,iw,ih*0.58);
        // Stars
        ctx.fillStyle='rgba(255,255,240,0.75)';
        [[-iw*.32,-ih*.42],[iw*.08,-ih*.38],[-iw*.06,-ih*.26],[iw*.34,-ih*.22],[-iw*.18,-ih*.16]].forEach(([sx,sy])=>{ctx.beginPath();ctx.arc(sx,sy,0.9,0,Math.PI*2);ctx.fill();});
        // Moon
        ctx.fillStyle='rgba(248,248,210,0.96)'; ctx.beginPath(); ctx.arc(iw*0.28,-ih*0.3,ih*0.1,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(248,248,210,0.1)'; ctx.beginPath(); ctx.arc(iw*0.28,-ih*0.3,ih*0.18,0,Math.PI*2); ctx.fill();
        // Water
        ctx.fillStyle='#020210'; ctx.fillRect(-iw/2,ih*0.08,iw,ih*0.42);
        // Moon reflection
        const rg=ctx.createLinearGradient(iw*0.2,ih*0.08,iw*0.36,ih/2);
        rg.addColorStop(0,'rgba(248,248,210,0.28)'); rg.addColorStop(1,'rgba(248,248,210,0.02)');
        ctx.fillStyle=rg; ctx.beginPath(); ctx.ellipse(iw*0.28,ih*0.3,iw*0.06,ih*0.2,0,0,Math.PI*2); ctx.fill();
        // Rolling hills
        ctx.fillStyle='#060618'; ctx.beginPath(); ctx.moveTo(-iw/2,ih/2);
        ctx.quadraticCurveTo(-iw*0.12,ih*0.06,iw*0.08,ih*0.1); ctx.quadraticCurveTo(iw*0.28,ih*0.14,iw/2,ih/2); ctx.closePath(); ctx.fill();
        // Tree silhouette
        ctx.fillStyle='#030308';
        ctx.fillRect(-iw*0.35,-ih*0.08,iw*0.055,ih*0.3);
        ctx.beginPath(); ctx.arc(-iw*0.32,-ih*0.1,iw*0.1,0,Math.PI*2); ctx.fill();
        // Water ripples
        ctx.strokeStyle='rgba(248,248,210,0.1)'; ctx.lineWidth=0.6;
        [ih*0.2,ih*0.28,ih*0.36].forEach(ry=>{ctx.beginPath();ctx.moveTo(-iw*0.38,ry);ctx.lineTo(iw*0.38,ry);ctx.stroke();});

      } else {
        // ── Mona Lisa detailed ──
        const bgG=ctx.createLinearGradient(-iw/2,-ih/2,iw/2,ih/2);
        bgG.addColorStop(0,'#20180A'); bgG.addColorStop(1,'#120C04');
        ctx.fillStyle=bgG; ctx.fillRect(-iw/2,-ih/2,iw,ih);
        // Sfumato haze
        ctx.fillStyle='rgba(60,50,25,0.22)'; ctx.fillRect(-iw/2,-ih*0.06,iw/2,ih*0.56);
        ctx.fillStyle='rgba(40,55,70,0.18)'; ctx.fillRect(0,-ih*0.06,iw/2,ih*0.56);
        // Background mountains
        ctx.fillStyle='rgba(35,42,55,0.45)';
        ctx.beginPath(); ctx.moveTo(-iw/2,ih*0.05); ctx.quadraticCurveTo(-iw*0.18,-ih*0.06,-iw*0.04,ih*0.02); ctx.lineTo(-iw/2,ih*0.1); ctx.closePath(); ctx.fill();
        ctx.fillStyle='rgba(50,42,32,0.4)';
        ctx.beginPath(); ctx.moveTo(iw*0.06,ih*0.04); ctx.quadraticCurveTo(iw*0.26,-ih*0.08,iw/2,-ih*0.01); ctx.lineTo(iw/2,ih*0.1); ctx.closePath(); ctx.fill();
        // Dark drapery/body
        ctx.fillStyle='#180E04';
        ctx.beginPath(); ctx.moveTo(-iw*0.38,ih/2); ctx.quadraticCurveTo(-iw*0.32,ih*0.08,-iw*0.17,ih*0.04); ctx.lineTo(iw*0.17,ih*0.04); ctx.quadraticCurveTo(iw*0.32,ih*0.08,iw*0.38,ih/2); ctx.closePath(); ctx.fill();
        // Hair
        ctx.fillStyle='#100802';
        ctx.beginPath(); ctx.ellipse(0,-ih*0.24,iw*0.24,ih*0.18,0,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='#100802'; ctx.lineWidth=r*0.14; ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(-iw*0.24,-ih*0.24); ctx.quadraticCurveTo(-iw*0.3,ih*0.0,-iw*0.25,ih*0.06); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(iw*0.24,-ih*0.24); ctx.quadraticCurveTo(iw*0.3,ih*0.0,iw*0.25,ih*0.06); ctx.stroke();
        // Face
        ctx.fillStyle='#C89060';
        ctx.beginPath(); ctx.ellipse(0,-ih*0.25,iw*0.2,ih*0.2,0,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(70,35,8,0.15)'; ctx.beginPath(); ctx.ellipse(iw*0.06,-ih*0.24,iw*0.12,ih*0.15,0.2,0,Math.PI*2); ctx.fill();
        // Eyes
        ctx.fillStyle='#2A1808';
        ctx.beginPath(); ctx.ellipse(-iw*0.07,-ih*0.3,iw*0.05,ih*0.024,0,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(iw*0.07,-ih*0.3,iw*0.05,ih*0.024,0,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(255,240,200,0.18)';
        ctx.beginPath(); ctx.arc(-iw*0.055,-ih*0.305,iw*0.014,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(iw*0.085,-ih*0.305,iw*0.014,0,Math.PI*2); ctx.fill();
        // That smile
        ctx.strokeStyle='rgba(90,40,15,0.5)'; ctx.lineWidth=0.9;
        ctx.beginPath(); ctx.arc(0,-ih*0.14,iw*0.08,0.25,Math.PI-0.25); ctx.stroke();
        // Folded hands
        ctx.fillStyle='#C89060';
        ctx.beginPath(); ctx.ellipse(-iw*0.12,ih*0.32,iw*0.15,ih*0.08,-0.2,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(iw*0.1,ih*0.34,iw*0.12,ih*0.08,0.25,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='rgba(90,45,10,0.22)'; ctx.lineWidth=0.7;
        for(let ki=0;ki<4;ki++){ctx.beginPath();ctx.arc(-iw*0.2+ki*iw*0.1,ih*0.3,iw*0.022,0,Math.PI*2);ctx.stroke();}
        // Varnish crackle
        ctx.strokeStyle='rgba(0,0,0,0.07)'; ctx.lineWidth=0.4;
        for(let ci=0;ci<6;ci++){ctx.beginPath();ctx.moveTo(-iw/2+ci*iw*0.18,-ih/2);ctx.lineTo(-iw/2+(ci+1)*iw*0.18,ih/2);ctx.stroke();}
      }

      // Frame outline
      ctx.strokeStyle = NOIR.BLACK; ctx.lineWidth = 3;
      ctx.strokeRect(-fw2, -fh2, fw, fh);

    // ── MÜCEVHER — Elmas ────────────────────────────────────────
    } else if (def.shape === 'jewel') {
      // Velvet cushion
      ctx.fillStyle='#230818';
      ctx.beginPath(); ctx.roundRect(-r*0.96,-r*0.4,r*1.92,r*1.38,r*0.14); ctx.fill();
      ctx.strokeStyle='#580A28'; ctx.lineWidth=1.5; ctx.stroke();
      // Velvet sheen
      ctx.fillStyle='rgba(160,30,80,0.18)';
      ctx.beginPath(); ctx.roundRect(-r*0.88,-r*0.3,r*0.72,r*1.2,r*0.12); ctx.fill();
      // Corner tassels
      ctx.fillStyle='#C8A030';
      [[-r*0.88,-r*0.3],[r*0.88,-r*0.3],[-r*0.88,r*0.88],[r*0.88,r*0.88]].forEach(([tx,ty])=>{
        ctx.beginPath(); ctx.arc(tx,ty,r*0.1,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='#A08020'; ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(tx,ty+Math.sign(ty+0.01)*r*0.17); ctx.stroke();
      });
      // Mounting ring
      ctx.strokeStyle='#A08000'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(0,r*0.22,r*0.72,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0,r*0.22,r*0.62,0,Math.PI*2); ctx.stroke();
      // Diamond shadow
      ctx.fillStyle='rgba(0,0,0,0.38)';
      ctx.beginPath(); ctx.ellipse(3,r*0.25+3,r*0.62,r*0.55,0,0,Math.PI*2); ctx.fill();
      // Diamond outer girdle (8 facets)
      const NF=8;
      const dOut=[]; for(let fi=0;fi<NF;fi++){const a=(fi/NF)*Math.PI*2-Math.PI/NF; dOut.push([Math.cos(a)*r*0.62,r*0.22+Math.sin(a)*r*0.55]);}
      ctx.beginPath(); dOut.forEach(([vx,vy],i)=>i===0?ctx.moveTo(vx,vy):ctx.lineTo(vx,vy)); ctx.closePath();
      const dg=ctx.createRadialGradient(-r*0.15,r*0.0,0,0,r*0.22,r*0.68);
      dg.addColorStop(0,'#FFFFFF'); dg.addColorStop(0.2,'#E8F8FF'); dg.addColorStop(0.6,'#88DDFF'); dg.addColorStop(1,'#1A6688');
      ctx.fillStyle=dg; ctx.fill(); ctx.strokeStyle='#AAEEFF'; ctx.lineWidth=1.5; ctx.stroke();
      // Facet lines
      ctx.strokeStyle='rgba(255,255,255,0.45)'; ctx.lineWidth=0.6;
      for(let fi=0;fi<NF;fi++){ctx.beginPath();ctx.moveTo(0,r*0.22);ctx.lineTo(dOut[fi][0],dOut[fi][1]);ctx.stroke();}
      // Inner table octagon
      const dIn=[]; for(let fi=0;fi<NF;fi++){const a=(fi/NF)*Math.PI*2-Math.PI/NF; dIn.push([Math.cos(a)*r*0.26,r*0.22+Math.sin(a)*r*0.23]);}
      ctx.beginPath(); dIn.forEach(([vx,vy],i)=>i===0?ctx.moveTo(vx,vy):ctx.lineTo(vx,vy)); ctx.closePath();
      ctx.fillStyle='rgba(255,255,255,0.82)'; ctx.fill(); ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=0.5; ctx.stroke();
      // Rainbow flash on one facet
      const spA=(Date.now()/600)%(Math.PI*2);
      ctx.beginPath(); ctx.moveTo(0,r*0.22); ctx.arc(0,r*0.22,r*0.62,spA,spA+Math.PI/NF); ctx.closePath();
      ctx.fillStyle=`hsla(${(Date.now()/14)%360},85%,65%,0.45)`; ctx.fill();
      // Sparkle
      const spAlpha=0.55+0.45*Math.sin(Date.now()/220);
      ctx.fillStyle=`rgba(255,255,255,${spAlpha})`; ctx.beginPath(); ctx.arc(-r*0.1,r*0.05,r*0.09,0,Math.PI*2); ctx.fill();

    // ── GÜVENLİK KAMERASI — dome tipi ─────────────────────────
    } else if (def.shape === 'camera') {
      // Dome housing
      const dcg=ctx.createRadialGradient(-r*0.25,-r*0.25,0,0,0,r);
      dcg.addColorStop(0,'#3A3A3A'); dcg.addColorStop(0.7,'#202020'); dcg.addColorStop(1,'#0E0E0E');
      ctx.fillStyle=dcg;
      ctx.beginPath(); ctx.arc(0,r*0.08,r*0.9,Math.PI,0); ctx.closePath(); ctx.fill();
      ctx.fillRect(-r*0.9,r*0.06,r*1.8,r*0.06);
      ctx.strokeStyle='#383838'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(0,r*0.08,r*0.9,Math.PI,0); ctx.stroke();
      // Dome sheen
      ctx.fillStyle='rgba(255,255,255,0.05)';
      ctx.beginPath(); ctx.ellipse(-r*0.35,-r*0.3,r*0.45,r*0.22,-0.5,0,Math.PI*2); ctx.fill();
      // Mounting bracket
      ctx.fillStyle='#181818'; ctx.fillRect(-r*0.22,r*0.12,r*0.44,r*0.42);
      ctx.beginPath(); ctx.arc(0,r*0.54,r*0.28,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#2A2A2A'; ctx.lineWidth=1.5; ctx.stroke();
      // Screws
      [[-r*0.12,r*0.28],[r*0.12,r*0.28]].forEach(([sx,sy])=>{
        ctx.fillStyle='#444'; ctx.beginPath(); ctx.arc(sx,sy,r*0.055,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='#222'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(sx-r*0.04,sy); ctx.lineTo(sx+r*0.04,sy); ctx.stroke();
      });
      // Dark dome glass
      const lg=ctx.createRadialGradient(-r*0.2,-r*0.1,0,0,r*0.02,r*0.55);
      lg.addColorStop(0,'#1A3358'); lg.addColorStop(0.5,'#0A1832'); lg.addColorStop(1,'#030815');
      ctx.fillStyle=lg; ctx.beginPath(); ctx.arc(0,-r*0.02,r*0.55,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#162038'; ctx.lineWidth=2; ctx.stroke();
      // Lens reflections
      ctx.fillStyle='rgba(80,120,220,0.22)'; ctx.beginPath(); ctx.arc(-r*0.15,-r*0.2,r*0.2,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(200,220,255,0.42)'; ctx.beginPath(); ctx.arc(-r*0.2,-r*0.26,r*0.07,0,Math.PI*2); ctx.fill();
      // REC indicator
      const bl2=Math.sin(Date.now()/360)>0;
      ctx.fillStyle=bl2?'#FF2200':'#550000'; ctx.beginPath(); ctx.arc(r*0.52,-r*0.5,r*0.1,0,Math.PI*2); ctx.fill();
      if(bl2){ctx.fillStyle='rgba(255,50,0,0.25)'; ctx.beginPath(); ctx.arc(r*0.52,-r*0.5,r*0.22,0,Math.PI*2); ctx.fill();}
      // IR emitter ring
      ctx.fillStyle='rgba(100,80,200,0.32)';
      for(let di=0;di<8;di++){const da=(di/8)*Math.PI*2; ctx.beginPath(); ctx.arc(Math.cos(da)*r*0.62,r*0.02+Math.sin(da)*r*0.58,r*0.04,0,Math.PI*2); ctx.fill();}

    // ── TAŞ BÜST — klasik Roma ─────────────────────────────────
    } else if (def.shape === 'bust') {
      const pw=r*0.88, ph=r*0.55;
      // Pedestal
      const pgrd=ctx.createLinearGradient(-pw/2,r*0.4,pw/2,r*0.4);
      pgrd.addColorStop(0,'#484848'); pgrd.addColorStop(0.45,'#888'); pgrd.addColorStop(1,'#383838');
      ctx.fillStyle=pgrd; ctx.fillRect(-pw/2,r*0.4,pw,ph);
      ctx.strokeStyle=NOIR.BLACK; ctx.lineWidth=1.5; ctx.strokeRect(-pw/2,r*0.4,pw,ph);
      // Moulding bands
      ctx.fillStyle='#999'; ctx.fillRect(-pw/2-4,r*0.36,pw+8,r*0.07);
      ctx.fillStyle='#777'; ctx.fillRect(-pw/2-2,r*0.74,pw+4,r*0.055);
      ctx.fillStyle='#666'; ctx.fillRect(-pw/2,r*0.84,pw,r*0.04);
      // Inscription
      ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillRect(-pw/2+5,r*0.44,pw-10,r*0.28);
      ctx.fillStyle='#888'; ctx.font=`${Math.round(r*0.11)}px monospace`; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('I · II · AD',0,r*0.58);
      // Marble bust — shoulders
      const mbl=ctx.createLinearGradient(-r*0.62,0,r*0.45,r*0.4);
      mbl.addColorStop(0,'#D8D8D5'); mbl.addColorStop(0.5,'#C0C0BC'); mbl.addColorStop(1,'#909090');
      ctx.fillStyle=mbl; ctx.beginPath();
      ctx.moveTo(-r*0.58,r*0.42); ctx.quadraticCurveTo(-r*0.65,r*0.05,-r*0.45,-r*0.1);
      ctx.lineTo(-r*0.45,-r*0.22); ctx.quadraticCurveTo(-r*0.38,-r*0.44,0,-r*0.46);
      ctx.quadraticCurveTo(r*0.38,-r*0.44,r*0.45,-r*0.22); ctx.lineTo(r*0.45,-r*0.1);
      ctx.quadraticCurveTo(r*0.65,r*0.05,r*0.58,r*0.42); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='#666'; ctx.lineWidth=2; ctx.stroke();
      // Toga fold lines
      ctx.strokeStyle='rgba(100,100,95,0.38)'; ctx.lineWidth=1;
      [-0.08,0.16,0.34].forEach(dx=>{ctx.beginPath();ctx.moveTo(dx*r,-r*0.18);ctx.quadraticCurveTo((dx+0.05)*r,r*0.1,(dx+0.02)*r,r*0.42);ctx.stroke();});
      // Head
      ctx.fillStyle=mbl; ctx.beginPath(); ctx.ellipse(r*0.04,-r*0.68,r*0.33,r*0.43,0.05,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#666'; ctx.lineWidth=2; ctx.stroke();
      // Roman nose
      ctx.fillStyle='#BEBEBB'; ctx.beginPath(); ctx.moveTo(r*0.28,-r*0.68); ctx.lineTo(r*0.38,-r*0.56); ctx.lineTo(r*0.24,-r*0.52); ctx.closePath(); ctx.fill();
      // Eye socket
      ctx.fillStyle='rgba(70,70,65,0.45)'; ctx.beginPath(); ctx.ellipse(r*0.1,-r*0.76,r*0.08,r*0.05,0.25,0,Math.PI*2); ctx.fill();
      // Lips
      ctx.fillStyle='#AAAAA8'; ctx.beginPath(); ctx.moveTo(r*0.22,-r*0.48); ctx.quadraticCurveTo(r*0.3,-r*0.44,r*0.21,-r*0.4); ctx.closePath(); ctx.fill();
      // Marble veins
      ctx.strokeStyle='rgba(255,255,255,0.16)'; ctx.lineWidth=0.9;
      ctx.beginPath(); ctx.moveTo(-r*0.3,-r*0.5); ctx.quadraticCurveTo(-r*0.08,-r*0.3,r*0.18,-r*0.1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r*0.2,-r*0.55); ctx.quadraticCurveTo(r*0.35,-r*0.38,r*0.4,-r*0.18); ctx.stroke();
      // Laurel wreath
      ctx.fillStyle='rgba(60,100,20,0.7)'; ctx.strokeStyle='rgba(80,130,25,0.5)'; ctx.lineWidth=0.7;
      for(let li=-5;li<=5;li++){const lx=li*r*0.062,ly=-r*1.08+Math.abs(li)*r*0.012; ctx.beginPath(); ctx.ellipse(lx,ly,r*0.06,r*0.03,li*0.15,0,Math.PI*2); ctx.fill(); ctx.stroke();}
      ctx.strokeStyle='rgba(200,160,40,0.55)'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(-r*0.35,-r*1.04); ctx.lineTo(r*0.35,-r*1.04); ctx.stroke();

    // ── EVRAK ÇANTASI — deri + kombinasyon kilitler ────────────
    } else if (def.shape === 'briefcase') {
      const bw=r*1.72, bh=r*1.18, bw2=bw/2, bh2=bh/2;
      // Drop shadow
      ctx.fillStyle='rgba(0,0,0,0.52)'; ctx.beginPath(); ctx.roundRect(-bw2+4,-bh2+4,bw,bh,6); ctx.fill();
      // Main body
      const bcg=ctx.createLinearGradient(-bw2,-bh2,bw2,bh2);
      bcg.addColorStop(0,'#2E1E0E'); bcg.addColorStop(0.5,'#1A0E04'); bcg.addColorStop(1,'#0E0704');
      ctx.fillStyle=bcg; ctx.beginPath(); ctx.roundRect(-bw2,-bh2,bw,bh,6); ctx.fill();
      ctx.strokeStyle=NOIR.BLACK; ctx.lineWidth=3; ctx.stroke();
      // Leather grain (diagonal)
      ctx.strokeStyle='rgba(80,50,20,0.28)'; ctx.lineWidth=0.8;
      for(let di=-6;di<=6;di++){const dx=di*r*0.26; ctx.beginPath(); ctx.moveTo(dx-bh,-bh2); ctx.lineTo(dx+bh,bh2); ctx.stroke();}
      // Edge piping
      ctx.strokeStyle='rgba(100,65,28,0.5)'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.roundRect(-bw2+4,-bh2+4,bw-8,bh-8,4); ctx.stroke();
      // Handle
      ctx.strokeStyle='#9B7038'; ctx.lineWidth=4.5; ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(0,-bh2,r*0.3,Math.PI,0); ctx.stroke();
      ctx.strokeStyle=NOIR.BLACK; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(0,-bh2,r*0.3,Math.PI,0); ctx.stroke();
      // Center seam
      ctx.strokeStyle='rgba(80,50,20,0.45)'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(-bw2+6,0); ctx.lineTo(bw2-6,0); ctx.stroke();
      // Combination lock dials (3)
      [-r*0.26,0,r*0.26].forEach(dx=>{
        ctx.fillStyle='#C8A020'; ctx.strokeStyle='#806000'; ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.roundRect(dx-r*0.12,-r*0.2,r*0.24,r*0.36,r*0.04); ctx.fill(); ctx.stroke();
        ctx.fillStyle=NOIR.BLACK; ctx.font=`bold ${Math.round(r*0.2)}px monospace`; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.fillText('?',dx,-r*0.02);
      });
      // TOP SECRET stamp
      ctx.save(); ctx.rotate(-0.12);
      ctx.strokeStyle='rgba(180,0,0,0.38)'; ctx.lineWidth=1.5;
      ctx.font=`bold ${Math.round(r*0.18)}px monospace`; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.strokeText('TOP SECRET',r*0.18,bh2*0.55); ctx.restore();

    // ── KAÇAK FARE — çizgi karakteri ───────────────────────────
    } else if (def.shape === 'rat') {
      ctx.save();
      // Body
      const ratG=ctx.createRadialGradient(-r*0.1,-r*0.1,0,0,0,r*0.7);
      ratG.addColorStop(0,'#C8C2B0'); ratG.addColorStop(1,'#948878');
      ctx.fillStyle=ratG; ctx.beginPath(); ctx.ellipse(0,r*0.05,r*0.68,r*0.48,0,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#746858'; ctx.lineWidth=1.5; ctx.stroke();
      // Body highlight
      ctx.fillStyle='rgba(255,248,235,0.28)'; ctx.beginPath(); ctx.ellipse(-r*0.15,-r*0.12,r*0.28,r*0.16,-0.3,0,Math.PI*2); ctx.fill();
      // Head
      const hG=ctx.createRadialGradient(r*0.35,-r*0.2,0,r*0.55,-r*0.1,r*0.38);
      hG.addColorStop(0,'#D0CAB8'); hG.addColorStop(1,'#988A78');
      ctx.fillStyle=hG; ctx.beginPath(); ctx.ellipse(r*0.55,-r*0.12,r*0.36,r*0.3,0.25,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#746858'; ctx.lineWidth=1.5; ctx.stroke();
      // Snout
      ctx.fillStyle='#C8A0A0'; ctx.beginPath(); ctx.ellipse(r*0.86,-r*0.08,r*0.18,r*0.14,0.15,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#A07878'; ctx.lineWidth=1; ctx.stroke();
      // Nose
      ctx.fillStyle='#FF8090'; ctx.beginPath(); ctx.arc(r*0.99,-r*0.1,r*0.065,0,Math.PI*2); ctx.fill();
      // Whiskers
      ctx.strokeStyle='rgba(200,195,175,0.7)'; ctx.lineWidth=0.8;
      [[r*0.94,-r*0.06,r*1.45,-r*0.15],[r*0.94,-r*0.1,r*1.45,-r*0.1],[r*0.94,-r*0.14,r*1.45,-r*0.02]].forEach(([x1,y1,x2,y2])=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();});
      // Ear
      ctx.fillStyle='#E8A8A5'; ctx.beginPath(); ctx.ellipse(r*0.38,-r*0.4,r*0.2,r*0.15,-0.4,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#C08880'; ctx.lineWidth=1; ctx.stroke();
      ctx.fillStyle='#F8C8C0'; ctx.beginPath(); ctx.ellipse(r*0.38,-r*0.4,r*0.12,r*0.09,-0.4,0,Math.PI*2); ctx.fill();
      // Eye
      ctx.fillStyle='#14141E'; ctx.beginPath(); ctx.arc(r*0.68,-r*0.26,r*0.1,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(r*0.72,-r*0.29,r*0.038,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(r*0.64,-r*0.24,r*0.022,0,Math.PI*2); ctx.fill();
      // Tiny legs
      ctx.strokeStyle='#988878'; ctx.lineWidth=3; ctx.lineCap='round';
      [[r*0.22,r*0.42,r*0.3,r*0.65],[r*0.42,r*0.38,r*0.5,r*0.6],[-r*0.22,r*0.42,-r*0.3,r*0.65],[-r*0.42,r*0.36,-r*0.5,r*0.56]].forEach(([x1,y1,x2,y2])=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();});
      // Paws
      ctx.fillStyle='#C8B0A0'; ctx.strokeStyle='#988878'; ctx.lineWidth=1;
      [[r*0.3,r*0.66],[r*0.5,r*0.62],[-r*0.3,r*0.66],[-r*0.5,r*0.58]].forEach(([px,py])=>{ctx.beginPath();ctx.ellipse(px,py,r*0.1,r*0.06,0,0,Math.PI*2);ctx.fill();ctx.stroke();});
      // Tail
      ctx.strokeStyle='#B0A090'; ctx.lineWidth=2.2; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(-r*0.62,r*0.2); ctx.bezierCurveTo(-r*1.1,r*0.45,-r*1.15,-r*0.05,-r*1.35,r*0.25); ctx.stroke();
      ctx.restore();

    // ── DUMAN EL BOMBASI — askeri tip ──────────────────────────
    } else if (def.shape === 'smoke') {
      // Body
      ctx.fillStyle='#28382A'; ctx.beginPath(); ctx.roundRect(-r*0.65,-r,r*1.3,r*2,6); ctx.fill();
      ctx.strokeStyle='#162018'; ctx.lineWidth=2; ctx.stroke();
      // Hazard stripes (clipped)
      ctx.save(); ctx.beginPath(); ctx.roundRect(-r*0.65,-r,r*1.3,r*2,6); ctx.clip();
      for(let si=0;si<5;si++){const sy=-r+si*r*0.5+r*0.15; ctx.fillStyle=si%2===0?'rgba(255,210,0,0.28)':'rgba(0,0,0,0.22)'; ctx.fillRect(-r*0.65,sy,r*1.3,r*0.5);}
      ctx.restore();
      // Top cap
      ctx.fillStyle='#162018'; ctx.fillRect(-r*0.62,-r,r*1.24,r*0.32);
      // Safety band
      ctx.fillStyle='#C8A010'; ctx.fillRect(-r*0.65,-r*0.7,r*1.3,r*0.1);
      // Safety lever
      ctx.strokeStyle='#888'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(r*0.55,-r*0.62); ctx.lineTo(r*0.55,-r*0.22); ctx.stroke();
      ctx.beginPath(); ctx.arc(r*0.55,-r*0.22,r*0.12,0,Math.PI); ctx.stroke();
      // Pull ring
      ctx.fillStyle='#CC2200'; ctx.beginPath(); ctx.arc(r*0.42,-r*0.6,r*0.1,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#CC2200'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(r*0.42,-r*0.6,r*0.16,0,Math.PI*2); ctx.stroke();
      // Smoke vent
      ctx.fillStyle='#101810'; ctx.beginPath(); ctx.arc(0,-r*0.88,r*0.1,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='#282A20'; ctx.lineWidth=1; ctx.stroke();
      // Warning triangle
      ctx.strokeStyle='rgba(255,210,0,0.55)'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(0,r*0.05); ctx.lineTo(-r*0.2,r*0.4); ctx.lineTo(r*0.2,r*0.4); ctx.closePath(); ctx.stroke();
      ctx.fillStyle='rgba(255,210,0,0.5)'; ctx.font=`bold ${Math.round(r*0.2)}px monospace`; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('!',0,r*0.23);

    } else {
      ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2);
      ctx.fillStyle='#2A2A2A'; ctx.fill(); ctx.strokeStyle=NOIR.BLACK; ctx.lineWidth=3; ctx.stroke();
    }

    ctx.restore();
  }
}

// ============================================================
// PARTICLES
// ============================================================
class TextParticle {
  constructor(x, y, text, color) {
    this.x = x; this.y = y;
    this.text  = text;
    this.color = color;
    this.vy    = -55;
    this.life  = 1.6;
    this.max   = 1.6;
  }
  update(dt) { this.y += this.vy * dt; this.vy *= 0.96; this.life -= dt; }
  get alive() { return this.life > 0; }
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha  = Math.max(0, this.life / this.max);
    ctx.fillStyle    = this.color;
    ctx.font         = 'bold 20px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

class Spark {
  constructor(x, y) {
    const a = Math.random() * Math.PI * 2;
    const spd = rand(70, 220);
    this.x  = x; this.y = y;
    this.vx = Math.cos(a) * spd;
    this.vy = Math.sin(a) * spd;
    this.life = rand(0.25, 0.7);
    this.max  = this.life;
    this.r    = rand(2, 7);
    this.hue  = randI(10, 50);
  }
  update(dt) { this.x += this.vx * dt; this.y += this.vy * dt; this.vy += 180 * dt; this.life -= dt; }
  get alive() { return this.life > 0; }
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.max);
    ctx.fillStyle   = `hsl(${this.hue},100%,60%)`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ============================================================
// GRAB RING  — expanding ring flash on item catch
// ============================================================
class GrabRing {
  constructor(x, y, r) {
    this.x = x; this.y = y;
    this.r0 = r;       // outer ring radius (starts at item radius)
    this.r1 = r * 0.5; // inner ring (starts smaller)
    this.r2 = r * 0.2; // core flash
    this.life = 0.50; this.max = 0.50;
  }
  update(dt) {
    this.r0 += 75 * dt;
    this.r1 += 45 * dt;
    this.r2 += 20 * dt;
    this.life -= dt;
  }
  get alive() { return this.life > 0; }
  draw(ctx) {
    const a = Math.max(0, this.life / this.max);
    ctx.save();
    // Outer ring — gold
    ctx.globalAlpha  = a * 0.75;
    ctx.strokeStyle  = '#FFD700';
    ctx.lineWidth    = 2.5;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r0, 0, Math.PI * 2); ctx.stroke();
    // White glow behind outer ring
    ctx.globalAlpha  = a * 0.22;
    ctx.strokeStyle  = '#FFFFFF';
    ctx.lineWidth    = 8;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r0, 0, Math.PI * 2); ctx.stroke();
    // Mid ring — amber
    ctx.globalAlpha  = a * 0.6;
    ctx.strokeStyle  = '#FF8C00';
    ctx.lineWidth    = 2;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r1, 0, Math.PI * 2); ctx.stroke();
    // Core flash — white fill shrinks quickly
    ctx.globalAlpha  = a * a * 0.45;
    ctx.fillStyle    = '#FFFFFF';
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ============================================================
// SCENE CONSTANTS
// ============================================================
const SCENE = {
  MENU:     'MENU',
  PLAYING:  'PLAYING',
  SHOP:     'SHOP',
  LEVEL_WIN:'LEVEL_WIN',
  GAME_OVER:'GAME_OVER',
  VICTORY:  'VICTORY',
};

// ============================================================
// GAME
// ============================================================
class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx    = this.canvas.getContext('2d');

    // ── Retina / iOS HiDPI setup ─────────────────────────────
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.dpr = dpr;
    this.canvas.width  = CONFIG.CANVAS.W * dpr;
    this.canvas.height = CONFIG.CANVAS.H * dpr;
    this.ctx.scale(dpr, dpr);

    // ── Pause when app goes to background (iOS) ──────────────
    this._paused = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._paused = true;
    });

    this.input = new InputManager(this.canvas);
    this.sound = new SoundManager();
    this.scene = SCENE.MENU;

    // Persistent across shop
    this.totalMoney = 0;

    // Per-level
    this.level       = 0;
    this.score       = 0;
    this.timeLeft    = 60;
    this.goal        = 0;
    this.retractionMult = 1;
    this.bagMult        = 1;
    this.inv            = { tnt: 0, timeBonus: 0, laserShield: false };

    // New mechanics state
    this.alarmLevel      = 0;      // 0–1, cameras fill it
    this.combo           = 0;      // consecutive good grabs
    this.comboMult       = 1;      // score multiplier
    this.guard           = null;   // patrol guard object
    this.lasers          = [];     // horizontal laser beams
    this._gameOverReason = 'time'; // 'time' | 'alarm'

    this.hook      = null;
    this.items     = [];
    this.particles = [];
    this.dust      = [];

    // Shop state
    this._shopBtns = [];
    this._shopNotes = [];

    // Decorative starfield (kept for menu reuse)
    this.stars = Array.from({ length: 28 }, () => ({
      x: rand(0, CONFIG.CANVAS.W),
      y: rand(0, CONFIG.GAME.AREA_TOP * 0.85),
      r: rand(0.8, 2.5),
      a: rand(0.3, 1),
    }));

    // Film grain canvas (pre-baked, refreshed every 4 frames)
    this._grainCanvas = document.createElement('canvas');
    this._grainCanvas.width  = CONFIG.CANVAS.W;
    this._grainCanvas.height = CONFIG.CANVAS.H;
    this._grainFrame = 0;
    this._rebakeGrain();

    this._lastTs = 0;
    requestAnimationFrame(this._loop.bind(this));
  }

  // ── LOOP ──────────────────────────────────────────────────

  _loop(ts) {
    // Resume after background pause — skip the frozen dt
    if (this._paused) {
      if (!document.hidden) this._paused = false;
      this._lastTs = ts;
      requestAnimationFrame(this._loop.bind(this));
      return;
    }
    const dt = Math.min((ts - (this._lastTs || ts)) / 1000, 0.05);
    this._lastTs = ts;
    this.input.update();
    this._update(dt);
    this._render();
    // Refresh film grain every 4 frames
    if (++this._grainFrame % 4 === 0) this._rebakeGrain();
    requestAnimationFrame(this._loop.bind(this));
  }

  // ── LEVEL SETUP ───────────────────────────────────────────

  _startLevel(idx) {
    this.level          = idx;
    const lvl           = LEVELS[idx];
    this.goal           = lvl.goal;
    this.timeLeft       = lvl.timeLimit;
    this.score          = 0;
    this.retractionMult = 1;
    this.bagMult        = 1;
    this.inv            = { tnt: 0, timeBonus: 0, laserShield: false };

    // Alarm + combo reset
    this.alarmLevel      = 0;
    this.combo           = 0;
    this.comboMult       = 1;
    this._gameOverReason = 'time';

    // Patrol guard — spawns from level 2 (idx 1)
    if (idx >= 1) {
      const speed = 50 + idx * 14;
      const startLeft = idx % 2 === 0;
      this.guard = {
        x:          startLeft ? -30 : CONFIG.CANVAS.W + 30,
        y:          CONFIG.CANVAS.H - 38,
        dir:        startLeft ? 1 : -1,
        speed,
        alerted:    false,
        alertTimer: 0,
      };
    } else {
      this.guard = null;
    }

    // Laser beams — appear from level 3 (idx 2)
    this.lasers = [];
    if (idx >= 2) {
      const count   = Math.min(idx - 1, 3);
      const span    = CONFIG.GAME.AREA_BOTTOM - CONFIG.GAME.AREA_TOP;
      const spacing = span / (count + 1);
      for (let i = 0; i < count; i++) {
        this.lasers.push({
          y:        CONFIG.GAME.AREA_TOP + spacing * (i + 1),
          active:   true,
          offTimer: 0,
        });
      }
    }

    this.hook   = new Hook(CONFIG.MINER.HOOK_ORIGIN_X, CONFIG.MINER.HOOK_ORIGIN_Y);
    this.items  = this._spawnItems(lvl.items);
    this.particles = [];
    this.dust   = Array.from({ length: 40 }, () => this._newDust());
    this.scene  = SCENE.PLAYING;
  }

  _newDust() {
    const spots = [100, 290, 490, 690];
    const sx = spots[randI(0, spots.length - 1)];
    return {
      x:       sx + rand(-55, 55),
      y:       rand(CONFIG.GAME.AREA_TOP, CONFIG.CANVAS.H - 50),
      vx:      rand(-5, 5),
      vy:      rand(-20, -7),
      r:       rand(1, 2.6),
      baseA:   rand(0.08, 0.38),
      life:    rand(0, 1),
      maxLife: rand(2.8, 6),
    };
  }

  _rebakeGrain() {
    const gc  = this._grainCanvas.getContext('2d');
    gc.clearRect(0, 0, CONFIG.CANVAS.W, CONFIG.CANVAS.H);
    gc.fillStyle = 'rgba(255,255,255,0.022)';
    for (let i = 0; i < 420; i++) {
      gc.fillRect(Math.random() * CONFIG.CANVAS.W | 0, Math.random() * CONFIG.CANVAS.H | 0, 1, 1);
    }
    gc.fillStyle = 'rgba(0,0,0,0.018)';
    for (let i = 0; i < 280; i++) {
      gc.fillRect(Math.random() * CONFIG.CANVAS.W | 0, Math.random() * CONFIG.CANVAS.H | 0, 1, 1);
    }
  }

  _spawnItems(cfgs) {
    const out    = [];
    const placed = [];

    for (const { type, count } of cfgs) {
      const def = ITEMS[type];
      for (let n = 0; n < count; n++) {
        let x, y, tries = 0;
        do {
          x = rand(CONFIG.GAME.AREA_LEFT  + def.radius + 8, CONFIG.GAME.AREA_RIGHT  - def.radius - 8);
          y = rand(CONFIG.GAME.AREA_TOP   + def.radius + 8, CONFIG.GAME.AREA_BOTTOM - def.radius - 8);
          tries++;
        } while (tries < 40 &&
          placed.some(p => dist(p.x, p.y, x, y) < p.r + def.radius + 10));

        out.push(new Item(type, x, y));
        placed.push({ x, y, r: def.radius });
      }
    }
    return out;
  }

  // ── UPDATE ────────────────────────────────────────────────

  _update(dt) {
    switch (this.scene) {
      case SCENE.MENU:      this._updateMenu();        break;
      case SCENE.PLAYING:   this._updatePlaying(dt);   break;
      case SCENE.SHOP:      this._updateShop();        break;
      case SCENE.LEVEL_WIN: this._updateLevelWin();    break;
      case SCENE.GAME_OVER: this._updateGameOver();    break;
      case SCENE.VICTORY:   this._updateVictory();     break;
    }
  }

  _updateMenu() {
    if (this.input.justPressed) {
      this.totalMoney = 0;
      this._startLevel(0);
    }
  }

  _updatePlaying(dt) {
    this.timeLeft -= dt;

    // Hook action
    if (this.input.justPressed) {
      if (this.hook.state === HS.SWINGING) {
        this.hook.shoot();
        this.sound.playLaunch();
      }
    }

    // Hook update — pass held keys for manual steering
    this.hook.update(dt, item => this._deliver(item), this.input.held);

    // TNT fuse detonation
    if (this.hook.tntFuse > 0 && this.hook.tntFuse - dt <= 0) {
      this._explodeTNT();
    }

    // ── Lazer kalkanı sayacı ──────────────────────────────────
    for (const lz of this.lasers) {
      if (!lz.active) {
        lz.offTimer -= dt;
        if (lz.offTimer <= 0) { lz.active = true; lz.offTimer = 0; }
      }
    }

    // ── Lazer çarpışması (kanca uzarken) ─────────────────────
    if (this.hook.state === HS.EXTENDING) {
      for (const lz of this.lasers) {
        if (!lz.active) continue;
        if (this.hook.tipY >= lz.y - 5 && this.hook.tipY <= lz.y + 5) {
          // Kancayı anında geri çek
          this.hook.state    = HS.RETRACTING;
          this.hook.retSpeed = CONFIG.HOOK.RETRACT_BASE_SPEED * 3.5;
          this.particles.push(new TextParticle(this.hook.tipX, lz.y - 22, '⚡ LAZER!', '#FF4400'));
          for (let i = 0; i < 8; i++) this.particles.push(new Spark(this.hook.tipX, lz.y));
          this.sound.playGrab();
          break;
        }
      }
    }

    // ── Eşya çarpışması (kanca uzarken) ──────────────────────
    if (this.hook.state === HS.EXTENDING) {
      for (const it of this.items) {
        if (it.hits(this.hook.tipX, this.hook.tipY)) {
          this.hook.grab(it, this.retractionMult);
          it.triggerJolt();
          this.particles.push(new GrabRing(it.x, it.y, it.def.radius));
          this.sound.playGrab();
          this.sound.playRetract();
          break;
        }
      }
    }

    // ── Devriye görevlisi ─────────────────────────────────────
    if (this.guard) {
      const g = this.guard;
      g.x += g.dir * g.speed * dt;
      if (g.x < -40)                    { g.dir =  1; g.x = -40; }
      if (g.x > CONFIG.CANVAS.W + 40)   { g.dir = -1; g.x = CONFIG.CANVAS.W + 40; }
      if (g.alertTimer > 0) {
        g.alertTimer -= dt;
        if (g.alertTimer <= 0) g.alerted = false;
      }
      // Kanca görevliye çarparsa alarm!
      if (this.hook.state !== HS.SWINGING && !g.alerted) {
        const tx = this.hook.tipX, ty = this.hook.tipY;
        if (Math.abs(tx - g.x) < 28 && Math.abs(ty - g.y) < 32) {
          g.alerted    = true;
          g.alertTimer = 2.5;
          this.timeLeft     = Math.max(0, this.timeLeft - 6);
          this.alarmLevel   = Math.min(1, this.alarmLevel + 0.22);
          this.particles.push(new TextParticle(tx, ty - 28, '⚠ GÖRÜLDÜ! -6s', '#FF3300'));
          this.sound.playGrab();
        }
      }
    }

    for (const it of this.items)    it.update(dt);
    for (const p  of this.particles) p.update(dt);
    this.particles = this.particles.filter(p => p.alive);

    // Dust
    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life += dt / d.maxLife;
      if (d.life >= 1) Object.assign(d, this._newDust(), { life: 0 });
    }

    // ── Alarm dolu = oyun bitti ───────────────────────────────
    if (this.alarmLevel >= 1) {
      this._gameOverReason = 'alarm';
      this.scene = SCENE.GAME_OVER;
      return;
    }

    // ── Seviye bitiş kontrolleri ─────────────────────────────
    const allGone = this.items.every(i => i.grabbed || i.gone);
    if (this.timeLeft <= 0 || (allGone && this.hook.state === HS.SWINGING)) {
      this._gameOverReason = 'time';
      this.timeLeft = Math.max(0, this.timeLeft);
      this.score >= this.goal ? this._winLevel() : (this.scene = SCENE.GAME_OVER);
    }
  }

  _deliver(item) {
    if (!item) return;

    let earned = 0;
    let label  = '';
    let color  = '#FFD700';

    if (item.type === 'TNT') {
      // TNT is detonated mid-retraction, delivery means it didn't explode — just dispose
      item.gone = true;
      this._removeItem(item);
      return;
    }

    // ── Kazanç hesabı ─────────────────────────────────────────
    const isGood = !['ROCK_SMALL','ROCK_LARGE'].includes(item.type);

    if (item.type === 'MYSTERY_BAG') {
      earned = Math.floor(item.value * this.bagMult);
      label  = `+$${earned} 🎲`;
      color  = this.bagMult > 1 ? '#32FF88' : NOIR.GOLD_LT;
    } else if (item.type === 'ROCK_SMALL') {
      earned = item.value;
      label  = '🎥 Kamera!';
      color  = '#888888';
      // Kamera alarmı artırır
      this.alarmLevel = Math.min(1, this.alarmLevel + 0.26);
    } else if (item.type === 'ROCK_LARGE') {
      earned = item.value;
      label  = '🗿 Ağır Büst!';
      color  = '#888888';
    } else {
      earned = item.value;
      label  = `+$${earned}`;
      color  = item.type === 'DIAMOND' ? '#FF8080' : NOIR.GOLD_LT;
    }

    // ── Kombo çarpanı ─────────────────────────────────────────
    if (isGood) {
      this.combo++;
      const prevMult = this.comboMult;
      this.comboMult = this.combo >= 9 ? 2.5
                     : this.combo >= 6 ? 2.0
                     : this.combo >= 3 ? 1.5 : 1.0;
      // Milestone animasyonu
      if (this.comboMult > prevMult) {
        this.particles.push(new TextParticle(
          CONFIG.CANVAS.W / 2, CONFIG.GAME.AREA_TOP + 40,
          `KOMBO ×${this.comboMult}!`, '#FFD700'
        ));
      }
      // Çarpanı uygula
      if (this.comboMult > 1) {
        const bonus = Math.floor(earned * (this.comboMult - 1));
        earned += bonus;
        if (this.comboMult > 1) label = `${label} ×${this.comboMult}`;
      }
    } else {
      if (this.combo >= 3) {
        this.particles.push(new TextParticle(
          CONFIG.CANVAS.W / 2, CONFIG.GAME.AREA_TOP + 40,
          'KOMBO KIRILDI!', '#886644'
        ));
      }
      this.combo     = 0;
      this.comboMult = 1;
    }

    this.score      += earned;
    this.totalMoney += earned;
    this.sound.playDeliver();
    this.particles.push(new TextParticle(CONFIG.MINER.X, CONFIG.MINER.Y + 40, label, color));
    this._removeItem(item);
  }

  _removeItem(item) {
    item.gone = true;
  }

  _explodeTNT() {
    const ex = this.hook.tipX;
    const ey = this.hook.tipY;
    const tntItem = this.hook.detachItem();
    if (tntItem) this._removeItem(tntItem);

    let bonus = 0;
    const R   = CONFIG.TNT.EXPLOSION_RADIUS;

    for (const it of this.items) {
      if (!it.gone && !it.grabbed && dist(it.x, it.y, ex, ey) <= R) {
        bonus += Math.floor(it.value * 0.5);
        it.gone = true;
        for (let i = 0; i < 10; i++) this.particles.push(new Spark(it.x, it.y));
      }
    }
    this.items = this.items.filter(i => !i.gone);

    for (let i = 0; i < 28; i++) this.particles.push(new Spark(ex, ey));

    if (bonus > 0) {
      this.score      += bonus;
      this.totalMoney += bonus;
      this.particles.push(new TextParticle(ex, ey - 30, `+$${bonus} 💨`, '#88CC44'));
    }
  }

  _winLevel() {
    const tb = Math.floor(this.timeLeft) * 10;
    if (tb > 0) {
      this.score      += tb;
      this.totalMoney += tb;
    }
    this.scene = SCENE.LEVEL_WIN;
  }

  _updateLevelWin() {
    if (!this.input.justPressed) return;
    if (this.level + 1 >= LEVELS.length) {
      this.scene = SCENE.VICTORY;
    } else {
      this._openShop();
    }
  }

  _updateGameOver() {
    if (this.input.justPressed) this.scene = SCENE.MENU;
  }

  _updateVictory() {
    if (this.input.justPressed) this.scene = SCENE.MENU;
  }

  // ── SHOP ─────────────────────────────────────────────────

  _openShop() {
    this._shopNotes  = [];
    this._shopBought = {};
    this._shopSel    = 0;   // 0-4 items, 5 = Continue
    this._vendorMood = 'neutral';
    this.scene       = SCENE.SHOP;
  }

  // Returns {bx,by,bw,bh} — 2×2 grid + 5th item centred + continue
  _shopBtnRect(i) {
    if (i === 5) return { bx: 300, by: 530, bw: 200, bh: 48 }; // continue
    if (i === 4) return { bx: 215, by: 376, bw: 255, bh: 102 };// 5th item centred
    return {
      bx: 110 + (i % 2) * 290,
      by: 175 + Math.floor(i / 2) * 138,
      bw: 255,
      bh: 108,
    };
  }

  _updateShop() {
    const N = SHOP_ITEMS.length + 1; // 5 items + continue = 6 slots

    const kd = this.input.keyDown.bind(this.input);

    if (kd('ArrowRight')) this._shopSel = (this._shopSel + 1) % N;
    if (kd('ArrowLeft'))  this._shopSel = (this._shopSel - 1 + N) % N;
    if (kd('ArrowDown')) {
      if (this._shopSel <= 1)       this._shopSel += 2;  // row 0 → row 1
      else if (this._shopSel <= 3)  this._shopSel = 4;   // row 1 → 5th item
      else if (this._shopSel === 4) this._shopSel = 5;   // 5th → continue
      else                          this._shopSel = 0;   // continue → row 0
    }
    if (kd('ArrowUp')) {
      if (this._shopSel === 5)      this._shopSel = 4;
      else if (this._shopSel === 4) this._shopSel = 2;
      else if (this._shopSel >= 2)  this._shopSel -= 2;
      else                          this._shopSel = 5;
    }

    if (kd('Enter') || kd('Space')) { this._shopConfirm(this._shopSel); return; }

    if (!this.input.justPressed) return;
    const mx = this.input.clickX, my = this.input.clickY;
    for (let i = 0; i < N; i++) {
      const { bx, by, bw, bh } = this._shopBtnRect(i);
      if (mx >= bx && mx <= bx + bw && my >= by && my <= by + bh) {
        this._shopSel = i; this._shopConfirm(i); return;
      }
    }
  }

  _shopConfirm(idx) {
    if (idx === 5) {
      // ── DEVAM: shop bonuslarını startLevel'dan SONRA uygula ──
      const pb = {
        retractionMult: this.retractionMult,
        bagMult:        this.bagMult,
        tnt:            this.inv.tnt,
        timeBonus:      this.inv.timeBonus || 0,
        laserShield:    this.inv.laserShield || false,
      };
      this._shopNotes = [];
      this.particles  = [];
      this._startLevel(this.level + 1);
      // Re-apply bonuses after reset
      this.retractionMult = pb.retractionMult;
      this.bagMult        = pb.bagMult;
      this.inv.tnt        = pb.tnt;
      this.timeLeft      += pb.timeBonus;
      if (pb.laserShield) {
        this.lasers.forEach(lz => { lz.active = false; lz.offTimer = 8; });
      }
      return;
    }
    const si = SHOP_ITEMS[idx];
    const { bx, by, bw } = this._shopBtnRect(idx);
    if (this.totalMoney >= si.price) {
      this.totalMoney -= si.price;
      si.effect(this);
      this._vendorMood = 'happy';
      this._shopNotes.push(new TextParticle(bx + bw / 2, by + 12, `✓ Alındı!`, '#32FF88'));
    } else {
      this._vendorMood = 'angry';
      this._shopNotes.push(new TextParticle(bx + bw / 2, by + 12, `Yetersiz $`, '#FF4444'));
    }
  }

  // ── RENDER ────────────────────────────────────────────────

  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CONFIG.CANVAS.W, CONFIG.CANVAS.H);

    switch (this.scene) {
      case SCENE.MENU:      this._renderMenu(ctx);     break;
      case SCENE.PLAYING:   this._renderPlaying(ctx);  break;
      case SCENE.SHOP:      this._renderShop(ctx);     break;
      case SCENE.LEVEL_WIN: this._renderLevelWin(ctx); break;
      case SCENE.GAME_OVER: this._renderGameOver(ctx); break;
      case SCENE.VICTORY:   this._renderVictory(ctx);  break;
    }
  }

  // ── BG + MINER ───────────────────────────────────────────

  _drawBg(ctx) {
    // ── TAVAN (hırsız buraya tutunuyor) ──────────────────────
    const W = CONFIG.CANVAS.W, H = CONFIG.CANVAS.H;
    const AT = CONFIG.GAME.AREA_TOP;

    ctx.fillStyle = '#060606';
    ctx.fillRect(0, 0, W, AT);

    // Tavan kirişleri
    [130, 310, 510, 690].forEach(bx => {
      ctx.fillStyle = '#101010';
      ctx.fillRect(bx - 18, 0, 36, AT);
      ctx.fillStyle = '#1A1A1A';
      ctx.fillRect(bx - 16, 0, 9, AT);
    });
    ctx.fillStyle = '#181818'; ctx.fillRect(0, 0, W, 14);

    // Halftone nokta dokusu
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let xi = 18; xi < W; xi += 22) {
      for (let yi = 8; yi < AT - 6; yi += 18) {
        ctx.beginPath(); ctx.arc(xi, yi, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Tavan/zemin sınırı
    ctx.strokeStyle = '#2A2A2A'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, AT); ctx.lineTo(W, AT); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,60,20,0.15)'; ctx.lineWidth = 8; ctx.stroke();

    // ── MÜZE İÇİ ────────────────────────────────────────────
    const wall = ctx.createLinearGradient(0, AT, 0, H);
    wall.addColorStop(0, '#0D0D0D');
    wall.addColorStop(0.5,'#090909');
    wall.addColorStop(1,  '#060606');
    ctx.fillStyle = wall;
    ctx.fillRect(0, AT, W, H - AT);

    // Duvar crosshatch dokusu
    ctx.strokeStyle = 'rgba(255,255,255,0.018)'; ctx.lineWidth = 1;
    for (let yi = AT + 35; yi < H - 30; yi += 42) {
      ctx.beginPath(); ctx.moveTo(0, yi); ctx.lineTo(W, yi); ctx.stroke();
    }
    for (let xi = 35; xi < W; xi += 42) {
      ctx.beginPath(); ctx.moveTo(xi, AT); ctx.lineTo(xi, H); ctx.stroke();
    }

    // Spot ışıkları — hacimsel ışık efekti (volumetric cones)
    [100, 290, 490, 690].forEach(sx => {
      const coneH = H - AT;
      const coneW = coneH * 0.44;

      // Outer soft glow (wide, very faint)
      const outerGrd = ctx.createRadialGradient(sx, AT, 0, sx, AT + coneH * 0.55, coneH * 0.75);
      outerGrd.addColorStop(0,   'rgba(255,195,70,0.09)');
      outerGrd.addColorStop(0.6, 'rgba(255,170,40,0.03)');
      outerGrd.addColorStop(1,   'rgba(0,0,0,0)');
      ctx.fillStyle = outerGrd;
      ctx.beginPath();
      ctx.moveTo(sx, AT);
      ctx.lineTo(sx - coneW * 1.25, H);
      ctx.lineTo(sx + coneW * 1.25, H);
      ctx.closePath(); ctx.fill();

      // Core cone (narrower, brighter)
      const coneGrd = ctx.createLinearGradient(sx, AT, sx, H);
      coneGrd.addColorStop(0,   'rgba(255,200,80,0.22)');
      coneGrd.addColorStop(0.4, 'rgba(255,180,50,0.10)');
      coneGrd.addColorStop(1,   'rgba(255,160,20,0.02)');
      ctx.fillStyle = coneGrd;
      ctx.beginPath();
      ctx.moveTo(sx, AT);
      ctx.lineTo(sx - coneW * 0.55, H);
      ctx.lineTo(sx + coneW * 0.55, H);
      ctx.closePath(); ctx.fill();

      // Bright beam center (very narrow strip)
      const beamGrd = ctx.createLinearGradient(sx - 8, 0, sx + 8, 0);
      beamGrd.addColorStop(0,   'rgba(255,220,120,0)');
      beamGrd.addColorStop(0.5, 'rgba(255,220,120,0.08)');
      beamGrd.addColorStop(1,   'rgba(255,220,120,0)');
      ctx.fillStyle = beamGrd;
      ctx.fillRect(sx - 8, AT, 16, coneH);

      // Spot lamp housing
      ctx.fillStyle = '#1E1E1E'; ctx.fillRect(sx - 11, AT - 9, 22, 13);
      ctx.fillStyle = '#2A2A2A'; ctx.fillRect(sx - 7, AT - 6, 14, 8);
      // Lamp bulb glow
      ctx.fillStyle = 'rgba(255,210,100,0.55)';
      ctx.beginPath(); ctx.arc(sx, AT - 2, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,180,0.3)';
      ctx.beginPath(); ctx.arc(sx, AT - 2, 9, 0, Math.PI * 2); ctx.fill();
    });

    // Vitrin camları (zemin düzeyinde)
    [70, 220, 400, 580, 720].forEach(cx => {
      const cw = 64, ch = 42, cy = H - ch - 6;
      ctx.strokeStyle = 'rgba(100,100,90,0.28)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - cw/2, cy, cw, ch);
      ctx.fillStyle = 'rgba(200,220,255,0.035)';
      ctx.fillRect(cx - cw/2 + 2, cy + 2, cw/3, ch - 4);
    });

    // Mermer zemin
    const floor = ctx.createLinearGradient(0, H - 32, 0, H);
    floor.addColorStop(0, '#131313'); floor.addColorStop(1, '#080808');
    ctx.fillStyle = floor;
    ctx.fillRect(0, H - 32, W, 32);
    ctx.strokeStyle = 'rgba(70,70,70,0.22)'; ctx.lineWidth = 1;
    for (let xi = 0; xi < W; xi += 80) {
      ctx.beginPath(); ctx.moveTo(xi, H-32); ctx.lineTo(xi, H); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, H-32); ctx.lineTo(W, H-32); ctx.stroke();

    // Zemin spot yansımaları
    [100, 290, 490, 690].forEach(sx => {
      const rg = ctx.createRadialGradient(sx, H - 16, 0, sx, H - 16, 55);
      rg.addColorStop(0, 'rgba(255,185,55,0.07)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(sx, H - 16, 55, 0, Math.PI * 2); ctx.fill();
    });

  }

  _drawLasers(ctx) {
    const W = CONFIG.CANVAS.W;
    const t = Date.now();
    for (const lz of this.lasers) {
      if (!lz.active) {
        // Deaktif lazer — soluk gri
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = '#556655';
        ctx.lineWidth   = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(0, lz.y); ctx.lineTo(W, lz.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        // Emitter (soluk)
        ctx.fillStyle = '#334433';
        ctx.fillRect(0, lz.y - 5, 10, 10);
        ctx.fillRect(W - 10, lz.y - 5, 10, 10);
        continue;
      }

      // Aktif lazer — kırmızı, titreşimli
      const pulse = 0.75 + 0.25 * Math.sin(t / 80);
      // Dış glow
      ctx.globalAlpha = 0.18 * pulse;
      ctx.strokeStyle = '#FF4400';
      ctx.lineWidth   = 14;
      ctx.beginPath(); ctx.moveTo(0, lz.y); ctx.lineTo(W, lz.y); ctx.stroke();
      // İç glow
      ctx.globalAlpha = 0.4 * pulse;
      ctx.strokeStyle = '#FF2200';
      ctx.lineWidth   = 5;
      ctx.beginPath(); ctx.moveTo(0, lz.y); ctx.lineTo(W, lz.y); ctx.stroke();
      // Ana çizgi
      ctx.globalAlpha = 0.92 * pulse;
      ctx.strokeStyle = '#FF6644';
      ctx.lineWidth   = 1.5;
      ctx.beginPath(); ctx.moveTo(0, lz.y); ctx.lineTo(W, lz.y); ctx.stroke();
      ctx.globalAlpha = 1;

      // Emitter kutuları (sol + sağ)
      [[0, -1], [W - 14, 1]].forEach(([ex, dir]) => {
        ctx.fillStyle = '#CC2200';
        ctx.fillRect(ex, lz.y - 6, 14, 12);
        ctx.fillStyle = '#FF6644';
        ctx.beginPath(); ctx.arc(ex + (dir < 0 ? 4 : 10), lz.y, 3, 0, Math.PI * 2); ctx.fill();
        // Lens shine
        ctx.fillStyle = 'rgba(255,200,200,0.5)';
        ctx.beginPath(); ctx.arc(ex + (dir < 0 ? 3 : 11), lz.y - 1, 1.5, 0, Math.PI * 2); ctx.fill();
      });
    }
  }

  _drawGuard(ctx) {
    const g = this.guard;
    if (!g || g.x < -50 || g.x > CONFIG.CANVAS.W + 50) return;
    const gx = g.x, gy = g.y;
    const flip = g.dir >= 0 ? 1 : -1;
    // Walk bob
    const bob = Math.sin(Date.now() / 160 * g.speed / 60) * 2;

    ctx.save();
    ctx.translate(gx, gy + bob);

    // ── Fener ışık demeti ──────────────────────────────────────
    const beamG = ctx.createLinearGradient(0, 0, flip * 140, 0);
    beamG.addColorStop(0,   'rgba(255,255,180,0.22)');
    beamG.addColorStop(0.6, 'rgba(255,255,140,0.07)');
    beamG.addColorStop(1,   'rgba(255,255,100,0)');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(flip * 14, -10);
    ctx.lineTo(flip * 150, -42);
    ctx.lineTo(flip * 150, 12);
    ctx.lineTo(flip * 14, 6);
    ctx.closePath(); ctx.fill();

    // ── Gövde silueti ─────────────────────────────────────────
    const bodyCol = g.alerted ? '#9B0000' : '#0E0E0E';
    // Bacaklar
    ctx.fillStyle = bodyCol;
    ctx.fillRect(-8, -28, 7, 26);
    ctx.fillRect(1,  -28, 7, 26);
    // Ayakkabılar
    ctx.fillStyle = '#1A1A1A';
    ctx.fillRect(-10, -4, 10, 5);
    ctx.fillRect(0,   -4, 10, 5);
    // Üst vücut / ceket
    const jacketG = ctx.createLinearGradient(-12, -30, 12, -30);
    jacketG.addColorStop(0, g.alerted ? '#7A0000' : '#1A1A1A');
    jacketG.addColorStop(1, g.alerted ? '#AA0000' : '#222');
    ctx.fillStyle = jacketG;
    ctx.fillRect(-12, -52, 24, 26);
    // Omuz rozeti
    ctx.fillStyle = g.alerted ? '#FF4400' : '#4A4A4A';
    ctx.fillRect(-12, -52, 7, 5);
    // Kemer
    ctx.fillStyle = '#333';
    ctx.fillRect(-12, -30, 24, 4);
    ctx.fillStyle = '#888';
    ctx.fillRect(-4, -30, 8, 4);

    // ── Kafa + şapka ──────────────────────────────────────────
    ctx.fillStyle = '#FDBCB4';
    ctx.beginPath(); ctx.arc(0, -60, 10, 0, Math.PI * 2); ctx.fill();
    // Gözler (flip'e bakan taraf)
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.arc(flip * 4, -61, 2, 0, Math.PI * 2); ctx.fill();
    if (g.alerted) {
      ctx.fillStyle = '#FF3300';
      ctx.beginPath(); ctx.arc(flip * 4, -61, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // Şapka siperi
    ctx.fillStyle = bodyCol;
    ctx.fillRect(-12, -72, 24, 6);
    // Şapka tepesi
    ctx.beginPath(); ctx.roundRect(-9, -84, 18, 14, [3,3,0,0]); ctx.fill();
    // Şapka marka bandı
    ctx.fillStyle = g.alerted ? '#FF2200' : '#555';
    ctx.fillRect(-9, -72, 18, 4);

    // ── Fener ─────────────────────────────────────────────────
    ctx.fillStyle = '#666';
    ctx.fillRect(flip * 12, -48, flip * 14, 4);
    ctx.fillStyle = 'rgba(255,255,180,0.7)';
    ctx.beginPath(); ctx.arc(flip * 25, -46, 3.5, 0, Math.PI * 2); ctx.fill();

    // ── Alarm ünlemi ──────────────────────────────────────────
    if (g.alerted) {
      ctx.font = 'bold 18px monospace';
      ctx.fillStyle = '#FF3300';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Ünlem titreşimi
      const jitter = Math.sin(Date.now() / 60) * 2;
      ctx.fillText('!', jitter, -96);
    }

    ctx.restore();
  }

  _drawMiner(ctx) {
    // ── HIRSIZ KARAKTERİ — noir çizim stili ──────────────────
    const mx = CONFIG.MINER.X;
    const my = CONFIG.MINER.Y;

    // Tavan ankraj noktası
    ctx.fillStyle = '#333'; ctx.fillRect(mx - 28, 0, 56, 14);
    ctx.fillStyle = '#222'; ctx.fillRect(mx - 20, 0, 40, 8);
    ctx.fillStyle = '#555';
    ctx.beginPath(); ctx.arc(mx, 14, 5, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#888'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(mx, 14, 5, 0, Math.PI*2); ctx.stroke();

    // Halat (tavanla hareket eden bölüm)
    ctx.strokeStyle = '#3A3A3A'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(mx, 18); ctx.lineTo(mx, my - 22); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,120,120,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(mx, 18); ctx.lineTo(mx, my - 22); ctx.stroke();

    // Çanta (sırtına asılı)
    ctx.fillStyle = '#181818';
    ctx.beginPath(); ctx.roundRect(mx - 28, my - 14, 14, 20, 3); ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#444'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(mx - 14, my - 10); ctx.lineTo(mx - 22, my - 2); ctx.stroke();

    // Bacaklar (çömelmiş poz)
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(mx - 12, my + 10, 10, 14);
    ctx.fillRect(mx + 2, my + 10, 10, 14);
    // Ayakkabılar (ses çıkarmayan rubber-sole)
    ctx.fillStyle = '#1A1A1A';
    ctx.fillRect(mx - 15, my + 22, 15, 6);
    ctx.fillRect(mx + 0, my + 22, 15, 6);
    ctx.fillStyle = '#2A2A2A'; // sole
    ctx.fillRect(mx - 15, my + 27, 15, 2);
    ctx.fillRect(mx + 0, my + 27, 15, 2);

    // Gövde (siyah takım elbise)
    const bodyG = ctx.createLinearGradient(mx - 16, my - 10, mx + 16, my + 14);
    bodyG.addColorStop(0, '#1A1A1A'); bodyG.addColorStop(0.45, '#0F0F0F'); bodyG.addColorStop(1, '#080808');
    ctx.fillStyle = bodyG;
    ctx.fillRect(mx - 16, my - 10, 32, 24);
    // Beyaz gömlek detayı
    ctx.fillStyle = '#E8E8E0';
    ctx.fillRect(mx - 5, my - 8, 10, 17);
    // Kravat (kırmızı)
    ctx.fillStyle = NOIR.RED;
    ctx.beginPath();
    ctx.moveTo(mx - 3, my - 8); ctx.lineTo(mx + 3, my - 8);
    ctx.lineTo(mx + 2, my + 5); ctx.lineTo(mx, my + 9); ctx.lineTo(mx - 2, my + 5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#880000'; ctx.lineWidth = 1; ctx.stroke();

    // Kollar
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(mx - 24, my - 6, 10, 15);
    ctx.fillRect(mx + 14, my - 6, 10, 15);

    // Kanca tabancası (sağ elde)
    ctx.fillStyle = '#2A2A2A';
    ctx.beginPath(); ctx.roundRect(mx + 22, my - 2, 20, 9, 3); ctx.fill();
    ctx.fillStyle = '#444'; ctx.fillRect(mx + 28, my + 2, 12, 4);
    ctx.fillStyle = '#1A1A1A'; // namlu
    ctx.fillRect(mx + 40, my + 1, 5, 11);
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1;
    ctx.strokeRect(mx + 22, my - 2, 20, 9);

    // Baş
    ctx.beginPath(); ctx.arc(mx, my - 22, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#FDBCB4'; ctx.fill();
    ctx.fillStyle = 'rgba(255,210,195,0.35)';
    ctx.beginPath(); ctx.ellipse(mx - 4, my - 25, 7, 5, -0.35, 0, Math.PI*2); ctx.fill();

    // Domino maske (siyah)
    ctx.fillStyle = NOIR.BLACK;
    ctx.beginPath(); ctx.roundRect(mx - 14, my - 28, 11, 8, 3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(mx + 3, my - 28, 11, 8, 3); ctx.fill();
    ctx.fillRect(mx - 3, my - 28, 6, 6);

    // Bere
    ctx.fillStyle = NOIR.BLACK;
    ctx.beginPath(); ctx.arc(mx, my - 32, 17, Math.PI, 0); ctx.fill();
    ctx.fillRect(mx - 18, my - 32, 36, 5);
    ctx.fillStyle = '#1A1A1A';
    ctx.beginPath(); ctx.arc(mx + 6, my - 33, 4, 0, Math.PI*2); ctx.fill(); // bere topu

    // Gözler (maske altından görünen)
    ctx.fillStyle = '#F0F0F0';
    ctx.beginPath(); ctx.arc(mx - 8, my - 23, 3, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 8, my - 23, 3, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#1A1A3A';
    ctx.beginPath(); ctx.arc(mx - 7, my - 23, 2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 9, my - 23, 2, 0, Math.PI*2); ctx.fill();

    // Ciddi ağız ifadesi
    ctx.strokeStyle = '#8B3A3A'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(mx - 5, my - 14); ctx.lineTo(mx + 5, my - 14); ctx.stroke();
  }

  _drawHUD(ctx) {
    // Bar
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(0, 0, CONFIG.CANVAS.W, 42);

    const lvNum = this.level + 1;

    ctx.font      = 'bold 14px monospace';
    ctx.textBaseline = 'middle';

    // Level label
    const lvDef = LEVELS[this.level];
    ctx.fillStyle  = NOIR.GOLD;
    ctx.textAlign  = 'left';
    ctx.fillText(`BÖLÜM ${lvNum}: ${lvDef.name.toUpperCase()}`, 14, 21);

    // Score / Goal
    const goalDone = this.score >= this.goal;
    ctx.fillStyle  = goalDone ? '#32FF88' : '#FFFFFF';
    ctx.textAlign  = 'center';
    ctx.fillText(`$${this.score.toLocaleString('tr')}  /  $${this.goal.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 21);

    // Time
    const urgent = this.timeLeft <= 10;
    ctx.fillStyle = urgent ? '#FF4444' : '#FFFFFF';
    ctx.textAlign = 'right';
    ctx.fillText(`⏱ ${Math.ceil(this.timeLeft)}s`, CONFIG.CANVAS.W - 14, 21);

    // Progress bar
    const pct = Math.min(this.score / this.goal, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 40, CONFIG.CANVAS.W, 5);
    ctx.fillStyle = goalDone ? '#32FF88' : NOIR.GOLD;
    ctx.fillRect(0, 40, CONFIG.CANVAS.W * pct, 5);

    // ── İkinci HUD satırı: Alarm + Kombo + Eşya ──────────────
    const hasAlarm = this.alarmLevel > 0;
    const hasCombo = this.combo >= 3;
    const hasTnt   = this.inv.tnt > 0;

    if (hasAlarm || hasCombo || hasTnt) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 45, CONFIG.CANVAS.W, 24);

      // Alarm metresi
      if (hasAlarm) {
        const bw = 150;
        ctx.fillStyle = 'rgba(60,0,0,0.7)';
        ctx.fillRect(14, 50, bw, 13);
        const pulse = this.alarmLevel > 0.75
          ? 0.6 + 0.4 * Math.sin(Date.now() / 85)
          : 1;
        ctx.fillStyle = this.alarmLevel > 0.75 ? `rgba(255,30,0,${pulse})` : '#CC2200';
        ctx.fillRect(14, 50, bw * this.alarmLevel, 13);
        // Kırmızı şerit üstü
        ctx.fillStyle = 'rgba(255,100,60,0.35)';
        ctx.fillRect(14, 50, bw * this.alarmLevel, 4);
        ctx.fillStyle = '#FF7755';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('🚨 ALARM', 18, 57);
      }

      // Kombo çarpanı
      if (hasCombo) {
        ctx.fillStyle = this.comboMult >= 2 ? NOIR.GOLD : '#FF9900';
        ctx.font = `bold ${this.comboMult >= 2 ? 13 : 11}px monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`KOMBO ×${this.comboMult} (${this.combo})`, CONFIG.CANVAS.W / 2, 57);
      }

      // Duman bombası
      if (hasTnt) {
        ctx.fillStyle = '#88CC44';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(`💨 ×${this.inv.tnt}`, CONFIG.CANVAS.W - 14, 57);
      }
    }
  }

  // ── SCENES ───────────────────────────────────────────────

  _renderMenu(ctx) {
    const W = CONFIG.CANVAS.W, H = CONFIG.CANVAS.H;

    // Gece müzesi arka planı
    ctx.fillStyle = NOIR.BLACK;
    ctx.fillRect(0, 0, W, H);

    // Crosshatch zemin dokusu
    ctx.strokeStyle = 'rgba(255,255,255,0.015)'; ctx.lineWidth = 1;
    for (let xi = 0; xi < W; xi += 30) { ctx.beginPath(); ctx.moveTo(xi,0); ctx.lineTo(xi,H); ctx.stroke(); }
    for (let yi = 0; yi < H; yi += 30) { ctx.beginPath(); ctx.moveTo(0,yi); ctx.lineTo(W,yi); ctx.stroke(); }

    // Dönen spot ışığı efekti (arka planda)
    const t = Date.now() / 4000;
    [0.3, 0.7].forEach((r, i) => {
      const sx = W * r, sy = 0;
      const angle = t + i * Math.PI;
      const ex = sx + Math.sin(angle) * 300, ey = H * 0.7;
      const sg = ctx.createRadialGradient(sx, sy, 0, ex, ey, 350);
      sg.addColorStop(0, 'rgba(255,185,50,0.06)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex - 120, ey); ctx.lineTo(ex + 120, ey);
      ctx.closePath(); ctx.fill();
    });

    ctx.textAlign = 'center';

    // MÜZE SOYGUNU — Başlık
    ctx.font      = 'bold 52px monospace';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText('MÜZE SOYGUNU', W / 2 + 3, 178);

    const tg = ctx.createLinearGradient(0, 138, 0, 185);
    tg.addColorStop(0, '#F8F0E0');
    tg.addColorStop(0.45, NOIR.GOLD_LT);
    tg.addColorStop(1, NOIR.GOLD);
    ctx.fillStyle = tg;
    ctx.fillText('MÜZE SOYGUNU', W / 2, 175);

    // Soyguncu çizgi roman efekti
    ctx.font      = '15px monospace';
    ctx.fillStyle = '#555';
    ctx.fillText('— Heist at the Museum —', W / 2, 208);

    // Talimatlar
    ctx.font      = '12px monospace';
    ctx.fillStyle = '#444';
    ctx.fillText('BOŞLUK · TIK · DOKUN  →  Kancayı Fırlat', W / 2, 258);
    ctx.fillText(`${LEVELS.length} Bölüm  ·  Yeterli eser çal, bölümü geç!`, W / 2, 280);

    // Kırmızı "OYNA" butonu
    const bx = W / 2 - 115, by = 318, bw = 230, bh = 62;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.roundRect(bx+4, by+4, bw, bh, 14); ctx.fill();
    const bg = ctx.createLinearGradient(bx, by, bx, by + bh);
    bg.addColorStop(0, '#E01A00'); bg.addColorStop(1, '#8B1000');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,100,80,0.6)'; ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle    = NOIR.WHITE;
    ctx.font         = 'bold 22px monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText('▶  SOYGUNA BAŞLA', W / 2, by + bh / 2);
    ctx.textBaseline = 'alphabetic';

    // Eser önizlemesi
    const previewTypes = ['GOLD_SMALL','GOLD_MEDIUM','GOLD_LARGE','DIAMOND','MYSTERY_BAG','RABBIT'];
    const startX = (W - previewTypes.length * 72) / 2 + 30;
    previewTypes.forEach((t2, i) => {
      const dummy = new Item(t2, startX + i * 72, 455);
      dummy.pulse  = Date.now() / 600 + i * 1.2;
      dummy.draw(ctx);
    });

    ctx.fillStyle = '#3A3A3A';
    ctx.font      = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Tıkla veya BOŞLUK', W / 2, 510);
  }

  _renderPlaying(ctx) {
    const W = CONFIG.CANVAS.W, H = CONFIG.CANVAS.H;

    this._drawBg(ctx);
    this._drawLasers(ctx);

    // ── Toz partikülleri (spotlight'lar içinde süzülen) ──────
    for (const d of this.dust) {
      const fade = Math.sin(d.life * Math.PI);
      ctx.globalAlpha = d.baseA * fade;
      ctx.fillStyle   = 'rgba(255,215,155,1)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const it of this.items)    it.draw(ctx);
    this.hook.draw(ctx);
    this._drawGuard(ctx);
    this._drawMiner(ctx);
    for (const p of this.particles) p.draw(ctx);

    // ── Vignette (sinematik kenar karartması) ────────────────
    const vig = ctx.createRadialGradient(W/2, H*0.55, H*0.22, W/2, H*0.55, H*0.88);
    vig.addColorStop(0,   'rgba(0,0,0,0)');
    vig.addColorStop(0.7, 'rgba(0,0,0,0.12)');
    vig.addColorStop(1,   'rgba(0,0,0,0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // ── Film grain ───────────────────────────────────────────
    ctx.globalAlpha = 0.55;
    ctx.drawImage(this._grainCanvas, 0, 0);
    ctx.globalAlpha = 1;

    this._drawHUD(ctx);

    // Control hint (first 3s of level)
    if (this.timeLeft > LEVELS[this.level].timeLimit - 3 &&
        this.hook.state === HS.SWINGING) {
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.font      = '12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('← → Yönlendir   ·   BOŞLUK / TIK  →  Kancayı Fırlat', W / 2, H - 16);
    }
  }

  _renderLevelWin(ctx) {
    this._drawBg(ctx);
    this._drawMiner(ctx);
    this._drawHUD(ctx);

    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(0, 0, CONFIG.CANVAS.W, CONFIG.CANVAS.H);

    ctx.textAlign    = 'center';
    ctx.textBaseline = 'alphabetic';

    ctx.font      = 'bold 44px monospace';
    ctx.fillStyle = NOIR.GOLD;
    ctx.fillText('SOYGUN BAŞARILI! ✓', CONFIG.CANVAS.W / 2, 192);

    ctx.font      = '20px monospace';
    ctx.fillStyle = NOIR.WHITE;
    ctx.fillText(`Yağma: $${this.score.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 258);

    const tb = Math.floor(this.timeLeft) * 10;
    ctx.fillStyle = '#32FF88';
    ctx.fillText(`Süre Bonusu: +$${tb}`, CONFIG.CANVAS.W / 2, 295);

    const nextIdx = this.level + 1;
    ctx.fillStyle = '#888';
    ctx.font      = '14px monospace';
    if (nextIdx < LEVELS.length) {
      ctx.fillText(`Sıradaki: ${LEVELS[nextIdx].name}  —  Hedef $${LEVELS[nextIdx].goal.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 355);
      ctx.fillStyle = NOIR.GOLD;
      ctx.font      = '16px monospace';
      ctx.fillText('[ DEVAM ET → KULİS ]', CONFIG.CANVAS.W / 2, 415);
    } else {
      ctx.fillStyle = NOIR.GOLD;
      ctx.font      = '18px monospace';
      ctx.fillText('[ SON BÖLÜM ]', CONFIG.CANVAS.W / 2, 415);
    }
    ctx.fillStyle = '#444';
    ctx.font      = '12px monospace';
    ctx.fillText('Tıkla veya BOŞLUK', CONFIG.CANVAS.W / 2, 458);
  }

  _renderShop(ctx) {
    ctx.fillStyle = '#0E0E20';
    ctx.fillRect(0, 0, CONFIG.CANVAS.W, CONFIG.CANVAS.H);

    ctx.textAlign    = 'center';
    ctx.textBaseline = 'alphabetic';

    ctx.font      = 'bold 28px monospace';
    ctx.fillStyle = NOIR.GOLD;
    ctx.fillText('🕵️  KULİS ODASI', CONFIG.CANVAS.W / 2, 58);

    ctx.font      = '15px monospace';
    ctx.fillStyle = '#AAAAAA';
    ctx.fillText(`Toplam Yağma: $${this.totalMoney.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 90);

    const nextGoal = LEVELS[this.level + 1]?.goal;
    if (nextGoal) {
      ctx.font      = '12px monospace';
      ctx.fillStyle = '#666';
      ctx.fillText(`Sonraki Bölüm Hedefi: $${nextGoal.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 114);
    }

    // 2×2 grid + 5th item centered
    SHOP_ITEMS.forEach((si, i) => {
      const { bx, by, bw, bh } = this._shopBtnRect(i);
      const sel = this._shopSel === i;
      const can = this.totalMoney >= si.price;

      // Glow when keyboard-selected
      if (sel) {
        ctx.shadowColor = '#FFD700';
        ctx.shadowBlur  = 18;
      }

      ctx.fillStyle   = sel ? 'rgba(255,215,0,0.22)' : can ? 'rgba(255,215,0,0.08)' : 'rgba(80,80,80,0.1)';
      ctx.strokeStyle = sel ? '#FFFFFF' : can ? '#FFD700' : '#444';
      ctx.lineWidth   = sel ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Emoji
      ctx.font         = '30px serif';
      ctx.textAlign    = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle    = '#FFF';
      ctx.fillText(si.emoji, bx + 14, by + 38);

      // Name
      ctx.font         = 'bold 14px monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle    = sel ? '#FFFFFF' : can ? '#FFD700' : '#888';
      ctx.fillText(si.label, bx + 58, by + 34);

      // Desc
      ctx.font      = '11px monospace';
      ctx.fillStyle = '#999';
      ctx.fillText(si.desc, bx + 58, by + 54);

      // Price
      ctx.font      = 'bold 16px monospace';
      ctx.fillStyle = can ? '#32FF88' : '#CC4444';
      ctx.fillText(`$${si.price}`, bx + 58, by + 82);

      // Enter hint
      if (sel && can) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font      = '10px monospace';
        ctx.textAlign = 'right';
        ctx.fillText('ENTER / TIK', bx + bw - 8, by + bh - 8);
        ctx.textAlign = 'left';
      }

      // Dim overlay if can't afford
      if (!can) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 10);
        ctx.fill();
      }
    });

    // Continue button (now idx 5)
    const contSel = this._shopSel === 5;
    if (contSel) { ctx.shadowColor = '#32FF88'; ctx.shadowBlur = 16; }
    ctx.fillStyle    = contSel ? '#55EE55' : '#32CD32';
    ctx.strokeStyle  = contSel ? '#FFFFFF'  : '#32CD32';
    ctx.lineWidth    = contSel ? 3 : 0;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    ctx.roundRect(300, 530, 200, 48, 12);
    ctx.fill();
    if (contSel) ctx.stroke();
    ctx.shadowBlur   = 0;
    ctx.fillStyle    = '#000';
    ctx.font         = 'bold 15px monospace';
    ctx.fillText('DEVAM ET ▶', CONFIG.CANVAS.W / 2, 554);

    // Keyboard hint
    ctx.fillStyle    = 'rgba(255,255,255,0.22)';
    ctx.font         = '11px monospace';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('← → ↑ ↓  seç   ·   ENTER / TIK  onayla', CONFIG.CANVAS.W / 2, 590);

    // Shop notes (purchase feedback)
    for (const n of this._shopNotes) {
      n.update(0.016);
      n.draw(ctx);
    }
    this._shopNotes = this._shopNotes.filter(n => n.alive);

    this._drawVendor(ctx);

    ctx.textBaseline = 'alphabetic';
  }

  _drawVendor(ctx) {
    const mood = this._vendorMood || 'neutral';
    const cx = 733, cy = 355;

    // Vendor panel background
    const panelColor = mood === 'happy' ? 'rgba(0,80,30,0.55)'
                     : mood === 'angry' ? 'rgba(80,10,10,0.55)'
                     : 'rgba(15,15,50,0.60)';
    ctx.fillStyle   = panelColor;
    ctx.strokeStyle = mood === 'happy' ? '#32CD32'
                    : mood === 'angry' ? '#CC2200'
                    : '#FFD700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(662, 148, 128, 340, 12);
    ctx.fill();
    ctx.stroke();

    // Panel label
    ctx.fillStyle    = mood === 'happy' ? '#32FF88' : mood === 'angry' ? '#FF6644' : NOIR.GOLD;
    ctx.font         = 'bold 11px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('KULİSÇİ', cx, 174);

    ctx.save();
    ctx.translate(cx, cy);

    // Body
    const bodyG = ctx.createLinearGradient(-20, -15, 20, 50);
    bodyG.addColorStop(0, '#3566C8'); bodyG.addColorStop(1, '#1A3A88');
    ctx.fillStyle = bodyG;
    ctx.beginPath(); ctx.roundRect(-20, -15, 40, 58, 8); ctx.fill();
    // Apron
    ctx.fillStyle = '#F5DEB3';
    ctx.beginPath(); ctx.roundRect(-13, -5, 26, 42, 5); ctx.fill();
    ctx.strokeStyle = '#C8A870'; ctx.lineWidth = 1; ctx.stroke();
    // Apron pocket
    ctx.strokeStyle = '#B09060'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-8, 12, 16, 12, 3); ctx.stroke();

    // Arms
    ctx.strokeStyle = '#2A55BB'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    if (mood === 'happy') {
      ctx.beginPath(); ctx.moveTo(-20, 5); ctx.lineTo(-35, -20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, 5);  ctx.lineTo(35, -20);  ctx.stroke();
    } else if (mood === 'angry') {
      ctx.beginPath(); ctx.moveTo(-20, 5); ctx.lineTo(12, 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, 5);  ctx.lineTo(-12, 18); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-20, 5); ctx.lineTo(-32, 28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, 5);  ctx.lineTo(32, 28);  ctx.stroke();
    }

    // Head
    ctx.beginPath(); ctx.arc(0, -28, 21, 0, Math.PI * 2);
    ctx.fillStyle = '#FDBCB4'; ctx.fill();
    ctx.strokeStyle = '#D08070'; ctx.lineWidth = 1.5; ctx.stroke();
    // Head highlight
    ctx.fillStyle = 'rgba(255,210,195,0.38)';
    ctx.beginPath(); ctx.ellipse(-4, -32, 8, 5, -0.4, 0, Math.PI*2); ctx.fill();

    // Hat brim
    // Fedora (kuliş adamının şapkası)
    ctx.fillStyle = '#1A1A1A';
    ctx.beginPath(); ctx.roundRect(-28, -48, 56, 8, 3); ctx.fill(); // brim
    ctx.beginPath(); ctx.roundRect(-18, -74, 36, 28, 6); ctx.fill(); // crown
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.ellipse(-5, -64, 7, 10, -0.3, 0, Math.PI*2); ctx.fill();
    // Fedora bant
    ctx.fillStyle = NOIR.RED;
    ctx.beginPath(); ctx.roundRect(-18, -49, 36, 5, [0,0,0,0]); ctx.fill();

    // Eyes
    if (mood === 'happy') {
      ctx.strokeStyle = '#2A2A2A'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(-7, -31, 5.5, Math.PI, 0, true); ctx.stroke();
      ctx.beginPath(); ctx.arc(7, -31, 5.5, Math.PI, 0, true); ctx.stroke();
      // Cheeks
      ctx.fillStyle = 'rgba(255,140,140,0.45)';
      ctx.beginPath(); ctx.arc(-15, -24, 6, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(15, -24, 6, 0, Math.PI*2); ctx.fill();
    } else if (mood === 'angry') {
      ctx.fillStyle = '#1A1A1A';
      ctx.beginPath(); ctx.arc(-7, -30, 4.5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, -30, 4.5, 0, Math.PI*2); ctx.fill();
      // Angry eyebrows
      ctx.strokeStyle = '#1A1A1A'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, -39); ctx.lineTo(-2, -35); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, -39);  ctx.lineTo(2, -35);  ctx.stroke();
    } else {
      ctx.fillStyle = '#333';
      ctx.beginPath(); ctx.arc(-7, -30, 4, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, -30, 4, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-5.5, -31.5, 1.5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(8.5, -31.5, 1.5, 0, Math.PI*2); ctx.fill();
    }

    // Mouth
    ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    if (mood === 'happy') {
      ctx.strokeStyle = '#883030';
      ctx.beginPath(); ctx.arc(0, -21, 9, 0.1, Math.PI - 0.1); ctx.stroke();
    } else if (mood === 'angry') {
      ctx.strokeStyle = '#883030';
      ctx.beginPath(); ctx.arc(0, -15, 8, Math.PI + 0.3, -0.3); ctx.stroke();
      // Steam lines
      ctx.strokeStyle = '#FF5500'; ctx.lineWidth = 2;
      [[24,4],[30,1],[36,5]].forEach(([sx, sy], i) => {
        ctx.beginPath();
        ctx.moveTo(sx, -56 - i*4);
        ctx.bezierCurveTo(sx+4, -65-i*4, sx-3, -72-i*4, sx+2, -80-i*4);
        ctx.stroke();
      });
    } else {
      ctx.strokeStyle = '#883030';
      ctx.beginPath(); ctx.moveTo(-6, -20); ctx.lineTo(6, -20); ctx.stroke();
    }

    // Happy sparkles
    if (mood === 'happy') {
      ctx.font = '13px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      [[-30,-45],[30,-42],[-36,-20],[34,-18]].forEach(([sx,sy]) => {
        ctx.fillText('✨', sx, sy);
      });
    }

    ctx.restore();

    // Speech bubble
    const lines = mood === 'happy'
      ? ['Akıllı hamle!', '😎 İyi iş...']
      : mood === 'angry'
      ? ['Para yok mu?!', '😤 Boşa geldin!']
      : ['Gel, gel...', '🕵️ Ne lazım?'];

    const bx = 664, by = 188, bw = 126, bh = 62;
    ctx.fillStyle   = 'rgba(255,255,255,0.96)';
    ctx.strokeStyle = mood === 'happy' ? '#28BB28' : mood === 'angry' ? '#BB1800' : '#D4A010';
    ctx.lineWidth   = 2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill(); ctx.stroke();

    // Bubble tail pointing down toward character head
    const tx = cx;
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.moveTo(tx - 9, by + bh);
    ctx.lineTo(tx, by + bh + 16);
    ctx.lineTo(tx + 9, by + bh);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = mood === 'happy' ? '#28BB28' : mood === 'angry' ? '#BB1800' : '#D4A010';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx - 9, by + bh);
    ctx.lineTo(tx, by + bh + 16);
    ctx.lineTo(tx + 9, by + bh);
    ctx.stroke();
    // Fill over base of triangle to hide the inner stroke
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fillRect(tx - 9, by + bh - 2, 18, 4);

    ctx.fillStyle    = '#1A1A1A';
    ctx.font         = 'bold 10px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lines[0], bx + bw / 2, by + bh * 0.34);
    ctx.font = '12px serif';
    ctx.fillText(lines[1], bx + bw / 2, by + bh * 0.72);
  }

  _renderGameOver(ctx) {
    this._drawBg(ctx);

    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.fillRect(0, 0, CONFIG.CANVAS.W, CONFIG.CANVAS.H);

    ctx.textAlign = 'center';

    const isAlarm = this._gameOverReason === 'alarm';

    // Flaş rengi: alarm → kırmızı titreşim, süre → mavi titreşim
    const flashAlpha = 0.06 + 0.05 * Math.sin(Date.now() / (isAlarm ? 120 : 300));
    ctx.fillStyle = isAlarm
      ? `rgba(220,0,0,${flashAlpha})`
      : `rgba(0,40,120,${flashAlpha})`;
    ctx.fillRect(0, 0, CONFIG.CANVAS.W, CONFIG.CANVAS.H);

    if (isAlarm) {
      ctx.font      = 'bold 44px monospace';
      ctx.fillStyle = '#FF2200';
      ctx.fillText('🚨 ALARM ÇALDI! 🚨', CONFIG.CANVAS.W / 2, 185);
      ctx.font      = '20px monospace';
      ctx.fillStyle = '#FF8866';
      ctx.fillText('Güvenlik ekibi seni fark etti!', CONFIG.CANVAS.W / 2, 232);
    } else {
      ctx.font      = 'bold 46px monospace';
      ctx.fillStyle = NOIR.RED;
      ctx.fillText('YAKALANDIN!', CONFIG.CANVAS.W / 2, 192);
      ctx.font      = '18px monospace';
      ctx.fillStyle = '#666';
      ctx.fillText('Süre doldu — kaçamadın...', CONFIG.CANVAS.W / 2, 235);
    }

    ctx.font      = '16px monospace';
    ctx.fillStyle = '#777';
    ctx.fillText(`${LEVELS[this.level].name}  ·  Hedef: $${this.goal.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 286);

    ctx.fillStyle = NOIR.WHITE;
    ctx.font      = '18px monospace';
    ctx.fillText(`Yağma: $${this.score.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 320);

    const diff = this.goal - this.score;
    if (diff > 0) {
      ctx.fillStyle = '#FF5555';
      ctx.fillText(`Eksik: $${diff.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 356);
    }

    ctx.fillStyle = NOIR.GOLD;
    ctx.font      = '16px monospace';
    ctx.fillText('[ ANA MENÜ ]', CONFIG.CANVAS.W / 2, 428);
    ctx.fillStyle = '#444';
    ctx.font      = '12px monospace';
    ctx.fillText('Tıkla veya BOŞLUK', CONFIG.CANVAS.W / 2, 462);
  }

  _renderVictory(ctx) {
    ctx.fillStyle = '#05050F';
    ctx.fillRect(0, 0, CONFIG.CANVAS.W, CONFIG.CANVAS.H);

    // Rotating gold rays
    ctx.save();
    ctx.translate(CONFIG.CANVAS.W / 2, CONFIG.CANVAS.H / 2);
    const rayAngle = Date.now() / 6000;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rayAngle;
      ctx.fillStyle = 'rgba(255,215,0,0.04)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 500, a, a + 0.18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.textAlign = 'center';

    ctx.font      = 'bold 46px monospace';
    ctx.fillStyle = NOIR.GOLD;
    ctx.fillText('🎭  BÜYÜK SOYGUN!  🎭', CONFIG.CANVAS.W / 2, 182);

    ctx.font      = '18px monospace';
    ctx.fillStyle = NOIR.WHITE;
    ctx.fillText('Tüm bölümleri tamamladın!', CONFIG.CANVAS.W / 2, 245);

    ctx.font      = '26px monospace';
    const vg = ctx.createLinearGradient(0, 285, 0, 322);
    vg.addColorStop(0, '#FFF8C0'); vg.addColorStop(1, NOIR.GOLD);
    ctx.fillStyle = vg;
    ctx.fillText(`Toplam Yağma: $${this.totalMoney.toLocaleString('tr')}`, CONFIG.CANVAS.W / 2, 312);

    ctx.font      = '13px monospace';
    ctx.fillStyle = '#555';
    ctx.fillText('Müze sonunda sizi arar ama çoktan gitmiştiniz...', CONFIG.CANVAS.W / 2, 360);

    ctx.fillStyle = NOIR.GOLD;
    ctx.font      = '17px monospace';
    ctx.fillText('[ ANA MENÜ ]', CONFIG.CANVAS.W / 2, 412);

    ctx.fillStyle = '#444';
    ctx.font      = '12px monospace';
    ctx.fillText('Tıkla veya BOŞLUK', CONFIG.CANVAS.W / 2, 448);
  }
}

// ── BOOT ─────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => new Game());
