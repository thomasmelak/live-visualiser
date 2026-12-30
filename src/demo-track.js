// The demo track: eight bars of Afro tech, a breakdown, a riser and a drop, over and over, for trying the scenes without
// a sound system. No samples: everything is synthesised with Web Audio.
const BPM = 124;
const STEP = 60 / BPM / 4; // sixteenth note
const LEVELS = { pad: 0.4, kick: 0.9, hat: 0.5, bass: 0.6, perc: 0.35, clap: 0.4, stab: 0.35 };

export function createDemoTrack() {
	const ctx = new (window.AudioContext || window.webkitAudioContext)();
	const master = ctx.createGain();
	master.gain.value = 0;
	const comp = ctx.createDynamicsCompressor();
	comp.threshold.value = -14;
	comp.ratio.value = 4;
	master.connect(comp).connect(ctx.destination);
	const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
	const nd = noise.getChannelData(0);
	for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

	const bus = (v = 1) => {
		const g = ctx.createGain();
		g.gain.value = v;
		g.connect(master);
		return g;
	};
	const parts = { pad: bus(0), kick: bus(0), hat: bus(0), bass: bus(0), perc: bus(0), clap: bus(0), stab: bus(0) };

	// a slow evolving pad underneath everything
	const padFilter = ctx.createBiquadFilter();
	padFilter.type = 'lowpass';
	padFilter.frequency.value = 500;
	padFilter.connect(parts.pad);
	for (const f of [110, 110.6, 164.8, 220.4, 261.6]) {
		const o = ctx.createOscillator();
		o.type = 'sawtooth';
		o.frequency.value = f;
		const g = ctx.createGain();
		g.gain.value = 0.05;
		o.connect(g).connect(padFilter);
		o.start();
	}
	const lfo = ctx.createOscillator();
	lfo.frequency.value = 0.05;
	const lfoGain = ctx.createGain();
	lfoGain.gain.value = 260;
	lfo.connect(lfoGain).connect(padFilter.frequency);
	lfo.start();

	const stabFilter = ctx.createBiquadFilter();
	stabFilter.type = 'lowpass';
	stabFilter.Q.value = 6;
	stabFilter.frequency.value = 900;
	const delay = ctx.createDelay();
	delay.delayTime.value = STEP * 3;
	const fb = ctx.createGain();
	fb.gain.value = 0.35;
	stabFilter.connect(parts.stab);
	stabFilter.connect(delay).connect(fb).connect(delay);
	delay.connect(parts.stab);

	function env(g, t, a, peak, d) {
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(peak, t + a);
		g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
	}
	function kick(t) {
		const o = ctx.createOscillator(), g = ctx.createGain();
		o.frequency.setValueAtTime(150, t);
		o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
		env(g, t, 0.002, 1, 0.38);
		o.connect(g).connect(parts.kick);
		o.start(t);
		o.stop(t + 0.45);
	}
	function noiseHit(t, out, type, freq, peak, dec) {
		const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
		s.buffer = noise;
		f.type = type;
		f.frequency.value = freq;
		env(g, t, 0.001, peak, dec);
		s.connect(f).connect(g).connect(out);
		s.start(t, Math.random() * 0.5);
		s.stop(t + dec + 0.05);
	}
	function tone(t, out, type, freq, peak, dec, cutoff) {
		const o = ctx.createOscillator(), g = ctx.createGain();
		o.type = type;
		o.frequency.value = freq;
		env(g, t, 0.004, peak, dec);
		if (cutoff) {
			const f = ctx.createBiquadFilter();
			f.type = 'lowpass';
			f.frequency.value = cutoff;
			o.connect(f).connect(g);
		} else o.connect(g);
		g.connect(out);
		o.start(t);
		o.stop(t + dec + 0.05);
	}

	/** Fifteen beats of noise climbing from a rumble to a hiss. */
	function riser(t) {
		const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + STEP * 60;
		s.buffer = noise;
		s.loop = true;
		f.type = 'bandpass';
		f.Q.value = 1.4;
		f.frequency.setValueAtTime(350, t);
		f.frequency.exponentialRampToValueAtTime(9000, end);
		g.gain.setValueAtTime(0.01, t);
		g.gain.exponentialRampToValueAtTime(0.5, end);
		g.gain.setTargetAtTime(0, end, 0.02);
		s.connect(f).connect(g).connect(master);
		s.start(t);
		s.stop(end + 0.2);
	}
	/** The bars with no kick. */
	function broken(s, b) {
		const rising = b >= 12, beat = (b - 12) * 4 + (s >> 2);
		if (s === 0 && b === 8) parts.pad.gain.setTargetAtTime(0.9, next, 0.4);
		if (s === 0 && b === 12) riser(next);
		if (rising && beat === 15) { if (s === 12) parts.pad.gain.setTargetAtTime(0, next, 0.03); return; } // the breath before the drop
		if (PERC[s]) tone(next, parts.perc, 'triangle', PERC[s], 0.3, 0.09);
		if (s === 0 || s === 10) for (const f of [220, 261.6, 329.6]) tone(next, stabFilter, 'square', f, 0.12, 0.3);
		if (rising && s % (beat < 8 ? 4 : beat < 12 ? 2 : 1) === 0) noiseHit(next, master, 'bandpass', 1500, 0.12 + 0.02 * beat, 0.1);
	}

	const BASS = [55, 55, 65.4, 55, 49, 55, 73.4, 55];
	const PERC = { 0: 330, 3: 440, 6: 330, 10: 494, 12: 392 };
	let step = 0, bar = 0, next = 0, timer = null;
	function schedule() {
		while (next < ctx.currentTime + 0.12) {
			const s = step % 16, b = bar % 16;
			if (b >= 8) {
				broken(s, b);
				advance();
				continue;
			}
			if (step && s === 0 && b === 0) {
				noiseHit(next, master, 'highpass', 5000, 0.3, 1.4);
				parts.pad.gain.setTargetAtTime(LEVELS.pad, next, 0.2);
			}
			if (s % 4 === 0) kick(next);
			if (s % 4 === 2) noiseHit(next, parts.hat, 'highpass', 7500, 0.35, 0.16);
			else noiseHit(next, parts.hat, 'highpass', 9000, 0.12, 0.035);
			if (s % 4 === 2 || s === 15) tone(next, parts.bass, 'sawtooth', BASS[(bar * 2 + (s >> 3)) % BASS.length], 0.5, 0.18, 1200);
			if (PERC[s]) tone(next, parts.perc, 'triangle', PERC[s] * (bar % 4 === 3 && s > 8 ? 1.5 : 1), 0.5, 0.09);
			if (s === 4 || s === 12) noiseHit(next, parts.clap, 'bandpass', 1400, 0.7, 0.14);
			if (s === 3 || s === 10 || (bar % 2 && s === 14)) for (const f of [220, 261.6, 329.6]) tone(next, stabFilter, 'square', f, 0.12, 0.12);
			advance();
		}
	}
	function advance() {
		next += STEP;
		step++;
		if (step % 16 === 0) bar++;
	}
	return {
		context: ctx,
		output: comp, // the finished mix, for the listener
		start() {
			ctx.resume();
			next = ctx.currentTime + 0.05;
			timer = setInterval(schedule, 25);
			master.gain.setTargetAtTime(0.8, ctx.currentTime, 0.4);
			for (const [name, level] of Object.entries(LEVELS)) parts[name].gain.setTargetAtTime(level, ctx.currentTime, 0.4);
			stabFilter.frequency.setTargetAtTime(3000, ctx.currentTime, 0.5);
		},
		stop() {
			clearInterval(timer);
			master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
			setTimeout(() => ctx.suspend(), 600);
		}
	};
}
