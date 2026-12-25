import type { GameState } from "@tc/core";

export const BASE_ID = "base";
export const WIFE = "wife";
export const HUSBAND = "husband";

export interface Heroine {
  /** the heroine card she was made from (builder): her look in the pictures; none = the default cast */
  card?: import("./systems/card").HeroineCard;
  // fast state, 0..100
  energy: number;
  mood: number;
  arousal: number;
  drunk: number;
  // character, 0..100, changes slowly
  // the five built-in ones by name; any trait of traits.yaml by id (a trait added after a save was made: traitOf gives its default)
  traits: { openness: number; confidence: number; fidelity: number; honesty: number; libido: number } & Record<string, number>;
  // body, per zone, 0..100: `stretch` is what she takes today, `perm` what is hers for good (absent in old saves: see permOf), `peak` the highest ever
  body: Record<Zone, { stretch: number; peak: number; perm?: number }>;
  seenSize?: number; // cm: the biggest she has seen or had (her bar)
  tookToday?: { day: number; vagina?: number; anus?: number }; // the biggest that went in today, by place: the same size is not a new try an hour later
  awedSize?: number; // the biggest man she has stood and stared at (herplay.ts: the first look)
  lastBig?: { day: number; size: number }; // the last time someone (or something) bigger than her husband was in her
  wantSize?: number; // cm: a size she tried and could not take - what she is working toward
  skills: Record<string, number>; // act id -> 0..100
  frustration: number; // 0..100, nights that left her wanting pile up here
  satisfied: number; // 0..100, "just had her fill", cools down
  sizeTaste: number; // 0..100, how much size matters to her
  orgasms: number;
  marriage: { desire: number; resent: number; trust?: number }; // what she feels for her husband, 0..100
  outfit: string;
  bare?: Bare; // what she has taken off, on top of the outfit
  /** What is on her and in her, by place: minutes it still shows. */
  cum?: Record<string, number>;
  /** For each mark: true while it is only her husband's. */
  cumHis?: Record<string, boolean>;
  sore?: Record<string, number>; // soreness by zone, 0..100
  looseAt?: { level: number; day: number }; // when it was last said how little she feels of her husband, and which line
  spent?: number; // how much of today her body has already given, 0..100: every intimate act adds to it, the night takes it off
  /** How she looks after something: flushed, sweat, hair, clothes - minutes left. */
  after?: Record<string, number>;
  panties?: "on" | "aside" | "off";
  skirtUp?: boolean;
  name?: string; // what she is called
  prefs?: Record<string, number>; // tastes set at the start, 0..100 each
  feel?: Partial<Record<import("./content/schema").Emotion, number>>; // feelings, 0..100 each; absent = none
  attrs?: Record<"charm" | "wit" | "stamina" | "composure", number>; // what she is made of, 0..100
  why?: Record<string, { r: string; a: number }[]>; // the last reasons each fast stat moved
  snap?: { day: number; traits: Record<string, number> }; // her character a week ago, to show where it is going
  annoyHim?: number; // 0..100: how much she has had of him today
  annoyance?: number; // 0..100: how much she has had of being asked and pawed at today
  tastes: { acts: Record<string, number>; types: Record<string, number> }; // what she has come to like
  latents: Record<string, true>; // hidden sides she has; absent = she does not have it
}

export type Directive = "reserved" | "natural" | "friendly";

export type Zone = "vagina" | "anus" | "mouth";
export type Mode = "hidden" | "open"; // NTR: she hides it; NTS: he knows

