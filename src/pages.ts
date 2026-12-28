// The twelve pages of four, in the order E1 walks them. The words in `word`
// are four's own footer words. Sources: doc/manual.md and doc/controls.md in
// the four repo.

export type Key = { key: "K2" | "K3" | "E2" | "E3"; word: string; says: string };
export type Page = {
  id: string;
  name: string;
  does: string;
  keys: Key[];
  shift?: string; // what holding K1 adds
  picture?: string; // what the screen shows, where it is not obvious
  clips: string[];
};

export const PAGES: Page[] = [
  {
    id: "take",
    name: "TAKE",
    does: "Records up to 60 seconds per track and sets the part that loops.",
    keys: [
      { key: "K2", word: "REC", says: "Tap to start or stop. Hold to record while held." },
      { key: "K3", word: "SNAP", says: "Toggles the loop between the selection and the whole take. Hold to undo. On an empty track, K3 is LOAD." },
      { key: "E2", word: "START", says: "Loop start." },
      { key: "E3", word: "END", says: "Loop end." },
    ],
    shift:
      "K1 + E2 moves the loop. K1 + E3 picks the source: IN, another track, MIX (engine output before the limiter) or FILE.",
    picture: "The top row shows MEM ONLY or DISK after AUTOSAMPLE.",
    clips: ["take"],
  },
  {
    id: "voice",
    name: "VOICE",
    does: "Sets how the track plays its take: PLAY, GRAIN, WARP, PV or CLOUD. GRAIN can also read the live input.",
    keys: [
      { key: "K2", word: "FRZ", says: "Freezes GRAIN, PV or CLOUD. HEAL in PLAY on track 1, LOCK on live grains." },
      { key: "K3", word: "VOICE", says: "Next voice. Hold for the picker." },
      { key: "E2", word: "SPEED", says: "Speed. Grain size in GRAIN and CLOUD, window in WARP." },
      { key: "E3", word: "PITCH", says: "Pitch. Density in GRAIN and CLOUD, randomness in WARP." },
    ],
    shift:
      "Hold K1 for a second pair. WARP and CLOUD: speed and pitch. GRAIN: jitter and detune. Live grains: feedback and pitch. PLAY on track 1: erosion and wear.",
    clips: ["voice_play", "voice_grain", "voice_live", "voice_warp", "voice_pv", "voice_cloud"],
  },
  {
    id: "tracks",
    name: "TRACKS",
    does: "Level, mute, solo and sends for all four tracks. The selected track is the one the other pages edit.",
    keys: [
      { key: "K2", word: "MUTE", says: "Tap to mute, hold to solo. On a track that is off, K2 turns it on." },
      { key: "K3", word: "VOICE", says: "Next voice. Hold for the picker. OFF turns the track off and frees its CPU." },
      { key: "E2", word: "TRACK", says: "Picks a track." },
      { key: "E3", word: "LEVEL", says: "Level, in 0.5 dB steps." },
    ],
    shift:
      "Hold K1 for sends: E2 picks another track, D (delay) or R (reverb), E3 sets the amount. To copy a track, hold K1 + K3, pick the target with E2, then hold K1 + K3 again.",
    clips: ["tracks", "tracks_sends"],
  },
  {
    id: "tape",
    name: "TAPE",
    does: "A tape loop under the whole instrument.",
    keys: [
      { key: "K2", word: "REC", says: "Records into the loop." },
      { key: "K3", word: "REV", says: "Plays it backwards." },
      { key: "E2", word: "RATE", says: "Tape speed. Pitch follows." },
      { key: "E3", word: "LOOP", says: "Loop length." },
    ],
    shift:
      "Hold K1 for PRE (overdub feedback) and SOURCE: WET (four's output) or DRY (input only).",
    picture: "The page warns when a pass records silence.",
    clips: ["tape"],
  },
  {
    id: "filter",
    name: "FILTER",
    does: "A resonant filter on the track, followed by drive and crush.",
    keys: [
      { key: "K2", word: "OPEN", says: "Opens the filter fully. Tap again to return." },
      { key: "K3", word: "TYPE", says: "LP, HP or BP. Hold for the picker." },
      { key: "E2", word: "CUTOFF", says: "Cutoff." },
      { key: "E3", word: "RESO", says: "Resonance." },
    ],
    shift: "Hold K1 for DRIVE and CRUSH.",
    picture: "F 1 2 D R at the top right is the track's chain: filter, two effect slots, delay and reverb.",
    clips: ["filter"],
  },
  {
    id: "effect",
    name: "EFFECT",
    does: "Two effect slots per track. Types: chorus, flanger, wobble, resonator, ring, echo, pitch, shift and vowel.",
    keys: [
      { key: "K2", word: "ON", says: "Effect on or off." },
      { key: "K3", word: "TYPE", says: "Next type. Hold for the picker." },
      { key: "E2", word: "AMOUNT", says: "Amount." },
      { key: "E3", word: "RATE", says: "Rate, or the type's main value: note, frequency, time, step or vowel." },
    ],
    shift: "Hold K1 for the second slot's amount and rate.",
    clips: ["effect"],
  },
  {
    id: "delay",
    name: "DELAY",
    does: "The shared delay. Only tracks with a send reach it.",
    keys: [
      { key: "K2", word: "INF", says: "Infinite feedback. Tap again to release." },
      { key: "K3", word: "KILL", says: "Mutes the echoes. Hold K3 and turn E2 to set the track's send." },
      { key: "E2", word: "WET", says: "Echo level. Turning up from zero also sends the selected track at half." },
      { key: "E3", word: "FEEDBACK", says: "Feedback." },
    ],
    shift: "Hold K1 for the time, free or synced to the clock.",
    clips: ["delay"],
  },
  {
    id: "reverb",
    name: "REVERB",
    does: "The shared reverb. Only tracks with a send reach it.",
    keys: [
      { key: "K2", word: "WASH", says: "Extends the decay almost indefinitely." },
      { key: "K3", word: "BLOOM", says: "Octave shimmer. Hold K3 and turn E2 to set the track's send." },
      { key: "E2", word: "WET", says: "Reverb level. Turning up from zero also sends the selected track at half." },
      { key: "E3", word: "DECAY", says: "Decay time." },
    ],
    shift: "Hold K1 for SIZE and DAMP.",
    clips: ["reverb"],
  },
  {
    id: "mix",
    name: "MASTER",
    does: "Balances the tracks against the tape loop and sets the output level.",
    keys: [
      { key: "K2", word: "ENG", says: "Tracks only. Tap again to bring the tape back." },
      { key: "K3", word: "TAPE", says: "Tape only." },
      { key: "E2", word: "MIX", says: "Crossfade from tracks to tape." },
      { key: "E3", word: "OUT", says: "Output level." },
    ],
    shift:
      "Hold K1: E2 is MONITOR (norns input path), E3 is DRY/WET.",
    clips: ["mix"],
  },
  {
    id: "pads",
    name: "PADS",
    does: "The loop in eight slices, played by hand, MIDI or the sequencer.",
    keys: [
      { key: "K2", word: "PAD", says: "Plays the slice while held." },
      { key: "K3", word: "ROUTE", says: "Lets MIDI or a computer keyboard play the slices." },
      { key: "E2", word: "SLICE", says: "Picks a slice." },
      { key: "E3", word: "PITCH", says: "Slice pitch." },
    ],
    shift: "Hold K1 for the slice's voice (grains or plain) and release.",
    clips: ["pads"],
  },
  {
    id: "motion",
    name: "MOTION",
    does: "Records knob movements as loops and runs eight modulators.",
    keys: [
      { key: "K2", word: "REC", says: "Arms recording. The pass starts at the first knob move on any page." },
      { key: "K3", word: "PLAY", says: "Plays the recording as a loop." },
      { key: "E2", word: "LANE", says: "Picks a lane or modulator." },
      { key: "E3", word: "DEPTH", says: "Depth." },
    ],
    shift:
      "Hold K1 for loop and pass length: free, or 1, 2, 4 or 8 bars. On a modulator: period and target.",
    clips: ["motion"],
  },
  {
    id: "scene",
    name: "SCENE",
    does: "Eight sound snapshots, a crossfader between two of them, and the tempo.",
    keys: [
      { key: "K2", word: "RCL", says: "Recalls the selected slot. Hold to preview." },
      { key: "K3", word: "CAP", says: "Stores the sound in the selected slot. Hold for the chain picker." },
      { key: "E2", word: "A", says: "Picks side A: LIVE or a stored slot." },
      { key: "E3", word: "B", says: "Picks side B." },
    ],
    shift: "Hold K1: E3 crossfades between A and B, E2 sets the tempo.",
    clips: ["scene"],
  },
];

