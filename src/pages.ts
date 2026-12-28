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
  picture: string;
  clips: string[];
};

export const PAGES: Page[] = [
  {
    id: "take",
    name: "TAKE",
    does: "Record up to a minute onto the track, then choose the part that loops.",
    keys: [
      { key: "K2", word: "REC", says: "Tap to record, tap again to stop. Or hold it and record just that long." },
      { key: "K3", word: "SNAP", says: "Open the loop to the whole take, and back. Hold to undo the last change to the take. On an empty track K3 is LOAD: norns's file browser opens, and the file you pick becomes the take (not yet tried on the device)." },
      { key: "E2", word: "START", says: "Move the start of the loop." },
      { key: "E3", word: "END", says: "Move the end." },
    ],
    shift:
      "Hold K1 and E2 slides the whole loop along the take. E3 picks the source of the next take: IN (the line input), another track, or MIX: everything the engine plays (the tracks, the delay and reverb returns, the dry input's share), after the engine's level and before the limiter. The tape is not in it. One step past MIX it reads FILE: let go of K1 and the file browser opens, and the file replaces the take. Hold K3 to get the old take back.",
    picture:
      "The take's waveform, with the loop between its brackets. The box at the top left names the source. While you record, the flag writes the take, the seconds count at the top right and two thin lines at the bottom show your input level. After an autosample the top row says where the take is: MEM ONLY while it is in the track's memory alone, DISK and the folder's name once its files are on the card.",
    clips: ["take"],
  },
  {
    id: "voice",
    name: "VOICE",
    does: "How the track reads its take: as tape, as grains, stretched, as a spectrum, or through Clouds. GRAIN can also read the line input live, with no take.",
    keys: [
      { key: "K2", word: "FRZ", says: "Freeze GRAIN, PV or CLOUD where they are. In PLAY on track 1 this key is HEAL. On live grains it is LOCK. On an empty track the page says EMPTY - K2 REC, and K2 records." },
      { key: "K3", word: "VOICE", says: "Next voice. Hold for the picker: a wheel of the voices on E3, and the voice changes once when you let go." },
      { key: "E2", word: "SPEED", says: "Speed. Grain size in GRAIN and CLOUD, the window in WARP." },
      { key: "E3", word: "PITCH", says: "Pitch. Density in GRAIN and CLOUD, randomness in WARP, the distance behind the input on live grains." },
    ],
    shift:
      "Hold K1 for a second pair, which depends on the voice: speed and pitch in WARP and CLOUD, jitter and detune in GRAIN, feedback and pitch on live grains, erosion and wear in PLAY on track 1.",
    picture:
      "The voice's name is the box at the top left, and under it each voice is a small machine drawn from the take and the knobs: PLAY a playhead with the take running through it as a comb of fine bars, GRAIN a spray of grains that leave the head and settle in lanes, WARP bell windows that read the take and play it at an even pace, PV the spectrum the head reads, CLOUD light on a matrix of dots, live grains a loop that the input is written round. Under the machine the two knobs read in numbers, and a thin line shows the loop in the 60 seconds with the head on it.",
    clips: ["voice_play", "voice_grain", "voice_live", "voice_warp", "voice_pv", "voice_cloud"],
  },
  {
    id: "tracks",
    name: "TRACKS",
    does: "All four tracks in one list, with level, mute and solo, and each pan drawn. This is where you pick the track that TAKE, VOICE, FILTER and EFFECT edit. The pan is set with K1 + E1 on another page, or in PARAMS.",
    keys: [
      { key: "K2", word: "MUTE", says: "Tap to mute the track. The loop runs on under the mute. Hold for solo, until you let go. On a track that is off, K2 switches it on." },
      { key: "K3", word: "VOICE", says: "Its next voice. Hold for the picker, where OFF switches the track off and frees its CPU." },
      { key: "E2", word: "TRACK", says: "Pick a track." },
      { key: "E3", word: "LEVEL", says: "How loud it is, in steps of 0.5 dB." },
    ],
    shift:
      "Hold K1 for the sends. E2 picks where to (another track, D for the delay, R for the reverb) and E3 how much. Every send starts at zero. To copy one track's sound onto another, hold K1 + K3 on the source, pick the target with E2, and hold K1 + K3 again.",
    picture:
      "A row per track: its number, its voice, its loop on the take with a moving head, its pan and its level. The bright bar is a meter of how loud the track is now, so you can balance the four by eye.",
    clips: ["tracks", "tracks_sends"],
  },
  {
    id: "tape",
    name: "TAPE",
    does: "A softcut loop under the whole instrument. It records what four plays, or the input alone.",
    keys: [
      { key: "K2", word: "REC", says: "Record into the loop." },
      { key: "K3", word: "REV", says: "Play it backwards." },
      { key: "E2", word: "RATE", says: "Tape speed. The pitch goes with it." },
      { key: "E3", word: "LOOP", says: "How long the loop is." },
    ],
    shift:
      "Hold K1 for PRE, how much of the old pass survives an overdub, and SOURCE: WET records what four plays, DRY the line input alone.",
    picture:
      "The loop's sound runs past a head between two reels that turn at the tape's speed. The tag beside PLAY or REC names the source, and the page says so when a pass hears nothing.",
    clips: ["tape"],
  },
  {
    id: "filter",
    name: "FILTER",
    does: "Low-pass, high-pass or band-pass on the track, with drive and crush after it.",
    keys: [
      { key: "K2", word: "OPEN", says: "Throw the filter wide open. Tap again to go back." },
      { key: "K3", word: "TYPE", says: "LP, HP or BP. Hold for the picker." },
      { key: "E2", word: "CUTOFF", says: "Sweep the cutoff." },
      { key: "E3", word: "RESO", says: "How hard it rings at the cutoff." },
    ],
    shift: "Hold K1 for DRIVE and CRUSH.",
    picture:
      "The response curve over 100 Hz, 1 kHz and 10 kHz. The letters F 1 2 D R at the top right are the track's path: the filter, the two effect slots, the delay and the reverb. A light runs along it on the beat while the track plays.",
    clips: ["filter"],
  },
  {
    id: "effect",
    name: "EFFECT",
    does: "Two effect slots in a row on each track. Nine types: chorus, flanger, wobble, resonator, ring, echo, pitch, shift and vowel.",
    keys: [
      { key: "K2", word: "ON", says: "Effect on or off." },
      { key: "K3", word: "TYPE", says: "Next type. Hold for the picker: E2 picks the slot and E3 its type." },
      { key: "E2", word: "AMOUNT", says: "How much." },
      { key: "E3", word: "RATE", says: "How fast. On the resonator it is the note, on RING the frequency, on ECHO the time, on PITCH the step, on SHIFT the hertz, on VOWEL the vowel." },
    ],
    shift: "Hold K1 for the second slot's amount and rate. The picture moves to that slot with your hand.",
    picture:
      "Each type is a small machine: a bare wire with the sound on it for OFF, a rope of two copies for chorus, a plate that turns untrue for wobble, a string for the resonator, a twisting ribbon for ring, a hall of frames for echo, a barber pole for shift, a mouth for vowel. The slot you turn gets the large stage, with its two values in numbers under it.",
    clips: ["effect"],
  },
  {
    id: "delay",
    name: "DELAY",
    does: "The shared delay. It hears only the tracks that send to it.",
    keys: [
      { key: "K2", word: "INF", says: "Feedback to the top, so the echoes hang. Tap again to let go." },
      { key: "K3", word: "KILL", says: "Mute the echoes. Hold K3 and turn E2 to send the track into the delay. E3 picks another track. With the delay up and nothing sent, the page says NO SEND - K3+E2." },
      { key: "E2", word: "WET", says: "How loud the echoes are. The first turn up from zero also sends the track in focus at half." },
      { key: "E3", word: "FEEDBACK", says: "How many come back." },
    ],
    shift: "Hold K1 for the time, free or synced to the clock.",
    picture:
      "Each bar is one echo. The gaps are the delay time and the fade is the feedback. The box at the top left is the time. The bottom row is the sends: a bar per track, as long as its send.",
    clips: ["delay"],
  },
  {
    id: "reverb",
    name: "REVERB",
    does: "The shared room. Like the delay, it only hears the tracks that send to it.",
    keys: [
      { key: "K2", word: "WASH", says: "Stretch the decay to nearly forever." },
      { key: "K3", word: "BLOOM", says: "More shimmer. The tail climbs in octaves. Hold K3 and turn E2 to send the track into the reverb. With the reverb up and nothing sent, the page says NO SEND - K3+E2." },
      { key: "E2", word: "WET", says: "How loud the tail is. The first turn up from zero also sends the track in focus at half." },
      { key: "E3", word: "DECAY", says: "How long it rings." },
    ],
    shift: "Hold K1 for SIZE and DAMP.",
    picture:
      "Four rooms, one inside the other and each denser than the one inside it. SIZE is their size, and the box at the top left is the decay. The bottom row is the sends, as on DELAY.",
    clips: ["reverb"],
  },
  {
    id: "mix",
    name: "MASTER",
    does: "The tracks against the tape loop, and the level that leaves the norns. This page was called MIX.",
    keys: [
      { key: "K2", word: "ENG", says: "Only the tracks. Tap again to bring the tape back." },
      { key: "K3", word: "TAPE", says: "Only the tape." },
      { key: "E2", word: "MIX", says: "Fade from the tracks to the tape." },
      { key: "E3", word: "OUT", says: "Output level." },
    ],
    shift:
      "Hold K1 to see the input's two ways out as a picture. E2 is MONITOR, the norns's own path, and E3 is DRY/WET, the input against four's sound.",
    picture:
      "Four rows: IN, the engine, the tape and OUT, each with its level bar. The upright fader between ENG and TAPE is the crossfade: up is the engine, down the tape.",
    clips: ["mix"],
  },
  {
    id: "pads",
    name: "PADS",
    does: "The loop cut into eight slices, for your fingers, a MIDI keyboard or the sequencer.",
    keys: [
      { key: "K2", word: "PAD", says: "Play the slice while you hold." },
      { key: "K3", word: "ROUTE", says: "Let MIDI or a typing keyboard play the slices." },
      { key: "E2", word: "SLICE", says: "Pick a slice." },
      { key: "E3", word: "PITCH", says: "Its pitch." },
    ],
    shift: "Hold K1 for the slice's voice, grains or the plain slice, and its release.",
    picture:
      "Eight tiles, each with the slice it plays. A tile flashes when it is hit and stays lit while it sounds. The box at the top left names the picked pad, and the sequencer's steps run underneath.",
    clips: ["pads"],
  },
  {
    id: "motion",
    name: "MOTION",
    does: "Loop your knob moves, and run eight modulators.",
    keys: [
      { key: "K2", word: "REC", says: "Arm, then go to any page and move knobs. The pass starts at your first move." },
      { key: "K3", word: "PLAY", says: "Play it back as a loop. Held on a modulator, it is the picker of its shape." },
      { key: "E2", word: "LANE", says: "Pick a lane. Turn past the last one for the modulators." },
      { key: "E3", word: "DEPTH", says: "How far it moves." },
    ],
    shift:
      "Hold K1 for the loop's length and the length of a pass: free, or 1, 2, 4 or 8 bars on the clock. With a modulator picked, K1 gives its period and its target.",
    picture:
      "Three rows at a time: the recorded lanes first, then the modulators, grouped by track. One line, the loop's head, crosses the lanes. A modulator's row names its track, its shape and the knob it moves.",
    clips: ["motion"],
  },
  {
    id: "scene",
    name: "SCENE",
    does: "Eight slots that each hold a whole sound, a crossfader between two of them, and the tempo.",
    keys: [
      { key: "K2", word: "RCL", says: "Land the selected slot. Hold to peek, let go to come back." },
      { key: "K3", word: "CAP", says: "Capture the sound into the slot. Hold for the chain picker: scenes that follow each other on the bar." },
      { key: "E2", word: "A", says: "Pick A, the left side: LIVE or any stored slot." },
      { key: "E3", word: "B", says: "Pick B, the right side. RCL and CAP act on it." },
    ],
    shift: "Hold K1 and turn E3 to fade between A and B, either way. K1 and E2 set the tempo.",
    picture:
      "The eight slots and the way back to where you started. A and B stand big at the two ends of the rail, and the handle shows where the sound sits between them. The tempo is at the top left, with the bar under it.",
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
    text: "The take as a tape loop. SPEED and PITCH both work like varispeed, and at pitch 1 you hear the recording bit for bit. On the screen the take is a comb of fine bars that runs through a hairline playhead at its own speed, with a comet behind the head and a line where the loop joins. Track 1 can also erode: every pass rewrites the loop a little darker and quieter, the bars lose flecks, until you press HEAL.",
    clips: ["voice_play"],
  },
  {
    id: "m-grain",
    name: "GRAIN",
    text: "Short slices of the take in stereo pairs, sprayed around the play head: on the screen they leave the head and settle in lanes across the stereo field. The timing goes from a steady pulse to pure chance. E2 is the grain size, E3 the density, and with the plugin the cloud holds up to 48 pairs. Three randoms sit in the picker: a chance that a grain plays backwards, a scale that the pitch spread snaps to, and a random level for each grain.",
    clips: ["voice_grain"],
  },
  {
    id: "m-live",
    name: "LIVE",
    text: "GRAIN with the line input as its source, so it needs no take. Hold K3, turn to GRAIN, and turn the SRC row to LIVE with E2. The track writes the input round its loop, and the grains read behind the write head: E3 sets how far behind, by hand or in beats on the clock. Feedback sends the grains back into the loop. K2 is LOCK: nothing more is written, and what the loop holds is now a take that every voice can play. On the screen the loop has two straight runs and two round ends, bright where the input was just written, and the grains fly into its middle behind the flag.",
    clips: ["voice_live"],
  },
  {
    id: "m-warp",
    name: "WARP",
    text: "Change the speed, keep the pitch. Every new grain starts where the last one would have carried on, so the waves meet in phase and nothing flutters. On the screen the windows are bells that play an even step apart, and ticks above show where each one reads: crowded when slow, apart when fast. E2 sets the window, and speed and pitch sit under K1.",
    clips: ["voice_warp"],
  },
  {
    id: "m-pv",
    name: "PV",
    text: "A phase vocoder: the take as a spectrum, played back at any speed. On the screen the spectrum changes as the head moves, and PITCH slides it along over a ghost of where it was. Stop the head and the sound freezes into a drone that you can still pitch around.",
    clips: ["voice_pv"],
  },
  {
    id: "m-cloud",
    name: "CLOUD",
    text: "CLOUD is Mutable Instruments Clouds, for washes and smears. On the screen it is puffs of light that swell, drift and fade on a matrix of dots. E2 and E3 are size and density, and K1 gives you speed and pitch.",
    clips: ["voice_cloud"],
  },
];