export interface Husband {
  size: number; // cm
  stamina: number;
  minutes: number; // how long he lasts
  style: "naive" | "jealous" | "encouraging";
  stretch: number; // 0..100, his own: what she has got him used to
  cumOn?: number; // minutes his own still shows on him
  fitness?: number; // 0..100, what the gym has done for him
  energy?: number; // 0..100
  mood?: number; // 0..100
  arousal?: number; // 0..100
  napped?: string; washed?: string; // "day:phase" he last washed
  caged?: { day: number; asked?: number };
  ruinedTurn?: number; // the move she ruined it for him on
  wetSecret?: number; // the day of a wet dream she slept through: his to tell or to keep // the cage is on since this day; the day he last asked to have it off
  confidence?: number; // 0..100, how sure of himself he is in bed; absent = the starting value
  dry?: number; // nights in a row without his own release
  wetDay?: number; // [24.12] the day he woke from a wet dream
  spentDay?: number; // the day he came from a touch alone: nothing more from him that day
  trance?: number; // [13.12] how deep her hypnosis goes with him (0..play.yaml hypno.max): each session with the pendulum one deeper
  dilator?: number; // [13.12] sessions of her dilator course he has had (play.yaml dilators)
  sprayDay?: number; // the day he used the delay spray: he lasts longer until the morning
  pumped?: { day: number; cm: number }; // the pump: this much more of him until the morning (already added to size)
  pumpSeen?: number; // the day she last had something to say about the pump
  tiedDay?: number;
  tied?: { since: number; until: number; nextAt: number; visits: number; lastLine?: string; lastThought?: number; ends?: number; askedAt?: number; room?: string; guests?: number; scene?: string; with?: string; sceneAt?: number }; // tied to the bed (tied.ts), on the never-back clock (day * 1440 + minute): since when, until when, when she next comes up
  uncagedDay?: number; // the day the cage came off: that day a touch is enough
}

export interface PatronMemory {
  visits: number;
  lastDay: number;
  served: number;
  tipsTotal: number;
  affinity: number; // what she thinks of him, -100..100
  interest: number; // how much he wants her, 0..100
  tier: number; // how far she has gone with him on the ladder, -1 = nothing yet
  acts: Record<string, number>; // act id -> times
  refusals: number;
  hasNumber: boolean; // they exchanged numbers
  stance?: "free" | "polite" | "away"; // what her husband said about him
  sizeKnown: boolean; // she has seen what he has
  awed?: number; // a man far bigger than her husband: 1 = she has had her first look at it, 2 = she has measured it too (herplay.ts)
  noFit?: { day: number; stage: number }; // the day a try to take him failed, and the step her body stood on
  orgasms: number; // times he made her come
}

export interface Patron {
  id: string;
  type: string;
  name: number; // index into content.names
  age: number;
  build: string;
  size: number; // cm
  stamina: number;
  traits: { persistence: number; charm: number; honesty: number; jealousy: number; generosity: number };
  approach: "court" | "drink" | "pay" | "push";
  aim?: "food" | "her"; // why he came the first time: supper, or what is said about the place
  regular: boolean;
  lender?: boolean; // the man the cafe owes money to
  rich?: boolean; // a man with a fat wallet: rare, pays for everything, and three times what anyone else would
  likes?: string[]; // acts he steers toward when he gets the chance
  memory: PatronMemory;
}

export type Bare = "none" | "top" | "bottom" | "all";

export interface Visit {
  sawBare?: Bare; // how undressed he has already seen her tonight
  cumOn?: number; // minutes it still shows on him after he has finished
  drunk?: number; // 0..100, how much he has had tonight
  heat?: number; // 0..100, how worked up he is
  patron: string;
  away?: { to: string; until: number }; // he has stepped out of the hall for a few minutes
  at?: string; // where he sits, when it is not the hall: the back room with his company, the sauna, his room upstairs
  atUntil?: number; // until when he stays there (then back to the hall); a company member stays for good
  group?: boolean; // one of the company in the back room: served by the round, not table by table
  out?: number; // a lodger who has gone out of the building: back at this minute (not on the map until then)
  stay: number; // ticks left
  served: number;
  waited: number; // ticks he has been waiting for an order
  sinceOrder: number; // ticks since his last order
  busy?: boolean; // he is with her right now (her partner or one of the men of a group): no orders from him
  tier: number; // how far he got tonight, -1 = nothing yet
  blocked: boolean; // he stopped trying for tonight
  pressure: number; // times he insisted after a "no"
  retry: string | null; // act he is going to ask for again
  rounds: number; // times he has finished tonight
  waitUntil?: number; // [24.12] tick before which nothing new starts with him: the husband said "not yet" about this man
  cooldownUntil?: number; // minute before which he does not try to take her aside again
  pushed?: boolean; // the husband nudged her toward him tonight
  crossed?: number; // times he would not take a no tonight
  dealt?: boolean; // he has already been to the husband about her tonight
  went?: Record<string, number>; // the minute of his last errand of each kind (toilet, bar, a call): not the same one again at once
  roomOrders?: number; // orders a lodger has had brought up to his room tonight
}