// ---- the machines --------------------------------------------------------
export type Machine = { id: string; name: string; text: string; clips: string[] };

/** The voices: the machines that make the sound. */
export const VOICES: Machine[] = [
  {
    id: "m-play",
    name: "PLAY",
    text: "Varispeed playback, bit exact at pitch 1. On track 1, each pass can erode the loop until you press HEAL.",
    clips: ["voice_play"],
  },
  {
    id: "m-grain",
    name: "GRAIN",
    text: "Up to 48 stereo grain pairs around the playhead, timed from steady to random. The picker adds reverse chance, a pitch scale and random level.",
    clips: ["voice_grain"],
  },
  {
    id: "m-live",
    name: "LIVE",
    text: "GRAIN on the live input. In the picker, set SRC to LIVE. Grains read behind the write head, and E3 sets the distance in time or beats. K2 LOCK stops writing and keeps the loop as a take.",
    clips: ["voice_live"],
  },
  {
    id: "m-warp",
    name: "WARP",
    text: "Time stretch without pitch change. E2 sets the window. Speed and pitch are under K1.",
    clips: ["voice_warp"],
  },
  {
    id: "m-pv",
    name: "PV",
    text: "Phase vocoder playback at any speed. Stop the playhead for a pitchable drone.",
    clips: ["voice_pv"],
  },
  {
    id: "m-cloud",
    name: "CLOUD",
    text: "Mutable Instruments Clouds. E2 and E3 set size and density. K1 gives speed and pitch.",
    clips: ["voice_cloud"],
  },
];

