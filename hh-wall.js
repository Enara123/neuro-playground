/**
 * Stop 2 drawing helpers, shared by the sequence (hh-sequence.js) and "Now you try" (hh-try-view.js).
 *
 *   NP.HHWall    A close-up of the cell's wall with two kinds of tiny doors.
 *                In-doors (cyan) are fast and let charge rush IN; out-doors (purple) are slow
 *                and let charge rush OUT. An in-door that has just closed is jammed (red lock).
 *                Every door is driven by the real Hodgkin–Huxley gates:
 *                  in-door open   ← m (fast "open" gate)
 *                  in-door jammed ← h (slow "jam" gate; low h = jammed)
 *                  out-door open  ← n (slow "open" gate)
 *   NP.hhLayout  Splits one canvas into a wall box and a trace box (side by side, or stacked on phones).
 *   NP.hhTrace   Draws a voltage trace with plain labels (resting, tipping point).
 */
(function (NP) {
    'use strict';

    const COLORS = {
        in: '#00f2fe',
        out: '#a78bfa',
        jam: '#f87171',
        wall: 'rgba(255, 214, 153, 0.12)',
        wallEdge: 'rgba(255, 214, 153, 0.35)',
        text: '#94a3b8',
    };

    // Doors along the wall: I = in-door, O = out-door. Each has its own threshold,
    // so they open one by one as a gate value rises.
    const DOORS = [
        // thresholds tuned on one fire: the first in-door opens near the tipping point,
        // in-doors jam from the peak onwards, out-doors open on the way down and close slowly
        { kind: 'in', open: 0.11, jam: 0.40 },
        { kind: 'out', open: 0.45 },
        { kind: 'in', open: 0.16, jam: 0.34 },
        { kind: 'out', open: 0.55 },
        { kind: 'in', open: 0.22, jam: 0.28 },
        { kind: 'out', open: 0.63 },
        { kind: 'in', open: 0.30, jam: 0.22 },
    ];

    const V_TOP = 50, V_BOTTOM = -85;   // trace range (mV)
    const V_TIP = -55;                  // roughly where a fire takes off
    const V_REST = -65;

    function doorStates(g) {
        return DOORS.map(d => {
            if (d.kind === 'in') {
                if (g.blocked) return 'blocked';
                if (g.h < d.jam) return 'jammed';
                return g.m > d.open ? 'open' : 'shut';
            }
            return g.n > d.open ? 'open' : 'shut';
        });
    }

    /** A wall with doors and moving charges. Call update() every frame, then draw(). */
    function HHWall() {
        const dots = [];          // { door, y0, dir, t } moving charges (dir +1 = inward/down)
        let acc = { in: 0, out: 0 };
        let states = DOORS.map(() => 'shut');
        let flash = 0;            // jammed warning flash (0..1)

        /**
         * @param {number} dtMs  real milliseconds since the last frame
         * @param {object} g     { m, h, n, iNa, iK, blocked }
         */
        function update(dtMs, g) {
            states = doorStates(g);
            // Charges: how many per second through each kind of open door, from the real currents
            const openIn = states.map((s, i) => (s === 'open' ? i : -1)).filter(i => i >= 0);
            const openOut = states.map((s, i) => (s === 'open' && DOORS[i].kind === 'out' ? i : -1)).filter(i => i >= 0);
            const inDoors = openIn.filter(i => DOORS[i].kind === 'in');
            acc.in += Math.min(30, Math.max(0, -(g.iNa || 0)) / 40) * dtMs / 1000 * 10;
            acc.out += Math.min(30, Math.max(0, g.iK || 0) / 40) * dtMs / 1000 * 10;
            while (acc.in >= 1) { acc.in -= 1; if (inDoors.length) dots.push({ door: inDoors[Math.floor(Math.random() * inDoors.length)], dir: 1, t: 0, jitter: Math.random() - 0.5 }); }
            while (acc.out >= 1) { acc.out -= 1; if (openOut.length) dots.push({ door: openOut[Math.floor(Math.random() * openOut.length)], dir: -1, t: 0, jitter: Math.random() - 0.5 }); }
            for (let i = dots.length - 1; i >= 0; i--) {
                dots[i].t += dtMs / 900;
                if (dots[i].t >= 1) dots.splice(i, 1);
            }
            if (dots.length > 120) dots.splice(0, dots.length - 120);
            flash = Math.max(0, flash - dtMs / 1200);
        }

        function warnJammed() { flash = 1; }

        /** Draw into box { x, y, w, h } of a 2D context. */
        function draw(ctx, box, opts = {}) {
            const { x, y, w, h } = box;
            const wallY = y + h * 0.46;
            const wallH = Math.max(30, h * 0.2);
            const doorW = Math.min(36, w / (DOORS.length * 1.6));
            const gap = w / (DOORS.length + 1);

            ctx.save();
            ctx.font = '13px Outfit, sans-serif';
            ctx.fillStyle = COLORS.text;
            ctx.textAlign = 'left';
            ctx.fillText('outside the cell', x + 6, y + 16);
            ctx.fillText('inside the cell', x + 6, y + h - 8);

            // The wall
            ctx.fillStyle = COLORS.wall;
            ctx.fillRect(x, wallY - wallH / 2, w, wallH);
            ctx.strokeStyle = COLORS.wallEdge;
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, wallY - wallH / 2, w - 1, wallH);

            // Charges moving through doors
            dots.forEach(d => {
                const dx = x + gap * (d.door + 1) + d.jitter * doorW * 0.4;
                const span = h * 0.34;
                const from = d.dir > 0 ? wallY - span : wallY + span;
                const yy = from + (d.dir > 0 ? 1 : -1) * span * 2 * d.t;
                ctx.globalAlpha = Math.min(1, (1 - d.t) * 3);
                ctx.fillStyle = d.dir > 0 ? COLORS.in : COLORS.out;
                ctx.beginPath(); ctx.arc(dx, yy, 3.5, 0, Math.PI * 2); ctx.fill();
            });
            ctx.globalAlpha = 1;

            // Doors
            states.forEach((s, i) => {
                const d = DOORS[i];
                const cx = x + gap * (i + 1);
                const top = wallY - wallH / 2 - 4, dh = wallH + 8;
                const color = s === 'jammed' ? COLORS.jam : s === 'blocked' ? '#64748b' : COLORS[d.kind];
                ctx.fillStyle = 'rgba(7, 10, 19, 0.95)';
                ctx.fillRect(cx - doorW / 2, top, doorW, dh);
                ctx.strokeStyle = color;
                ctx.lineWidth = 2.5;
                ctx.strokeRect(cx - doorW / 2, top, doorW, dh);
                if (s === 'open') {
                    // two door halves slid apart
                    ctx.fillStyle = color;
                    ctx.fillRect(cx - doorW / 2, top, 4, dh);
                    ctx.fillRect(cx + doorW / 2 - 4, top, 4, dh);
                    // arrow showing which way charge flows
                    ctx.beginPath();
                    const ay = d.kind === 'in' ? 1 : -1;
                    ctx.moveTo(cx - 5, wallY - 4 * ay); ctx.lineTo(cx + 5, wallY - 4 * ay); ctx.lineTo(cx, wallY + 5 * ay); ctx.closePath();
                    ctx.fill();
                } else if (s === 'shut') {
                    ctx.fillStyle = color;
                    ctx.globalAlpha = 0.35;
                    ctx.fillRect(cx - doorW / 2 + 3, top + 3, doorW - 6, dh - 6);
                    ctx.globalAlpha = 1;
                } else {
                    ctx.font = `${Math.round(Math.min(16, doorW * 0.55))}px sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.fillText(s === 'jammed' ? '🔒' : '🚫', cx, wallY + 5);
                    ctx.textAlign = 'left';
                }
            });

            // Little legend under the wall
            if (opts.legend !== false) {
                ctx.font = '12px Outfit, sans-serif';
                const ly = y + h - 28;
                ctx.fillStyle = COLORS.in; ctx.fillText('● in-doors', x + 6, ly);
                ctx.fillStyle = COLORS.out; ctx.fillText('● out-doors', x + 82, ly);
                ctx.fillStyle = COLORS.jam; ctx.fillText('🔒 jammed', x + 168, ly);
            }

            if (flash > 0) {
                ctx.globalAlpha = Math.min(1, flash * 1.5);
                ctx.font = '600 15px Outfit, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = COLORS.jam;
                ctx.fillText('Jammed! Can\'t fire yet', x + w / 2, wallY - wallH / 2 - 16);
                ctx.globalAlpha = 1;
                ctx.textAlign = 'left';
            }
            ctx.restore();
        }

        return { update, draw, warnJammed, states: () => states };
    }

    /** Split a canvas of size w × h into a wall box and a trace box. */
    function hhLayout(w, h) {
        if (w >= 640) {
            const ww = Math.round(w * 0.44);
            return { wall: { x: 0, y: 0, w: ww, h }, trace: { x: ww + 16, y: 0, w: w - ww - 16, h } };
        }
        const wh = Math.round(h * 0.48);
        return { wall: { x: 0, y: 0, w, h: wh }, trace: { x: 0, y: wh + 8, w, h: h - wh - 8 } };
    }

    /**
     * Draw a voltage trace into a box.
     * @param {object} o  { box, samples:[{t,v}], tStart, tEnd, ghost:[{t,v}], marks:[{t, text}], labels }
     */
    function hhTrace(ctx, o) {
        const { box } = o;
        const pad = { top: 22, bottom: 10 };
        const y = v => box.y + pad.top + (V_TOP - v) / (V_TOP - V_BOTTOM) * (box.h - pad.top - pad.bottom);
        const x = t => box.x + (t - o.tStart) / (o.tEnd - o.tStart) * box.w;

        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
        ctx.fillRect(box.x, y(V_TIP) - 3, box.w, 6);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(box.x, y(V_REST)); ctx.lineTo(box.x + box.w, y(V_REST)); ctx.stroke();
        ctx.setLineDash([]);

        if (o.refLine !== undefined) {
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
            ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.moveTo(box.x, y(o.refLine)); ctx.lineTo(box.x + box.w, y(o.refLine)); ctx.stroke();
            ctx.setLineDash([]);
        }

        const line = (samples, style, width) => {
            ctx.strokeStyle = style;
            ctx.lineWidth = width;
            ctx.lineJoin = 'round';
            ctx.beginPath();
            let started = false;
            for (const s of samples) {
                if (s.t < o.tStart - 1e-9) continue;
                if (s.t > o.tEnd) break;
                const sx = x(s.t), sy = y(s.v);
                if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
            }
            ctx.stroke();
        };
        if (o.ghost) line(o.ghost, 'rgba(0, 242, 254, 0.18)', 2);
        line(o.samples, '#00f2fe', 2.5);

        // Tap ticks along the bottom
        if (o.taps) {
            ctx.fillStyle = 'rgba(0, 242, 254, 0.5)';
            o.taps.forEach(t => { const tx = x(t); if (tx >= box.x) ctx.fillRect(tx - 1, box.y + box.h - 8, 2, 6); });
        }
        ctx.restore();

        if (o.labels !== false) {
            ctx.font = '12px Outfit, sans-serif';
            tag(ctx, 'tipping point', box.x + 6, y(V_TIP) - 7, '#fca5a5');
            tag(ctx, 'resting', box.x + 6, y(V_REST) + 17, '#94a3b8');
            if (o.refLine !== undefined) tag(ctx, 'first fire', box.x + box.w - 70, y(o.refLine) - 6, '#fbbf24');
        }
        return { x, y };
    }

    /** Text on a dark backing so the line never hides it. */
    function tag(ctx, text, tx, ty, color, align = 'left') {
        const tw = ctx.measureText(text).width;
        const left = align === 'center' ? tx - tw / 2 - 5 : tx;
        ctx.fillStyle = 'rgba(7, 10, 19, 0.88)';
        ctx.fillRect(left, ty - 12, tw + 10, 17);
        ctx.fillStyle = color;
        ctx.fillText(text, left + 5, ty);
    }

    NP.HHWall = HHWall;
    NP.hhLayout = hhLayout;
    NP.hhTrace = hhTrace;
    NP.hhTag = tag;
    NP.HH_COLORS = COLORS;
})(window.NP);