/** The two of them in bed, turn by turn. */
export interface BedScene {
  act: string;
  his: number; // 0..100
  hers: number; // 0..100
  came: number; // times she has come in this scene
  turns: number;
  top: boolean; // her top is open
  skirt: boolean; // her skirt is pushed up
  pleasure: number; // what the current act gives her, 0..100
  bored: number; // grows while what they do gives her too little
  asks: string | null; // what she has asked for instead: an act id, or "finish"
  ignored: number; // times he went on without answering her
  himToy?: string; // the toy she is using on him tonight, once he begged for a bigger one
  warned?: "soft" | "early"; // he feels it going wrong: one move to do something about it (base/bed-save)
  demanded?: boolean; // with the cage on she has already said what she wants instead
  saved?: boolean; // he got through that moment: it does not come again this time
  out: boolean; // she has checked out: she lies there and waits for it to be over
  byHand: boolean; // he is finishing himself
  looseSaid: boolean; dry?: boolean; aside?: number; loosePrev?: { level: number; day: number } | null;
  soft?: boolean; // he is done; she keeps him at it with what needs nothing of him
  lead?: boolean; // she runs the scene
  heldSaid?: boolean;
  switched?: number;
  tried?: string[]; hisTurn?: boolean; // what she has already had them do in this scene while leading
  panties?: "on" | "aside" | "off";
  naked?: boolean;
}

export type Verdict = "eager" | "hesitant" | "refuse";

/** Something is happening between her and a guest right now. The scene is derived from it. */
export interface Encounter {
  warm?: Partial<Record<Zone, number>>; // what was done to a place earlier in this scene: makes a bigger size likelier to go in
  took?: string; // how the last try to take his size went: took / partial / failed / never (for the screen)
  patron: string;
  act: string;
  loc: string;
  verdict: Verdict;
  startTick: number; // minute of the shift it began
  actTick: number; // minute the current act began
  nextTry: number; // minute he next tries to move it on
  his: number; // 0..100, only moves in intimate acts
  hers: number; // 0..100
  hisRate: number; // per minute
  pleasure: number; // what the current act gives her, 0..100
  came: number; // times she came in this one
  finished?: boolean; // he came at least once in this one
  heard?: boolean; // the husband has had his ear to the door of this one
  owed?: number; // what he means to leave her when it is over
  refusals: number; // changes she said no to
  paid: boolean; // his offer of money is already on the table
  bored?: number; // attempts in a row that gave her too little
  joined?: string; // her husband joined in: how
  joinUntil?: number; // minute until which the picture is the three of them
  men?: { patron: string; slot: string; act: string }[]; // other men who joined in
  crowd?: string[]; // men who have come over to watch
  crowdSince?: Record<string, number>; // minute each of them came over
  reacted?: number; // minute of the last line about the room
  invited?: string[]; // men her husband already waved over
  lastLine?: number;
}

/** Kept for the debug panel: why she answered the way she did. */
export interface ProposalRecord {
  vetoed?: boolean; // [24.12] she asked him first and he said no (or "later"): it did not happen
  day: number;
  tick: number;
  patron: string;
  act: string;
  loc: string;
  verdict: Verdict;
  seen: boolean; // the husband was close enough to notice
  rolled?: number; // chance of a yes when she hesitated (absent when there was no roll)
  total: number;
  rows: { id: string; labelKey: string; value: number }[];
}