/** The machines that run on their own. */
export const AUTOMATA: Machine[] = [
  {
    id: "m-seq",
    name: "SEQUENCER",
    text: "Plays the pads on the clock: up, down, back and forth, or random, with step chance and gate. Set it up in PARAMS.",
    clips: ["pads"],
  },
  {
    id: "m-lfo",
    name: "MODULATORS",
    text: "Eight modulators around the knob setting. Shapes: sine, triangle, square, ramp, random, ENV (follows the input or a track) and PRESS (MIDI pressure).",
    clips: ["motion"],
  },
  {
    id: "m-motion",
    name: "MOTION",
    text: "Loops knob movements. Double tap K1 on any page to arm. A pass length in bars keeps it on the clock.",
    clips: ["motion"],
  },
  {
    id: "m-chain",
    name: "CHAIN",
    text: "Moves between scenes every set number of bars: next, random or repeat, with a chance you set.",
    clips: ["scene"],
  },
  {
    id: "m-orbit",
    name: "ORBIT",
    text: "Drifts between stored scenes on its own. Start it with orbit run in PARAMS, where drift and reach are set.",
    clips: ["scene"],
  },
  {
    id: "m-autosample",
    name: "AUTOSAMPLE",
    text: "Turns external gear into a multisample. Start it in PARAMS. four plays a range of notes over MIDI, records them into one take and slices each note. A MIDI keyboard then plays the result. Each pass is saved under dust/audio/four, one file per note, at 16 bit, 24 bit or 32 bit float.",
    clips: ["take", "pads"],
  },
];

// ---- the ideas behind it -------------------------------------------------
export type Idea = { id: string; title: string; text: string; sketch: string };

export const IDEAS: Idea[] = [
  {
    id: "i-grains",
    title: "Granular synthesis",
    sketch: "grains",
    text: "Hann windowed stereo grain pairs, timed from a steady pulse to Poisson arrivals. Level scales with overlap, so a denser cloud does not get louder.",
  },
  {
    id: "i-wsola",
    title: "WSOLA time stretch",
    sketch: "wsola",
    text: "Grains out of phase cause flutter. WARP starts each grain where the last would continue, or searches 10 ms each side by cross-correlation.",
  },
  {
    id: "i-pv",
    title: "Phase-locked vocoder",
    sketch: "pv",
    text: "Frames of 2048 samples, one every 512. Bins keep their phase offset to the nearest peak (Laroche and Dolson, 1999), so notes stay whole. Attacks reset the phases.",
  },
  {
    id: "i-sinc",
    title: "Windowed sinc resampling",
    sketch: "sinc",
    text: "A 16-tap Kaiser windowed sinc. Above pitch 1 it widens to 32 taps and lowers its cutoff, so there is no aliasing up to pitch 2.",
  },
  {
    id: "i-bbd",
    title: "Bucket brigade delay",
    sketch: "bbd",
    text: "A model of an analog delay chip. TIME changes its clock, so turning it bends the pitch. Long delays use a slower clock and sound darker.",
  },
  {
    id: "i-room",
    title: "Feedback delay network reverb",
    sketch: "room",
    text: "Eight delay lines through a Householder matrix, with damping in each line. BLOOM feeds the tail back an octave up.",
  },
  {
    id: "i-ladder",
    title: "Diode ladder filter",
    sketch: "ladder",
    text: "DFM1 from sc3-plugins. Resonance stops just short of self-oscillation. Type changes crossfade over 20 ms.",
  },
  {
    id: "i-colour",
    title: "Drive and crush",
    sketch: "colour",
    text: "Drive is a tanh soft clipper, about ten times faster than the stock tanh on a Pi. Crush goes down to 1/32 of the sample rate and 4 bits.",
  },
  {
    id: "i-lanes",
    title: "Only active stages run",
    sketch: "lanes",
    text: "Filters, drive, effects, delay and reverb run only while audible. This cut four PLAY tracks from 36% to 25% of the audio thread.",
  },
];