/** The machines that play on their own while your hands are busy. */
export const AUTOMATA: Machine[] = [
  {
    id: "m-seq",
    name: "SEQUENCER",
    text: "Plays the eight pads on the norns clock, up, down, back and forth or at random. Step chance drops hits and step gate shortens them. It lives in PARAMS, and SEQ shows in the header while it runs. Map sequencer run to a footswitch.",
    clips: ["pads"],
  },
  {
    id: "m-lfo",
    name: "MODULATORS",
    text: "Eight of them, each on any track. A modulator swings the sound around where you left the knob, and the knob itself stays put. The shapes are sine, triangle, square, ramp, random, ENV and PRESS, the pressure of a MIDI keyboard (not yet tried with one). ENV follows the input or one of the tracks, so a kick on track 1 can duck track 2.",
    clips: ["motion"],
  },
  {
    id: "m-motion",
    name: "MOTION",
    text: "Records what your hands do to the knobs and plays it back as a loop. Arm it from any page with a double tap of K1 (not yet tried on the device). With a pass length in bars it closes itself and stays on the clock.",
    clips: ["motion"],
  },
  {
    id: "m-chain",
    name: "CHAIN",
    text: "Scenes that follow each other. After a scene lands, four counts a number of bars, then moves to the next filled slot, to a random one, or lands the same scene again, with a chance you set. A MIDI Program Change can recall the eight slots too, once program change is on in PARAMS (not yet tried with gear).",
    clips: ["scene"],
  },
  {
    id: "m-orbit",
    name: "ORBIT",
    text: "Wanders between your stored scenes by itself. It picks one, drifts part of the way there, rests, and picks another. Start it with orbit run in PARAMS, where its drift and reach live too.",
    clips: ["scene"],
  },
  {
    id: "m-autosample",
    name: "AUTOSAMPLE",
    text: "Turns other gear into a multisample. four plays every note of a range out of a MIDI port, records what comes back on the input into one take, and cuts each note on its attack. A MIDI keyboard then plays the take, each key from the nearest sampled note. Start it in PARAMS and the pass shows on TAKE: the note that plays, and a line that grows to the end. Before the first note four listens to the input's own noise, so a quiet instrument still counts, and an input that is turned off stops the pass before it starts. Each pass then saves itself in a folder of its own under dust/audio/four: a file for each note, the whole take, and its notes and cuts, in 16 bit, 24 bit or 32 bit float. Load that take into a track later and the keyboard plays it as a multisample again. Not yet tried with gear.",
    clips: ["take", "pads"],
  },
];