export interface Shift {
  early?: number; // minutes the doors opened before the usual hour
  tick: number;
  doors?: boolean; // shut to new guests
  closed?: boolean; // he called it a night before the hour
  visits: Visit[];
  income: number;
  tips: number;
  served: number;
  arriveAcc?: number; arriveNext?: number; turnedAway: number;
  moment: { patron: string; act: string; until: number; loc?: string } | null; // last light act of this tick
  interrupt: boolean; // something worth stopping "wait until" for has happened
  herMoves?: number; // times she started something with a guest herself tonight
  wifeFreeAt?: number; // minute she is done with the order in her hands
  restUntil?: number; // minute before which nobody takes her off the floor
  bodySaid?: number; // minute she last said it is her body that says no (worn, tired, sore): not again for a while
  upstairs?: boolean; // he already took her away from the floor tonight
  stockWarned: boolean;
  stolen?: number; // taken from the unwatched till tonight
  fin?: { patron: string; place: string; act: string; loc: string; until: number; men?: number; lock?: boolean; turn?: number }; // turn: the move it happened on (it stays a few moves, glance.ENDING_MOVES) // how the last one ended, while it still shows
  lastCrowd?: { crowd: string[]; men: { patron: string; slot: string; act: string }[] }; // who was around the encounter that is running
  cleanUntil?: number; // minute she is done cleaning herself up
  marksSeen?: boolean;
  meet?: { patron: string; to: string; until: number; act: string }; // she went after a guest who stepped out
  show?: { type: string; until: number; patron?: string; turn?: number }; // a short thing on the floor that is the picture for a few minutes
  marksGuests?: boolean;
  dry?: number; // ten-minute steps he has been on his feet with nothing left
  collapse?: boolean; // ...long enough: he drops at the next step of whatever he is doing (shift.ts: sleepItOff)
  asleepHim?: boolean; // he is out cold upstairs: the evening goes on without him
  quietUntil?: number; // she went up to lie down: the minute she is back
  attend?: { loc: string; until: number; why: string; patron?: string; asked?: boolean }; // she is in another room with the guests there (a round, a drink to the sauna, a look in on a lodger): the hall mode runs there
  evening?: string[]; // what he has already done in town tonight
  awaySince?: number; // he is out in town: the minute he left (0 = he was not back by opening)
  awayUntil?: number; // minute until which she is out of reach (behind the back room door)
  ended?: boolean; // the doors are locked and the night has been set going (once)
  hold?: boolean; // closing time has come and a scene is still going: the evening waits for it (places.ts: ticksDone)
  quietDone?: boolean; // she has already gone up to lie down once tonight
  said?: Record<string, number>; // which variant of an act's line was used last tonight
  noTimeAt?: number; // the minute "no time to tidy up" was last said
  after?: { loc: string; patron: string; until: number }; // the minutes after a hidden scene: she is alone there, putting herself right
  momentsSeen?: string[]; // "patron:moment" that already happened tonight
  groupAt?: number; // minute a company walks in
  group?: { pending?: number; ignored?: number; kind: string; size: number; lead: string; until: number; heat: number; nextTray: number; rounds: number; bill: number; wants?: number; herOut?: number; sauna?: boolean; did?: string; steps?: number; round?: { start: number; at: number; beat: number } }; // the company in the back room; round = she is in there and it has not come to anything yet
  tableSat?: number;
  tableWith?: string[];
}

export interface Ledger {
  day: number;
  income: number;
  tips: number;
  rent: number;
  interest: number;
  supplies: number;
  served: number;
  turnedAway: number;
}

export interface BaseState {
  daysPlayed: number;
  money: number;
  debt: number;
  ownsPlace?: boolean; // they bought the cafe from the landlord: no rent any more
  buyoutTold?: boolean; // the landlord has named his price
  reputation: number; // 0..100
  stock: number; // servings left
  purse: number; // her own money
  purseShare: number; // share of her tips she keeps, 0..1
  purseToday: number;
  heroine: Heroine;
  patrons: Record<string, Patron>;
  nextPatron: number;
  shift: Shift | null;
  encounter: Encounter | null;
  proposals: ProposalRecord[]; // newest last, short history
  husband: Husband;
  retroAsked?: Record<string, number>; // the day she last brought each kind of thing up in the evening
  wantsOutfit?: string; // an outfit she has made up her mind to buy: today she goes to town for it
  wantsToyId?: string; // ...and the very toy, when the morning picked one
  wantsToy?: boolean; // she has made up her mind to buy one (or the next size): today she goes to the shops for it
  heard?: number; // how he has taken what she told him so far, -100..100: scolding teaches her to keep quiet
  mode: Mode;
  kinks?: string[]; // kink switches the player turned off (kinks.yaml ids: directions or items)
  suspicion: number; // 0..100, only matters while hidden
  power: number; // her power over him, 0..100, grows once it is open
  lastThought?: string; // mind.ts think: the last line of her thoughts
  backThought?: number; // the last of her "he was there today" thoughts, so the next is another
  backDay?: { day: number; fidelity: number; power: number; openness: number; said?: boolean }; // [25.12] what his effort won back today (play.yaml back)
  confronted?: number; // [25.12] how many times he has asked and been told "no" (secrecy.yaml confess.perAsk)
  pace?: number; // [25.12] the new-game pace slider, 0..100 (absent or 50 = as tuned)
  traitsMorning?: Record<string, number>; // her traits (and her taste for size) as the day began: the morning scales what the day changed by the pace
  powerMorning?: number; // [24.12] her power as the day began: the morning weighs what the day added (play.yaml pace)
  powerBack?: number; // the day a night of his took a little of it back
  owes?: number; // what he owes her in bed: failures she has counted and not yet collected
  owedDay?: number; // the day the last one was added
  dialDay?: number; // the day her phone last dialled him by accident: once a day is a slip, three times is a signal
  owedNight?: number; // the day he was charged for leaving her wanting: if he sees to her the same night, that one is taken back
  toneSaid?: number; // the highest tone (0..3) the morning after has already shown
  denied: number; // nights in a row he got nothing
  secretKnows: boolean; // he found out and she does not know that he knows
  caught: { patron: string; act: string } | null; // he has just walked in on them and has to choose
  secretActsToday: number;
  night: { scene: string; needLine?: string; refusals?: number; limp?: boolean; otherSaid?: boolean; sceneKey?: string; sceneAt?: number; her?: { kind: string; at: number; said: number }; starts?: string; asked: boolean; asks?: number; up?: { room: string; patron: string; leaveAt: number; stage: number; decideAt?: number; backAt?: number; far?: boolean; act?: string; hours?: number; seen?: boolean; sent?: { tells: string; stays: boolean }; heard?: boolean; knocked?: boolean }; sex: BedScene | null; why?: "need" | "guest" | "punish" | "reward" | "play"; rounds?: number; here?: "here" | "public"; third?: string; invited?: string[]; wants?: boolean; selfAsked?: boolean; counter?: string; kissed?: boolean; minute?: number; herAsleep?: number; woken?: boolean; refused?: string; pressed?: boolean; after?: string; fin?: string; lock?: boolean; rest?: { his: boolean; hers: boolean; act: string; wants?: string; hersAt: number; age?: number }; watch?: { toy?: string; step: number; awake: boolean }; had?: number; noes?: number; smallAt?: number; smallDone?: boolean; himAsleep?: boolean; slept?: number; herCame?: boolean; play?: { at?: number; sure?: boolean; rolled?: boolean; sleepAt?: number; sleepDone?: boolean; drugged?: boolean; drowsy?: boolean; chatAt?: number; chatHold?: boolean; together?: string[]; quiet?: string } } | null; // what is going on in the bedroom tonight (play: her games, herplay.ts)
  phone: import("./systems/phone").PhoneState;
  directive: Directive; // how he asked her to behave tonight
  expect: Record<string, number>; // act id -> what she thinks he allows, -100..100; absent = no idea
  told: { day: number; key: string; params?: Record<string, string | number> }[]; // what he has said or shown, newest last
  day: { left: number; done: string[]; arrivals: number; herOut?: boolean; gigolo?: boolean; outWith?: string; browse?: boolean; busy?: { id: string; left: number; spent?: number }; her?: { task: string; left: number; calls?: boolean }; tripped?: boolean; washed?: boolean; cover?: string; coverSeen?: boolean; metAtShop?: boolean; opening?: boolean } | null; // this afternoon: minutes left, what is done, tonight's extra flow
  clean: number; // 0..100, how the room looks
  owned: string[]; // outfits she has
  toys: string[];
  upgrades: string[];
  billBonus: number; // share added to every bill by upgrades
  viewAll?: boolean; // never saved as true by the game: the screen sets it on its own copy when the player watches everything
  herToys?: string[]; // toys she bought herself, out of her own purse
  soloDay?: number; // the day she last shut herself in with one
  alone?: { do: string; toy?: string; his: number; turns: number; turn: number; room: string; thought?: string }; // he is by himself with his hand or a toy, move by move
  solo?: { at: number; zone: string; started?: number; watched?: boolean; done?: boolean; minutes?: number; said?: number; n?: number; again?: boolean }; // today's session: when in the afternoon (minutes left), and how it goes
  toyTrip?: number; // [24.12] the day of her last trip for a toy, bought or only priced: the next one waits a few days
  lastToy?: { id: string; size: number; zone: string; day: number }; // what she used last, for the picture
  sentUp?: number; // the day he last sent her up to a lodger
  stayedUp?: { day: number; patron: string; act: string; tells: string; own?: boolean }; // she did not come back before morning
  lodgers: Record<string, { patron: string; nights: number }>; // hotel room -> who stays there
  changed: { from: string; by: string | null } | null; // she changed mid-shift: what she wore before and who asked (null = her own idea)
  gossip: number; // 0..100, what the town says about her
  loan: { dueDay: number; paid: boolean; missed: number; visitsLeft: number; forgiven: number }; // the instalment schedule
  kissedAfter?: number; // the minute of the shift she last kissed him straight after another man
  retroDay?: number; // the day she last asked him about a guest
  talkPushed?: number; // [01.12] nights in a row her night (fd_*, she wants him) pushed the evening talk aside: on the third the talk comes first
  openEarly?: { day: number; minutes: number }; // today the doors open this much before the usual hour
  bathDone?: { day: number; list: string[] }; // what they have already done under the water today
  glance?: { type: string; loc: string; who: { id: string; role: string }[]; turn: number; tags?: Record<string, string>; moves?: number; his?: boolean }; // the picture of a small thing that has just happened (see glance.ts)
  details?: { turn: number; list: { id: string; who?: string; tags?: Record<string, string>; secret?: boolean }[] }; // close-ups of what has just happened, for one move (see glance.ts)
  approach: { kind: string; patron?: string; public: boolean; at?: number; act?: string } | null; // she has come to him with something and waits for an answer
  togetherDay?: number; // [24.12] the last day he spent some of the evening with her (tea, a series, "how was your evening")
  retroSaid?: { day: number; say: string; patron?: string }; // [24.12] his answer to what she told him after closing
  // [24.12] the cellar (cellar.ts): shelves and jars, what stands in the bar, what he has learned. key = "base+add"
  cellar?: { shelves: number; barrel?: boolean; bases: string[]; jars: { base: string; add: string; day: number; barrel?: boolean }[]; stock: Record<string, { n: number; stars: number }>; book: Record<string, { stars?: number; days?: number; note?: string; hint?: number }>; pick?: string; signature?: string; sayAt?: number; herDay?: number };
  dishes?: { known: Record<string, number>; day?: number; today?: string; sayAt?: number; herSaid?: string[]; pairSaid?: boolean }; // [24.12] the dish of the day (dishes.ts): recipe -> times cooked
  // [24.12] the quiet people (regulars.ts): how far each story has gone and how he answered; the cat at the back door
  regulars?: { stories: Record<string, { step: number; said?: string }>; ask?: string; lastDay?: number; sayAt?: number };
  cat?: { seen: number; basket?: boolean; bowl?: number; came?: number; name?: string; her?: number; giftAt?: number; place?: number; sayAt?: number };
  chairDay?: number; // [24.12] the day she means to sit him on the chair in the staff room before opening (tied.ts)
  complainedOf?: { day: number; patron: string }; // [24.12] the man she came to her husband about today
  approached: Record<string, number>; // kind -> last day she came with it
  pushedToday: Record<string, number>; // guest -> how hard he pushed her today
  sizeToday?: number; // the biggest guest she has had today, cm
  diary?: { day: number; with: Record<string, Record<string, number>>; seen: Record<string, boolean>; came: number; cameHim?: number }[]; // what happened, by day and by man
  tally?: { acts: Record<string, number>; partners: Record<string, number>; came: number };
  thoughtAt?: number;
  deal?: { patron: string; act: string; price: number; tick: number }; // a guest has come to him with money and waits
  wishes?: string[]; // what he said he wants from her and still stands
  wishStr?: Record<string, number>; // how fresh each of those is, 0..100: said again it is topped up, left alone it fades
  wishRun?: Record<string, { n: number; day: number; times?: number }>; // days running each wish has been said
  perm?: Record<string, "allow" | "forbid">; // single things he allowed or forbade
  ask?: { patron: string; act: string; tick?: number; tone?: string }; // she is asking him before she says yes (tone "reluctant": she does not want it and asks what to do)
  askFree?: string[]; // "day:patron:act" he told her to decide herself about
  askWhy?: { patron: string; act: string }; // he said no and she wants to know why
  asksToday?: number;
  stanceSaid?: string[];
  dared?: string[];
  selfShown?: string[]; // [01.12] what she showed the hall tonight of her own accord (flash, walk_naked)
  daresToday?: number;
  aboutSaid?: number;
  promises?: { kind: string; day: number; due: number; topic?: string }[];
  ignoredHer?: boolean;
  ignoredSaid?: number;
  reachedDay?: number;
  weather?: string;
  lastChatter?: number; // which line of small talk came last
  nightStart?: number; // minute of the day tonight began at (closing time)
  wakeAt?: number; // hour he sleeps till tonight, when it is not the usual one
  slept?: { him: number; her: number }; // hours each of them got last night
  sentWash?: string;
  walkedIn?: number;
  washedWith?: number;
  promised?: number; // day she teased him: she will want him that night
  remarked: string[]; // things she has already said once about her body, his, and other men
  complaint: string | null; // what she has brought up tonight and he has not answered yet
  complainedDay: number;
  wantsBare?: number; // 0..100: how sure she is that he wants her seen without her underwear
  orders: string[]; // single things about her dress he asked for tonight and she agreed to
  ordersAsked: string[];
  memories: { id: string; day: number; key: string; params?: Record<string, string | number>; seen: boolean }[]; // firsts, dated
  talked: string[]; // what he already said or did with her today, repeats included
  items?: Record<string, number>; // things from the pharmacy and the adult shop (play.yaml goods): doses left; a thing that is not used up is 1
  guestCum?: { day: number; patron: string; mouth?: boolean; inside?: boolean }; // the last guest who finished in her mouth or in her, and the day (herplay.ts: what her husband gets of it)
  hole?: { queue: string[]; done: string[]; scene: string; with?: string; his?: "asked" | "done"; hisFirst?: boolean; invited?: boolean; watching?: boolean; mouth?: boolean }; // she is in the last cabin of the cafe toilet (hole.ts): who is waiting, who has been, what is on the picture
  under?: { patron: string; asked?: boolean; until?: number; ticks: number; scene: string; hand?: boolean; last?: number }; // [13.12] he is (or is asked to go) under the table while she sits with a guest (cafeplay.ts)
  underToday?: number;
  hypnoHall?: number; // [13.12] the day she last snapped him hard in the hall
  permitted?: { day: number; patrons: string[] }; // [24.12] the men he said "yes" about today when she came to ask
  sold?: { day: number; patrons: string[] }; // [24.12] the men he took money from today for something of hers
  sundayAsk?: number; // the Sunday she asked to be taken out
  sundayOut?: { day: number; patron?: string; back?: boolean }; // [13.12] she spends this Sunday somewhere else (sunday.ts) // the day she last did it
  plug?: { day: number; buzz: number; came?: boolean; last?: number; thought?: number }; // [13.12] a toy in him for the shift, her remote in her pocket (cafeplay.ts)
  holeToday?: { day: number; n: number }; // how many times she has gone there today
  hugeSaid?: { day: number; list: string[] }; // which lines about a big guest have been said today
  merit?: { why: string; day: number }; // [13.12] what he has earned a reward for: he made her come, served her, a quiet day (herplay.ts)
  rewardDue?: number; // the day she promised a reward for, over breakfast
  playLast?: string[]; // her last games with him, newest last: not the same one every night
  playDay?: number; // the day of her last evening game
  eveSaid?: string[]; // what she has said lately on a quiet evening
  usedHint?: { day: number; kind: string }; // she used him asleep and he slept through it: something is off in the morning
  bag?: { kind: "outfit" | "toy"; id: string }[]; // bought without her: not hers until he gives it to her
  dayTop: { act: string; patron: string; seen: boolean } | null; // the furthest it went with a guest today
  reaction: { patron: string; act: string; reacted: boolean } | null; // something is happening in front of him right now
  outfitAsked: boolean;
  bareTimes?: number; // times she has undressed when asked: it gets easier
  bareRefused?: string; // "day:phase" of her last no: he does not ask again until later
  herLast?: string[]; // the last few acts she chose herself when it was hers to decide: she does not live on one favourite
  chatSaid?: string[]; // the last small-talk lines, so that she does not say the same thing twice in a row
  lookSeen?: number; // the boldest look of hers he has already had his say about (outfit order; 100 = bare)
  lookAsk?: { level: number; outfit: string; bare?: string }; // she has come out bolder than ever and waits for what he says
  lookNo?: number; // the day he sent her to change: not again today
  reactSaid?: { day: number; how: string; act: string; patron: string }; // what he did about a guest today: she comes back to it at night
  nightHint?: { day: number; kind: string }; // what he slept through last night: a dream and a detail in the morning
  herSleepsIn?: number; // minutes she goes on sleeping after he gets up this morning
  lookSaid?: { day: number; how: string }; // for the word she has about it at night
  bareOwn?: boolean; // she came down like that on her own
  today: Ledger;
  history: Ledger[]; // last days, newest last
  /** How she took the last thing asked of her: shown as a card under the scene. Drives nothing. */
  outcome?: { turn: number; day: number; minute: number; how: "wants" | "agrees" | "unsure" | "away" | "upset"; who: string; seen: boolean };
  /** For the inspector: the reasons numbers moved during the last action. Drives nothing. */
  trace?: { turn: number; why: { k: string; r: string; a: number }[] };
}

export const bs = (state: GameState): BaseState => state.mods[BASE_ID] as BaseState;
export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));
export const emptyLedger = (day: number): Ledger => ({
  day,
  income: 0,
  tips: 0,
  rent: 0,
  interest: 0,
  supplies: 0,
  served: 0,
  turnedAway: 0,
});