// ---- the ideas behind it -------------------------------------------------
export type Idea = { id: string; title: string; text: string; sketch: string };

export const IDEAS: Idea[] = [
  {
    id: "i-grains",
    title: "Granular clouds",
    sketch: "grains",
    text: "GRAIN plays lots of short slices of the take at once, each faded in and out by a Hann window. A left and a right grain always start together, so the stereo image survives. Their timing slides from a steady pulse to random (Poisson) arrivals. The level is scaled by the overlap, density times size, so a thicker cloud gets denser without getting louder. Each grain can also play backwards, land on a scale or take a random level, and the cloud keeps its loudness.",
  },
  {
    id: "i-wsola",
    title: "Time stretch by WSOLA",
    sketch: "wsola",
    text: "Stretch a sound by laying grains over each other and the waves rarely line up. You hear it as a flutter at the grain rate. WSOLA fixes that. Before WARP places a grain, it looks at where the previous grain would naturally carry on. If that spot is within 10 ms of the head, the new grain starts right there. If not, WARP searches 10 ms either side of the head for the best match by cross-correlation. At speed 1 every grain continues the last one, and out comes the take.",
  },
  {
    id: "i-pv",
    title: "A phase vocoder with locked phases",
    sketch: "pv",
    text: "PV cuts the take into frames of 2048 samples, a new one every 512, and plays their spectra back at any speed. The hard part is phase. Move every bin's phase on its own and the bins of one note drift apart into that hollow, phasey stretch sound. Here only the peaks carry their phase forward, and the bins around each peak keep their offset from it (Laroche and Dolson, 1999), so a note stays one note. A sudden jump in level resets the phases, so an attack comes through as it was played.",
  },
  {
    id: "i-sinc",
    title: "Windowed sinc resampling",
    sketch: "sinc",
    text: "A pitch change means reading the take between its samples. Instead of a cubic guess, four reads with a sinc kernel under a Kaiser window, 16 taps wide. Above pitch 1 the kernel grows to 32 taps and its cutoff drops with the ratio, so up to pitch 2 the top of the sound does not fold back down as aliasing. At pitch 1 every read lands on a whole sample and you get the take bit for bit.",
  },
  {
    id: "i-bbd",
    title: "A bucket brigade delay",
    sketch: "bbd",
    text: "An analog delay chip is a row of capacitors that hand a charge along, one step per clock tick. four models one. TIME changes the clock, so turning it bends the echoes in pitch the way tape does. A long delay needs a slow clock, and a slow clock carries less treble, so long echoes come back darker. That is Nyquist, the same as in the hardware.",
  },
  {
    id: "i-room",
    title: "A room from eight delay lines",
    sketch: "room",
    text: "The reverb is a feedback delay network: eight delay lines that feed each other through a Householder matrix. The matrix loses no energy, and a filter in each line takes a little away on every trip, the way air and soft walls do. SIZE sets the room and DAMP darkens it. BLOOM's shimmer sends the tail around again an octave up.",
  },
  {
    id: "i-ladder",
    title: "A diode ladder filter",
    sketch: "ladder",
    text: "FILTER is DFM1 from sc3-plugins, a diode ladder model. Its resonance sings up to just short of self-oscillation and stops there. High-pass is the same ladder turned around, and band-pass is the resonant low-pass peak with the lows cut away under it. A change of type crossfades over 20 ms instead of jumping.",
  },
  {
    id: "i-colour",
    title: "Drive and crush",
    sketch: "colour",
    text: "Drive pushes the track into a tanh curve, the soft clip of an overdriven amp. tanh is slow on a Pi, so four carries its own copy that matches it to within two parts in ten million at about ten times the speed. Crush holds each sample for longer and rounds it to fewer bits, down to a 32nd of the sample rate and 4 bits at the top of the knob, for aliasing on purpose.",
  },
  {
    id: "i-lanes",
    title: "Only what you hear runs",
    sketch: "lanes",
    text: "Each track's filter, colour and effects are small synths in a lane, and a part only exists while you can hear it. An effect that is off is not running. Neither is the colour stage while drive and crush sit at zero, or the filter family you are not using. When lanes went in, four PLAY tracks dropped from 36% of the audio thread to 25%. The delay and the reverb leave too, a moment after their level reaches zero.",
  },
];
