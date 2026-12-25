// Shape of the YAML content. The build tool validates files against these schemas,
// the game imports only the inferred types.
import { z } from "zod";

const id = z.string().regex(/^[a-z][a-z0-9_.]*$/, "lowercase id: letters, digits, _ and .");
const range = z.tuple([z.number(), z.number()]).refine(([a, b]) => a <= b, "range must be [min, max]");

export const roomSchema = z
  .object({
    id,
    links: z.array(id),
    tags: z.array(z.string()).default([]),
    sees: z.array(id).default([]), // rooms in plain view from here (the bar looks onto the hall)
    map: z.object({ x: z.number().int(), y: z.number().int(), w: z.number().int().min(1), h: z.number().int().min(1) }),
  })
  .strict();

export const zoneFileSchema = z.object({ zone: id, rooms: z.array(roomSchema).min(1) }).strict();

export const patronTypeSchema = z
  .object({
    id,
    weight: z.number().positive(), // how often this type walks in
    age: range.refine(([min]) => min >= 18, "all characters are adults: age must start at 18+"),
    builds: z.array(z.enum(["slim", "average", "athletic", "heavy"])).min(1),
    size: range, // cm
    stamina: range, // rounds in a row
    traits: z
      .object({ persistence: range, charm: range, honesty: range, jealousy: range, generosity: range })
      .strict(),
    // how he pursues: relative weights
    approach: z.object({ court: z.number().min(0), drink: z.number().min(0), pay: z.number().min(0), push: z.number().min(0) }).strict(),
    onRefusal: z.enum(["backs_off", "insists", "sulks", "leaves"]),
    spend: range, // money per order
  })
  .strict();

export const nameSchema = z.object({ en: z.string().min(1), ru: z.string().min(1) }).strict();

export const balanceSchema = z
  .object({
    start: z.object({ money: z.number(), debt: z.number().min(0), reputation: z.number().min(0).max(100), stock: z.number().int().min(0) }).strict(),
    rentPerDay: z.number().min(0),
    buyout: z.object({ price: z.number().positive(), fromDay: z.number().int(), reputation: z.number() }).strict(),
    rentGrowthPerWeek: z.number().min(0),
    // what she keeps of the tips men leave her: the options offered, the default, and how each sits with her (mood per day)
    purse: z.object({ shares: z.array(z.number().min(0).max(1)).min(1), start: z.number().min(0).max(1), moodAtNone: z.number(), moodAtAll: z.number(), actTipScale: z.number().min(0) }).strict(),
    // things break, and an unwatched till gets robbed
    trouble: z
      .object({
        breakdownChancePerDay: z.number().min(0).max(1),
        breakdownCost: range,
        tillTheftChancePerTick: z.number().min(0).max(1), // while she is in a back room and he cannot see the hall
        tillTheftShare: range, // percent of tonight's takings
      })
      .strict(),
    debtLimit: z.number().min(0), // supplies can be bought on credit until the debt reaches this
    debtInterestPerDay: z.number().min(0), // fraction, 0.01 = 1%
    service: z.object({ served: z.number(), ignored: z.number(), taperFrom: z.number() }).strict(),
    supplies: z.object({ packCost: z.number().positive(), packServings: z.number().int().positive() }).strict(),
    heroine: z.object({ arousalCoolPerTick: z.number().min(0), moodSettlePerTick: z.number().min(0).max(1), soberPerTick: z.number().min(0), ownGlass: z.object({ base: z.number(), bad: z.number(), started: z.number(), drunk: z.number(), upTo: z.number(), badMood: z.number(), annoyed: z.number() }).strict() }).strict(),
    // clock: minute of the day each phase starts at (for the log and the top bar)
    clock: z.object({ prep: z.number().int(), night: z.number().int(), summary: z.number().int() }).strict(),
    loan: z.object({ everyDays: z.number().int().positive(), firstDueDay: z.number().int().positive(), share: z.number(), min: z.number(), lateFee: z.number(), visitsAfterMiss: z.number().int(), forgivePerTier: z.number(), consent: z.number(), suspicion: z.number(), lender: z.object({ size: z.number(), persistence: z.number(), generosity: z.number(), interest: z.number(), arrivesAtTick: z.number().int() }).strict() }).strict(),
    rich: z.object({ fromDay: z.number().int(), chance: z.number().min(0).max(1), generosity: z.number(), interest: z.number(), offer: z.number(), bill: z.number() }).strict(),
    hotel: z.object({ roomPrice: z.number(), takeChance: z.number().min(0).max(1), returningChance: z.number().min(0).max(1), nights: z.tuple([z.number().int().positive(), z.number().int().positive()]), comesDownAtTick: z.number().int(), life: z.object({ upChance: z.number(), upMinutes: z.tuple([z.number().int(), z.number().int()]), outChance: z.number(), outMinutes: z.tuple([z.number().int(), z.number().int()]), askChance: z.number(), askMinutes: z.tuple([z.number().int(), z.number().int()]) }).strict(), nightVisitTier: z.number().int(), roomOrders: z.number().int(), morningChance: z.number().min(0).max(1), towels: z.object({ stayChance: z.number().min(0).max(1), stayOpenness: z.number(), staySuspicion: z.number(), bellAfter: z.tuple([z.number().int(), z.number().int()]), decideAfter: z.number().int(), heardSuspicion: z.number(), knockSuspicion: z.number(), interest: z.number(), chance: z.number().min(0).max(1), maxTier: z.number().int(), hoursAffinity: z.number(), hoursChance: z.number().min(0).max(1), hoursEnergy: z.number(), hoursSuspicion: z.number(), hoursPower: z.number() }).strict() }).strict(),
    shift: z
      .object({
        openNowFrom: z.number().int().min(0).max(23), awayLastMinutes: z.number().int().min(0), returnByService: z.tuple([z.number(), z.number()]), attend: z.object({ linger: z.tuple([z.number(), z.number()]), perAffinity: z.number() }).strict(), opensAt: z.number().int().min(0).max(23), // hour
        hours: z.number().positive(),
        minutesPerTick: z.number().int().positive(),
        seats: z.number().int().positive(),
        closingGrace: z.number().int().min(0),
        lastArrivalBefore: z.number().int().min(0),
        billFactorFull: z.number().min(0),
        work: z.object({ minutes: z.array(z.number().int().positive()), takeAfter: z.number(), cleanPerMinute: z.number(), energyPerHour: z.number(), choreEvery: z.number().int().positive(), chores: z.number().int().positive() }).strict(),
        arrivalGap: z.tuple([z.number(), z.number()]), atOnce: z.tuple([z.number(), z.number()]), arrivalsPerHour: z.number().min(0), // expected new guests per hour, before the flow share
        flow: z.tuple([z.number(), z.number(), z.number()]), // share of it at service 0, 50, 100
        stayMinutes: range,
        billFactor: z.number().positive(),
        orderEveryMinutes: z.number().positive(), // a guest wants a new order this often
        maxWaitMinutes: z.number().positive(), // he walks out after waiting this long
        energyPerServe: z.number().min(0),
        regularAfterVisits: z.number().int().positive(),
        returnChance: z.number().min(0).max(1), // chance that an arriving guest has been here before
        // where the husband spends the evening changes what the cafe earns
        serveMinutes: z.number().int().positive(), // how long one order keeps her busy
        husbandServeMinutes: z.number().int().positive(), // his own time when he takes a table himself
        husbandInKitchenBill: z.number().min(0), // share added to every bill while he cooks
        husbandAtBarTip: z.number().min(0), // share added to tips while he pours
      })
      .strict(),
  })
  .strict();

export const actSchema = z
  .object({
    id,
    tier: z.number().int().min(0),
    base: z.number(),
    scene: id,
    place: z.enum(["public", "private"]),
    effects: z.object({ arousal: z.number(), mood: z.number(), energy: z.number(), interest: z.number(), affinity: z.number() }).strict(),
    minutes: z.number().int().min(0), // how long it takes; 0 = happens in passing
    tip: z.number().min(0),
    zones: z.array(z.enum(["mouth", "vagina", "anus", "hands"])),
    lines: z.boolean().optional(), // has its own lines for the start and for the turns (log.act.<id>.*)
    at: z.array(z.string()).optional(), // only in these rooms (a massage in the sauna is not a thing in the hall)
    only: z.enum(["husband"]).optional(), // an act that only happens in the marriage bed
    motives: z.array(z.enum(["affection", "giving", "power"])).optional(), // why she does it, when her own body is not the point
  })
  .strict();

export const POSES = ["stand", "sit", "kneel", "kneel_sit", "lie_back", "lie_open", "lie_front", "lie_side", "bend", "all_fours", "straddle", "squat"] as const;
const limbSchema = z.union([z.tuple([z.number(), z.number()]), z.object({ to: z.union([z.string(), z.tuple([z.number(), z.number()])]), dx: z.number().optional(), dy: z.number().optional(), bend: z.union([z.literal(1), z.literal(-1)]).optional() }).strict()]);
const propSchema = z.object({ len: z.number().optional(), angle: z.number().optional(), to: z.string().optional(), dx: z.number().optional(), dy: z.number().optional(), hand: z.enum(["R", "L"]).optional(), from: z.string().optional(), curve: z.number().optional(), then: z.string().optional() }).strict();
export const sceneSchema = z
  .object({
    id,
    /** Never shown as one whole picture, even if the pack has it: always her portrait + a close-up per man (scenes that do not come out whole). */
    split: z.boolean().optional(),
    figures: z
      .array(
        z
          .object({
            role: z.string(), pose: z.enum(POSES), x: z.number(), y: z.number().default(0), flip: z.boolean().default(false),
            side: z.number().optional(), // 3D only: how far the figure stands off the plane of the side view, toward the viewer (+) or away (-)
            scale: z.number().optional(), torso: z.number().optional(), head: z.number().optional(),
            armR: limbSchema.optional(), armL: limbSchema.optional(), legR: limbSchema.optional(), legL: limbSchema.optional(),
            penis: z.union([z.boolean(), propSchema]).optional(), toy: propSchema.optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

export const consentSchema = z
  .object({
    eagerAt: z.number(), // total >= this: she is glad to
    hesitantAt: z.number(), // total >= this: she agrees, reluctantly; below: refusal
    hesitantYesAtZero: z.number().min(0).max(1), // chance she says yes at the very bottom of the hesitant zone; 1 at its top
    inPlainSight: z.number(), // intimate acts on the cafe floor instead of a back room
    // what she thinks her husband allows (-100 = he made clear he does not want it, +100 = he said yes)
    expect: z
      .object({
        unknown: z.number(), // where an act she has no idea about sits on that scale
        ignoreGain: z.number(), // he watched and said nothing
        ignoreCap: z.number(), // silence alone never makes her sure
        approve: z.number(), // he told her he does not mind
        forbid: z.number(), // he stepped in
        forbidHigher: z.number(), // ...which also tells her about everything beyond it
        friendly: z.number(), // "be nice to the guests", for the light acts
        reserved: z.number(), // "keep your distance", for everything
        behindBack: z.number(), // weight of a believed "no" when he is not looking (times how honest she is)
        permission: z.number(), // bonus of a believed "yes" anywhere
      })
      .strict(),
    guest: z
      .object({
        drunkPerTick: z.number(), boldDrunk: z.number(), boldHeat: z.number(), boldBonus: z.number(), deafDrunk: z.number(), deafChance: z.number(), sloppyFrom: z.number(), sloppy: z.number(),
        heatPerInterest: z.number(), heatBare: z.number(), heatTouched: z.number(), heatCool: z.number(), heatAsks: z.number(), heatFinish: z.number(), heatAfter: z.number(),
        rewardAffinity: z.number(), rewardPaid: z.number(), rewardRough: z.number(), rewardEnough: z.number(), rewardBetter: z.number(), boredLimit: z.number(),
        her: z.object({ perShift: z.number(), arousalFrom: z.number(), perArousal: z.number(), perFrustration: z.number(), perDrunk: z.number(), perResent: z.number(), trait: z.number(), urgeFrom: z.number(), chancePerMinute: z.number(), maxChance: z.number(), pullFrom: z.number(), traitPull: z.number(), margin: z.number(), interest: z.number() }).strict(),
      })
      .strict(),
    scene: z
      .object({
        roomAsks: z.number(), tryEvery: z.tuple([z.number().int().positive(), z.number().int().positive()]),
        goingBonus: z.number(),
        maxMinutes: z.number().int().positive(),
        maxMinutesRoom: z.number().int().positive(),
        paidDone: z.number().min(0),
        paidCut: z.number().min(0),
        restMinutes: z.number().int().min(0),
        patronCooldown: z.number().int().min(0),
        skipMargin: z.number(),
        herRate: z.number(), herPerExtraMan: z.number(), herSatedDivisor: z.number(), herWithHim: z.number(),
        stayLimit: z.number().int().positive(),
        bodyWhyEvery: z.number().int().min(0), wornPause: z.number(),
        wornAsks: z.number().min(0).max(1),
        endBelow: z.number(),
        continueChance: z.number().min(0).max(1),
        likeChance: z.number().min(0).max(1),
        topChance: z.number().min(0).max(1),
        pushed: z.number(),
        pushedTooFar: z.number(),
        fedUpAfter: z.number().int(),
        fedUpPer: z.number(),
        fedUpMax: z.number(),
        leaveSuspicion: z.number(),
      })
      .strict(),
    proposalsPerTick: z.number().int().positive(),
    askChancePerHour: z.number().min(0), // base chance that a guest makes a move within an hour
    askChancePerInterest: z.number().min(0), // added per point of his interest
    // row weights
    arousal: z.number(),
    arousalCap: z.number(),
    drunk: z.number(),
    mood: z.number(),
    openness: z.number(),
    fidelity: z.number(),
    libido: z.number(),
    affinity: z.number(),
    charm: z.number(),
    familiar: z.number(), // bonus when she has already done this with him
    jumpPerTier: z.number(), // penalty per tier skipped on the ladder with him
    witnesses: z.number(),
    husbandWatching: z.number(),
    companyPerMan: z.number(),
    moneyCap: z.number(),
    alcohol: z.object({ selfFrom: z.number(), selfPer: z.number(), buyerUpTo: z.number(), anyoneBuys: z.number(), othersFrom: z.number(), othersUpTo: z.number(), othersChance: z.number() }).strict(),
    away: z.object({ base: z.number(), perHour: z.number(), max: z.number(), honesty: z.number() }).strict(),
    money: z.number(),
    pressure: z.number(),
    tired: z.number(),
    tiredPer: z.number(),
    frustrated: z.number(), // per point of piled-up frustration, with guests
    satisfied: z.number(), // she has just had her fill
    size: z.number(), // per cm of his size above what she takes comfortably, intimate acts only
    sizeCap: z.number(),
    pity: z.number(),
    pityMax: z.number(),
    stranger: z.number(),
    strangerBelow: z.number(),
    sizeHusband: z.number(),
    marital: z.number(), // husband only: flat, he is her husband
    maritalBed: z.number(),
    desire: z.number(), // husband only: her desire for him
    resent: z.number(), // husband only: her resentment
    // how fast her character moves when she says yes
    drift: z.object({ openness: z.number(), fidelity: z.number(), confidence: z.number(), husbandSize: z.number(), husbandSizeGap: z.number(), husbandOthers: z.number() }).strict(),
  })
  .strict();

export const nightSchema = z
  .object({
    wantsChance: z.object({ base: z.number(), perLibido: z.number(), perDesireAbove: z.number(), perNightWithout: z.number(), max: z.number() }).strict(),
    maxAsks: z.number().int().min(1), // how many times a night he can reach for her
    againPenalty: z.number().min(0), // taken off her answer for each time he already asked tonight
    withoutPerLibido: z.number().min(0), // frustration she gains per point of libido on a day that brought her no release
    restlessArousal: z.number(), // she cannot sleep above this arousal when the evening left her unsatisfied
    selfChance: z.number().min(0).max(1), // she takes care of herself in the bathroom
    slipOutChance: z.number().min(0).max(1), // she goes to a lover instead, if she has one
    slipOutFidelityBelow: z.number(),
    husbandWakesChance: z.number().min(0).max(1),
    wakesSuspicion: z.number(),
    wants: z.object({ arousal: z.number(), desire: z.number(), energy: z.number(), consent: z.number(), declineDesire: z.number(), declineResent: z.number() }).strict(),
    work: z.number(),
    elsewhere: z.number(),
    public: z.object({ base: z.number(), perClosed: z.number(), exhibitionist: z.number(), gossip: z.number(), heat: z.number(), openness: z.number() }).strict(),
  })
  .strict();

const zoneFit = z.object({ base: z.number().positive(), perStretch: z.number().min(0) }).strict();
export const bodySchema = z
  .object({
    // the size (cm) a zone takes comfortably = base + stretch * perStretch
    fit: z.object({ vagina: zoneFit, anus: zoneFit, mouth: zoneFit }).strict(),
    alone: z
      .object({
        rooms: z.array(z.string()), minutes: z.number().int().positive(), mood: z.number(), joinOpenness: z.number(), joinDesire: z.number(), joinMood: z.number(), steps: z.object({ minutes: z.number().int(), startShare: z.number(), handRate: z.number(), toyRate: z.number(), perStretch: z.number(), faster: z.number(), slower: z.number(), finishFrom: z.number(), caughtPerTurn: z.number(), think: z.object({ plain: z.number(), pathetic: z.number(), femdom: z.number(), netorare: z.number() }).strict() }).strict(), caughtChance: z.number(), confidence: z.number(), hardPower: z.number(), warmDesire: z.number(), warmMaxResent: z.number(),
        hand: z.object({ mood: z.number(), desire: z.number(), moodWarm: z.number(), arousal: z.number() }).strict(),
        toy: z.object({ power: z.number(), powerJoin: z.number(), joinOpenness: z.number(), arousal: z.number(), mood: z.number(), pity: z.number() }).strict(),
      })
      .strict(),
    cage: z.object({ power: z.number(), through: z.array(z.string()), throughRate: z.number(), demandTurns: z.number().int(), demand: z.string(), hers: z.array(z.string()), powerPerDay: z.number(), keepPower: z.number(), keepChance: z.number(), softDays: z.number(), softKeepChance: z.number(), askDesire: z.number(), askFrustration: z.number(), prostateDesire: z.number(), prostateChance: z.number() }).strict(),
    nerve: z
      .object({
        confidence: z.object({ start: z.number(), floor: z.number(), good: z.number(), his: z.number(), soft: z.number(), early: z.number(), mocked: z.number(), comforted: z.number(), wet: z.number(), gym: z.number(), settle: z.number() }).strict(),
        soft: z.object({ base: z.number().min(0), perLostConfidence: z.number().min(0) }).strict(),
        early: z.object({ perDryNight: z.number().min(0), perLostConfidence: z.number().min(0) }).strict(),
        wet: z.object({ base: z.number(), perDryNight: z.number(), max: z.number(), noticed: z.number(), mood: z.number(), moodNoticed: z.number(), herMood: z.number(), pity: z.number(), power: z.number(), tellTrust: z.number(), tellArousal: z.number() }).strict(),
        react: z.object({ hardPower: z.number(), warmDesire: z.number(), warmMaxResent: z.number(), power: z.number() }).strict(),
      })
      .strict(),
    stretchPerCm: z.number().min(0), // stretch gained per cm above the comfortable size
    stretchZone: z.record(z.string(), z.number()), // share of that gain a zone takes; absent = all of it
    recoverPerDay: z.number().min(0),
    permanentShare: z.number().min(0).max(1), // part of the peak stretch that never goes back
    skillGain: z.number().min(0), // per practice, shrinking as the skill grows
    orgasmAt: z.number(), // climax meter needed for her to come
    satisfiedCoolPerTick: z.number().min(0),
    his: z.object({ fitBase: z.number(), fitPerStretch: z.number(), tooBig: z.number(), ruinedRelief: z.number(), wetRelief: z.number(), powerPerPegging: z.number(), peggingHerBase: z.number(), peggingHerPerPower: z.number(), practice: z.number(), fingerSize: z.number(), fistSize: z.number(), rimmingRate: z.number(), power: z.record(z.string(), z.number()), herShare: z.record(z.string(), z.number()), hisShare: z.record(z.string(), z.number()) }).strict(),
    shownCm: z.object({ from: z.number(), factor: z.number() }).strict(),
    sizeClasses: z.tuple([z.number(), z.number(), z.number(), z.number()]),
    toyClasses: z.array(z.number()).min(2),
    stages: z.array(z.number()).min(3),
    take: z
      .object({
        throatOver: z.number(),
        chance: z.array(z.number().min(0).max(1)).min(1), arousal: z.number(), warm: z.number(), warmMax: z.number(), drunk: z.number(), anus: z.number(),
        partial: z.number().min(0).max(1), partialShare: z.number(), mouthDeep: z.number(), mouthShallow: z.number(), share: z.number(), perAct: z.number(), volumeCap: z.number(), keep: z.number().min(0).max(1), fade: z.number().min(0).max(1),
        instead: z.array(id).min(1), fearPerStage: z.number(), tasteSeen: z.number(), tasteHandled: z.number(), bedThought: z.number().min(0).max(1), hiddenSays: z.number().min(0).max(1).optional(), looseEvery: z.number(),
        giant: z.object({ fromDay: z.number(), chance: z.number().min(0).max(1), size: z.tuple([z.number(), z.number()]) }).strict(),
        ladder: z.object({ start: z.number(), perFame: z.number() }).strict(),
      })
      .strict(),
    night: nightSchema,
    // the bedroom scene, turn by turn: both of them have a pleasure meter 0..100
    bed: z
      .object({
        minutesPerTurn: z.number().int().positive(),
        restMinutes: z.number().int().positive(),
        startHis: z.number(),
        hisRate: z.number(), // per turn for a husband who lasts 12 minutes
        hisRateSex: z.number(),
        givingRate: z.number(),
        givingCap: z.number(),
        givingComes: z.number(),
        hersRate: z.number(),
        faster: z.tuple([z.number(), z.number()]), // multipliers [his, hers]
        slower: z.tuple([z.number(), z.number()]),
        talk: z.tuple([z.number(), z.number()]), // flat gains [his, hers]
        kiss: z.tuple([z.number(), z.number()]),
        undress: z.number(), // her gain per piece of clothing, once each
        cumAt: z.number(), // he can let go from here
        herCloseAt: z.number(), // if she is this far when he finishes, it tips her over
        afterOrgasm: z.number(), // her meter after she comes
        looseForHim: z.number().min(0).max(1), // what he still feels in a wife stretched far beyond his size
        looseNoneAt: z.number(),
        selfResent: z.number(),
        counter: z.object({ power: z.number(), confidence: z.number(), sizeTaste: z.number(), maxResent: z.number(), chance: z.number(), peggingPower: z.number() }).strict(),
        looseFullAt: z.number(),
        handRate: z.number(),
        reward: z
          .object({ affection: z.number(), giving: z.number(), power: z.number(), cruel: z.number(), enough: z.number(), limit: z.number(), better: z.number(), lovingDesire: z.number(), lovingOut: z.number().min(0).max(1), dropChance: z.number().min(0).max(1) })
          .strict(),
        after: z.object({ chance: z.number(), perDesire: z.number(), minHers: z.number(), maxResent: z.number(), maxTurns: z.number().int() }).strict(),
        soft: z.object({ whenOut: z.number(), whenLoose: z.number(), perResent: z.number(), belowHis: z.number() }).strict(),
        save: z.object({ earlyAt: z.number(), earlyTurns: z.number().int(), focusBase: z.number(), focusPerConfidence: z.number(), focusHis: z.number(), herArousal: z.number(), slowHis: z.number(), slowHers: z.number(), toldHis: z.number() }).strict(),
        unluckyStart: z.number(),
        deniedStart: z.number(), // added to his start per night he has gone without
        switchBonus: z.number(), // consent bonus for changing what they do once it is going
      })
      .strict(),
    sizeTasteGain: z.number().min(0), // taste for size gained per orgasm with someone bigger than her husband
    husband: z
      .object({
        size: z.number().positive(),
        stamina: z.number().int().positive(),
        minutes: z.number().positive(), // how long he lasts
        style: z.enum(["naive", "jealous", "encouraging"]),
        prematureChance: z.number().min(0).max(1), // any night, on top of everything else
        prematureChancePerDeniedNight: z.number().min(0),
        shorterPerDeniedNight: z.number().min(0), // share of his minutes lost per night he has gone without
        skillHalvesAt: z.number().positive(), // her skill at which he lasts half as long
        tooSoonBelow: z.number(), // minutes: below this he finishes before it starts
        prematureBelow: z.number(), // minutes: below this it is over almost at once
        fakesBelowHonesty: z.number(), // she fakes it when her honesty is below this
        finishesHerselfAtLibido: z.number(),
        foreplay: z.number().min(0), // arousal she gets from him per point of her desire for him
        desire: z.number().min(0).max(100), // her desire for him at the start
        desireGain: z.number().min(0), // how much of a good night with him turns into wanting him more
        resent: z.number().min(0).max(100),
      })
      .strict(),
  })
  .strict();

/** Kink switches (kinks.yaml): directions with items; an item lists what it turns off. */
export const kinkItemSchema = z
  .object({
    id: z.string(),
    acts: z.array(z.string()).optional(),
    finish: z.array(z.string()).optional(),
    ending: z.array(z.enum(["ruined", "snowball", "lick_clean"])).optional(),
    dare: z.array(z.string()).optional(),
    detail: z.array(z.string()).optional(),
    flags: z.array(z.enum(["crowd_join", "cage", "toy_buy", "husband_join", "her_lead"])).optional(),
    play: z.array(z.string()).optional(), // her games and the things that go with them (play.yaml: kinds, goods, "morning_wood", "cage_check", "morning_report", "after")
  })
  .strict();
/** Her games with him and the things from the shops that go with them (play.yaml). */
const playEnd = z.object({ power: z.number().optional(), confidence: z.number().optional(), arousal: z.number().optional(), mood: z.number().optional(), contempt: z.number().optional(), pity: z.number().optional(), comes: z.boolean().optional() }).strict();
const playNeed = z.enum(["guest", "told", "secret", "cameIn", "cameMouth", "cameInside", "toy", "gel", "free", "hard", "loving", "anytoy", "cageable", "tieable", "sauna", "dilators", "hypno", "trance2", "trance3"]);
export const playSchema = z
  .object({
    goods: z.array(z.object({ id: z.string(), shop: z.string(), price: z.number().positive(), doses: z.number().int().min(0), who: z.enum(["him", "her", "both"]) }).strict()),
    use: z
      .object({
        spray: z.object({ startHis: z.number(), noUnlucky: z.boolean() }).strict(),
        pump: z.object({ cm: z.number(), minutes: z.number().int(), power: z.number(), confidence: z.number() }).strict(),
        drops: z.object({ arousal: z.number(), openness: z.number(), shiftChance: z.number(), nightChance: z.number() }).strict(),
        pills: z.object({ power: z.number(), chance: z.number(), drowsyAt: z.number().int(), energy: z.number() }).strict(),
        gel: z.object({ chance: z.number() }).strict(),
        herBuys: z.object({ chance: z.number(), sleeping_pills: z.object({ power: z.number() }).strict(), enhancer_gel: z.object({ power: z.number() }).strict(), arousal_drops: z.object({ openness: z.number() }).strict(), dilator_set: z.object({ power: z.number() }).strict(), hypno_book: z.object({ power: z.number() }).strict() }).strict(),
      })
      .strict(),
    evening: z.object({ from: z.number().int(), to: z.number().int(), chanceBase: z.number(), chancePerPower: z.number(), max: z.number(), again: z.number(), cum: z.number(), cumSecretFidelity: z.number(), remember: z.number().int(), share: z.number(), sharePower: z.number() }).strict(),
    reward: z.object({ power: z.number(), mood: z.number(), chance: z.number(), giftMood: z.number(), giftChance: z.number(), morningChance: z.number(), quietDenied: z.number(), served: z.array(z.string()) }).strict(),
    dilators: z.object({ steps: z.number().int(), stretch: z.number() }).strict(),
    hypno: z.object({ max: z.number().int(), sleepChance: z.number(), hallChance: z.number(), hallArousal: z.number() }).strict(),
    cafe: z.object({
      under: z.object({ power: z.number(), openness: z.number(), chance: z.number(), interest: z.number(), minutes: z.tuple([z.number().int(), z.number().int()]), comesAfter: z.number().int(), herArousal: z.number(), hisArousal: z.number(), handChance: z.number(), handFidelity: z.number(), gain: z.number(), refuseMood: z.number() }).strict(),
      plug: z.object({ power: z.number(), chance: z.number(), buzzChance: z.number(), arousal: z.number(), comesAt: z.number(), comesChance: z.number() }).strict(),
    }).strict(),
    sunday: z.object({
      eventChance: z.number(), weights: z.record(z.string(), z.number()),
      cheat: z.object({ openness: z.number(), fidelityBelow: z.number(), openPower: z.number(), chance: z.number(), leaves: z.number().int(), backAt: z.number().int(), suspicion: z.number(), strangerOpenness: z.number() }).strict(),
      wasted: z.object({ mood: z.number(), resent: z.number() }).strict(), errandsFrom: z.number().int(),
      cinemaPower: z.number(), strangerOpenness: z.number(), guestTier: z.number().int(),
    }).strict(),
    pace: z.object({ perDay: z.number(), over: z.number(), hisNight: z.number() }).strict(),
    back: z.record(z.string(), z.object({ fidelity: z.number().optional(), power: z.number().optional(), openness: z.number().optional() }).strict()),
    phone: z.object({ plain: z.number().int(), cheat: z.number().int(), aloud: z.number().int(), aloudChance: z.number(), tier: z.number() }).strict(),
    kinds: z.array(z.object({ id: z.string(), when: z.enum(["evening", "gel", "sleep", "cum", "reward"]), power: z.number(), weight: z.number(), needs: z.array(playNeed).default([]), touch: z.boolean().optional(), phone: z.boolean().optional(), herComes: z.boolean().optional(), room: z.string().optional(), nude: z.boolean().optional(), wear: z.string().optional(), workday: z.boolean().optional(), act: z.string().optional(), wakes: z.enum(["always", "never"]).optional(), end: playEnd }).strict()),
    nightKinds: z.array(z.object({ id: z.string(), power: z.number(), weight: z.number(), needs: z.array(playNeed).default([]), act: z.string().optional(), wakes: z.enum(["always", "never"]).optional(), end: playEnd }).strict()),
    lodgerNight: z.object({ tier: z.number(), fidelityBelow: z.number(), chance: z.number(), wakes: z.number(), minutes: z.number().int(), rideOpenness: z.number() }).strict(),
    tied: z
      .object({
        visitEvery: z.tuple([z.number().int(), z.number().int()]), visitMinutes: z.number().int(), outcome: z.object({ edge: z.number(), ruined: z.number(), full: z.number(), cruel: z.number(), goodMood: z.number() }).strict(),
        edgeArousal: z.number(), power: z.number(), nightPower: z.number(), nightChance: z.number(), dayPower: z.number(), dayChance: z.number(), badMood: z.number(), shiftPower: z.number(), shiftShare: z.number(),
        morningChance: z.number(), hours: z.tuple([z.number().int(), z.number().int()]), askEvery: z.number().int(), askPower: z.number(), askChance: z.number(), rooms: z.object({ staff: z.number(), bath: z.number() }).strict(),
      guest: z.object({ chance: z.number(), perTie: z.number().int(), weights: z.object({ watch: z.number(), blind: z.number(), after: z.number(), toy: z.number() }).strict(), fromTier: z.number().int(), interest: z.number(), openness: z.number(), fidelityBelow: z.number(), sexOpenness: z.number(), sexChance: z.number(), minutes: z.number(), herArousal: z.number(), watchArousal: z.number(), power: z.number(), letHimCome: z.number() }).strict() ,
      })
      .strict(),
    hole: z
      .object({
        openness: z.number(), fidelityBelow: z.number(), fromTier: z.number(), chancePerTick: z.number(), perDay: z.number().int(), interest: z.number(), queue: z.tuple([z.number().int(), z.number().int()]), nextChance: z.number(),
        minutes: z.number().int(), sexOpenness: z.number(), sexChance: z.number(), handBelow: z.number(), tip: z.tuple([z.number(), z.number()]), inviteHim: z.number(), suspicion: z.number(),
        his: z.object({ power: z.number(), arousal: z.number() }).strict(), watch: z.object({ power: z.number(), arousal: z.number() }).strict(),
      })
      .strict(),
    huge: z.object({ from: z.number(), afterGap: z.number(), measureTaste: z.number(), measureChance: z.number(), actChance: z.number(), afterChance: z.number(), taste: z.number() }).strict(),
    after: z
      .object({ chance: z.number(), laughPower: z.number(), angryFrustration: z.number(), angryResent: z.number(), hjDesire: z.number(), hjWorks: z.number(), laugh: playEnd, angry: playEnd, pity: playEnd, guest: playEnd, uncagedStart: z.number() })
      .strict(),
    sleep: z.object({ from: z.number().int(), to: z.number().int(), chanceBase: z.number(), perFrustration: z.number(), perPower: z.number(), max: z.number(), wakes: z.number(), perDesire: z.number(), ride: z.object({ relief: z.number(), satisfied: z.number() }).strict() }).strict(),
    morning: z
      .object({
        wood: z.object({ power: z.number(), arousal: z.number(), chance: z.number(), laughPower: z.number(), laughShare: z.number(), laugh: z.number(), his: z.number() }).strict(),
        cageCheck: z.object({ chance: z.number(), power: z.number() }).strict(),
        report: z.object({ chance: z.number(), power: z.number(), his: z.number(), confidence: z.number() }).strict(),
      })
      .strict(),
    together: z.array(z.object({ id: z.string(), minutes: z.number().int().positive(), her: z.record(z.string(), z.number()), his: z.record(z.string(), z.number()) }).strict()),
    chatter: z.object({ every: z.number().int().positive(), plain: z.number().int(), guest: z.number().int(), power: z.number().int(), dayoff: z.number().int() }).strict(),
  })
  .strict();
export type Play = z.infer<typeof playSchema>;
export const kinksSchema = z.object({ directions: z.array(z.object({ id: z.string(), items: z.array(kinkItemSchema).min(1) }).strict()).min(1) }).strict();
export type Kinks = z.infer<typeof kinksSchema>;
export type KinkItem = z.infer<typeof kinkItemSchema>;

export const secrecySchema = z
  .object({
    caughtHer: z.object({ composure: z.number(), openness: z.number(), fidelity: z.number(), open: z.number(), likes: z.number(), drunk: z.number(), at: z.array(z.number()).length(3) }).strict(),
    styleFactor: z.object({ naive: z.number(), jealous: z.number(), encouraging: z.number() }).strict(), // how fast each husband gets suspicious
    sawPublicPerTier: z.number(), // he watched something on the floor
    sawThemLeave: z.number(), // he saw her walk off with a guest
    heardNextDoor: z.number(), // he was next door and heard something
    oddTips: z.number(), // tips do not match the evening
    oddTipsShare: z.number(), // tips above this share of the sales look odd
    guiltyLook: z.number(), // at home she cannot look him in the eye (the more honest she is, the more it shows)
    afterFind: z.object({ minutes: z.number().int(), suspicion: z.number(), mood: z.number(), brazenOpenness: z.number() }).strict(),
    tracePerSecretAct: z.number(), traceMaxPerDay: z.number(), // traces of what he did not see, counted at the end of the day
    fadePerDay: z.number(),
    confrontAt: z.number(), // suspicion at which he may confront her at night
    confessHonesty: z.number(), // her honesty needed to admit it
    confess: z.object({ floor: z.number(), perSuspicion: z.number(), perAsk: z.number(), deny: z.object({ suspicion: z.number(), honesty: z.number(), resent: z.number() }).strict(), waver: z.number() }).strict(),
    // open mode
    watchingByStyle: z.object({ naive: z.number(), jealous: z.number(), encouraging: z.number() }).strict(), // consent row when he watches and knows
    powerPerSeen: z.number(),
    powerPerTold: z.number(),
    powerRow: z.number(), // consent weight of her power over him
    powerDenies: z.number(), // how much her power makes her refuse her husband
    // nights when she takes the lead: power needed for each, and how often it happens
    lead: z.object({ tease: z.number(), facesit: z.number(), ignore: z.number(), chancePerPower: z.number().min(0), session: z.number(), weights: z.object({ tease: z.number(), facesit: z.number(), ignore: z.number(), session: z.number() }).strict(), sessionActs: z.array(z.string()) }).strict(),
    gossip: z.object({ aim: z.object({ base: z.number(), perGossip: z.number(), max: z.number(), avoidFrom: z.number(), avoidPerGossip: z.number(), herInterest: z.number(), foodInterest: z.number() }).strict(), fromTier: z.number().int(), perTier: z.number(), braggart: z.number(), noticeFrom: z.number(), interest: z.number(), arrivals: z.number(), reachesHusband: z.number(), suspicion: z.number(), fadePerDay: z.number() }).strict(),
  })
  .strict();

const pct = z.number().min(0).max(100);
/** Her character traits (traits.yaml): built-in ones are read by name in code, new ones act only through the rows given here. */
export const traitSchema = z
  .object({
    id,
    builtIn: z.boolean().default(false),
    default: pct,
    hidden: z.boolean().default(false), // not on the new-game screen
    consent: z.object({ per: z.number(), from: z.number().int().min(0).default(0), guest: z.boolean().default(false), depth: z.boolean().default(false) }).strict().optional(),
    initiative: z.number().optional(),
    trips: z.record(z.number()).optional(),
    tips: z.number().optional(),
  })
  .strict();
export type TraitDef = z.infer<typeof traitSchema>;
export const presetSchema = z
  .object({
    id,
    traits: z.object({ openness: pct, confidence: pct, fidelity: pct, honesty: pct, libido: pct }).catchall(pct),
    sizeTaste: pct,
    latents: z.array(id), // always present with this preset; the rest are rolled as usual unless "noRandomLatents"
    noRandomLatents: z.boolean().default(false),
  })
  .strict();
export type Preset = z.infer<typeof presetSchema>;

export const outfitSchema = z
  .object({
    id,
    order: z.number().int(), // from modest to revealing
    allure: z.number().min(0), // interest a guest gets just from seeing her
    tip: z.number().min(0), // share added to tips
    openness: z.number().min(0).max(100), // she wears it on her own from this openness up
    price: z.number().min(0), // 0 = hers from the start, otherwise bought in town
    shop: z.enum(["adult"]).optional(), // sold in the adult shop, not with the dresses
    retired: z.boolean().optional(), // taken out of the game, kept in the file (build-content drops it from the outfits and lists it under retiredOutfits)
    becomes: z.string().optional(), // ...and what a save that has it gets instead
    // see-through: also a thing for the night. Openness for her husband at night, for a guest's room at night, and for nothing under it (night / hall)
    sheer: z.object({ night: z.number(), nightOut: z.number(), nightBare: z.number(), bare: z.number() }).strict().optional(),
  })
  .strict();
export const daySchema = z
  .object({
    minutes: z.number().int().positive(),
    dirtPerServed: z.number().min(0),
    cleanStart: z.number().min(0).max(100),
    clean: z.object({ tipShare: z.number(), dirtyBelow: z.number(), dirtyReputation: z.number() }).strict(),
    activities: z.array(
      z
        .object({
          id,
          minutes: z.number().int().positive(),
          cost: z.number().optional(),
          money: z.number().optional(),
          clean: z.number().optional(),
          gradual: z.boolean().optional(), // its effect comes a minute at a time; it can be dropped and taken up again
          arrivals: z.number().optional(), // share added to tonight's flow of guests
          at: z.string().optional(), // "cafe" (anywhere at home) or the one room in town where it is done
          withHer: z.boolean().optional(), // needs her to be around this afternoon
          stock: z.number().optional(),
          gossip: z.boolean().optional(), // he hears what the town says about her
          gym: z.enum(["alone", "together"]).optional(),
          energy: z.number().optional(), // what it takes out of him (negative: gives back)
          her: z.record(z.enum(["mood", "arousal", "energy", "drunk", "desire", "resent"]), z.number()).optional(),
          dayOff: z.boolean().optional(), // [13.12] only on the day off (Sunday): the bigger dates (sunday.ts)
        })
        .strict(),
    ),
    herDay: z
      .object({
        walkToTown: z.number().int().positive(), shopping: z.object({ boldOpenness: z.number(), minutes: z.number().int().positive(), tryOn: z.number(), mood: z.number() }).strict(), walkInTown: z.number().int().positive(), awayMinutes: z.number().int().positive(), trips: z.array(id).min(1), tripChance: z.number().min(0).max(1), tripMinutes: z.tuple([z.number().int().positive(), z.number().int().positive()]), notThereSuspicion: z.number(),
        tasks: z.array(z.object({ id, loc: id, minutes: z.tuple([z.number().int().positive(), z.number().int().positive()]), clean: z.number().optional(), her: z.record(z.enum(["mood", "energy", "arousal"]), z.number()).optional() }).strict()).min(2),
      })
      .strict(),
    gym: z.object({ fitness: z.number(), minutesPerSession: z.number(), minutesMax: z.number(), herDesireSteps: z.array(z.number()), herDesire: z.number(), lockerChance: z.number(), meetChance: z.number(), meetAffinity: z.number(), maxTier: z.number().int(), lateSuspicion: z.number() }).strict(),
    shop: z
      .object({
        toys: z.array(z.object({ id, size: z.number().positive(), price: z.number().positive() }).strict()),
        browse: z.object({ toysBase: z.number(), perTaste: z.number(), perFrustration: z.number(), failed: z.number(), toysMax: z.number(), toyGap: z.number(), buyTaste: z.number(), outfit: z.number() }).strict(),
        toyStretchAbove: z.number(),
        toySatisfied: z.number().min(0).max(100),
        solo: z.object({ at: z.number(), curious: z.object({ sizeTaste: z.number(), chance: z.number(), seen: z.number() }).strict(), fantasy: z.object({ openness: z.number(), fidelity: z.number(), sizeTaste: z.number(), fingersShare: z.number() }).strict(), window: z.tuple([z.number(), z.number()]), idleBase: z.number().min(0), idlePerLibido: z.number().min(0), idlePerFrustration: z.number().min(0), train: z.number().min(0), fingersShare: z.number().min(0), minutes: z.tuple([z.number().int(), z.number().int()]), watchOpenness: z.number(), interrupted: z.object({ resent: z.number(), mood: z.number() }).strict(), buyAt: z.number(), firstSize: z.number(), outgrown: z.number(), relief: z.number(), stretchShare: z.number(), again: z.object({ perDay: z.number(), base: z.number(), perLibido: z.number(), perFrustration: z.number(), train: z.number(), gap: z.tuple([z.number(), z.number()]) }), analChance: z.number(), analTaughtAt: z.number(), analBar: z.number(), analSpan: z.number() }).strict(),
        gigolo: z
          .object({ price: z.number(), size: z.number(), minutes: z.number(), fidelityBelow: z.number(), sizeTasteFrom: z.number(), chance: z.number().min(0).max(1), suspicion: z.number() })
          .strict(),
        herOutfitMargin: z.number(),
        affair: z.object({ fidelityBelow: z.number(), affinity: z.number(), chance: z.number().min(0).max(1), minutes: z.number().int(), suspicion: z.number() }).strict(),
      })
      .strict(),
    leftHer: z.object({ mood: z.number(), resent: z.number() }).strict(),
    upgrades: z.array(z.object({ id, cost: z.number().positive(), bill: z.number().optional(), tip: z.number().optional(), reputation: z.number().optional(), arrivals: z.number().optional(), room: z.number().optional(), after: z.string().optional(), fromDay: z.number().int().optional() }).strict()),
    world: z
      .object({
        weekdays: z.array(z.number()).length(7),
        dayOff: z.object({ weekday: z.number().int().min(0).max(6), until: z.number().int().min(12).max(23) }).strict(),
        weather: z.array(z.object({ id, weight: z.number().positive(), arrivals: z.number() }).strict()).min(1),
        famePerRegular: z.number(),
        famePerDay: z.number(),
        fameArrivals: z.number(),
        fameTiers: z.array(z.tuple([z.number(), z.string()])).min(1),
      })
      .strict(),
    rhythm: z
      .object({
        wake: z.array(z.number().int().min(5).max(14)).min(1), // hours he may sleep till; the first is what happens by default
        herWake: z.number(), herSleepNeed: z.number(), herWakeLatest: z.number().int(),
        energyPerHour: z.object({ him: z.number(), her: z.number() }).strict(),
    sleep: z.object({ fullAfter: z.number(), shortShare: z.number() }).strict(), energyCost: z.number().positive(),
    collapse: z.object({ after: z.number().int().positive(), minutes: z.number().int().positive(), energy: z.number() }).strict(),
    quiet: z.object({ minutes: z.number().int().positive(), her: z.number() }).strict(),
        herBedtime: z.number().int(), // minutes after midnight she falls asleep if nothing keeps her up
        wakeHer: z.object({ consent: z.number(), annoy: z.number(), mood: z.number(), tiredEnergy: z.number(), warmDesire: z.number() }).strict(),
        nightWaits: z.array(z.number().int().positive()).min(1),
        nightUntilMax: z.number().int().positive(),
        nightCosts: z.object({ ask: z.number().int(), turn: z.number().int(), self: z.number().int(), talk: z.number().int() }).strict(),
        him: z
          .object({
            start: z.object({ energy: z.number(), mood: z.number(), arousal: z.number() }).strict(),
            moodRest: z.number(),
            arousalRest: z.number(),
            settle: z.number(), // share of the way back to rest each morning
            shiftPerTick: z.number(),
            serve: z.number(),
            bed: z.number(), // energy a night in bed takes
            tiredBelow: z.number(), // below this he cannot take tables or start work
            tiredMood: z.number(),
            softTired: z.number(), // added chance of going soft when tired
            arousal: z.object({ watch: z.number(), bare: z.number(), touch: z.number(), carried: z.number(), startHis: z.number() }).strict(),
            mood: z.object({ came: z.number(), refused: z.number(), talkLow: z.number(), talkHigh: z.number(), toHer: z.number() }).strict(),
          })
          .strict(),
        worry: z.object({ cashBelow: z.number(), debtFrom: z.number(), mood: z.number(), hardDebt: z.number(), hardMood: z.number(), herShare: z.number() }).strict(),
        bath: z.object({ starts: z.object({ desire: z.number(), arousal: z.number(), base: z.number(), perArousal: z.number(), max: z.number(), acts: z.array(z.string()) }), washMinutes: z.number().int(), steps: z.object({ minutes: z.number().int(), soap: z.number(), closer: z.number(), hers: z.number(), closerDesire: z.number(), hersDesire: z.number() }).strict(), washMood: z.number(), washEnergy: z.number(), napMinutes: z.number(), napEnergy: z.number(), sendMinutes: z.number().int(), sendAnnoy: z.number(), walkIn: z.object({ margin: z.number(), arousal: z.number(), annoy: z.number() }).strict(), own: z.object({ chance: z.number().min(0).max(1), minutes: z.number().int() }).strict(), call: z.object({ desire: z.number(), chance: z.number().min(0).max(1), perDesire: z.number() }).strict() }).strict(),
      })
      .strict(),
  })
  .strict();
export type DayTuning = z.infer<typeof daySchema>;
export const latentSchema = z.object({ id, chance: z.number().min(0).max(1), strength: z.number() }).strict();
export const mannersSchema = z
  .object({
    // what the husband asked her to be like tonight: consent shift with guests and share added to tips
    directives: z.record(z.enum(["reserved", "natural", "friendly"]), z.object({ consent: z.number(), maxTier: z.number().int(), tip: z.number() }).strict()),
    askOutfitBonus: z.number(), // how much his asking lowers the openness an outfit needs
    charm: z.object({ base: z.number(), nature: z.number(), nakedAllure: z.number(), perAllure: z.number(), perMark: z.number(), marksMax: z.number(), arousal: z.number(), drunk: z.number(), tip: z.number(), interest: z.number() }).strict(),
    orders: z.array(z.object({ id, openness: z.number(), allure: z.number(), tip: z.number(), arousal: z.number(), consent: z.number() }).strict()),
    change: z
      .object({ chancePerTick: z.number(), arousalFrom: z.number(), drunkFrom: z.number(), margin: z.number(), guestInterest: z.number(), guestChance: z.number(), guestMargin: z.number(), suspicion: z.number(), backResent: z.number() })
      .strict(),
    // small things between the two of them, each once a day
    talk: z
      .object({
        options: z.array(
          z
            .object({
              id,
              group: z.enum(["chat", "touch"]),
              effects: z.record(z.enum(["mood", "arousal", "energy", "drunk", "desire", "resent"]), z.number()),
              needs: z.object({ stat: z.string(), min: z.number(), publicExtra: z.number().optional() }).strict().optional(),
              fail: z.record(z.enum(["mood", "arousal", "energy", "drunk", "desire", "resent"]), z.number()).optional(),
              phases: z.array(z.string()).optional(),
              room: z.string().optional(), // only in this room
              notRoom: z.string().optional(), // anywhere but this room
              lines: z.number().int().positive().optional(), // small talk: this many lines "log.talk.<id>.<n>", also offered during an outing together
              stock: z.number().optional(),
              light: z.boolean().optional(), // a hug, a hand, a slap on the behind: no bother to her unless she despises him
            })
            .strict(),
        ),
        // what he can say "go on" or "don't" about, by act tier (inclusive)
        groups: z.array(z.object({ id, tiers: z.tuple([z.number().int(), z.number().int()]) }).strict()),
        bare: z
          .object({
            need: z.record(z.enum(["bedroom", "private", "hall"]), z.object({ top: z.number(), bottom: z.number(), all: z.number() }).strict()),
            perShowTaste: z.number(), night: z.number(), exhibitionist: z.number(), perArousal: z.number(), perDrunk: z.number(), perDesire: z.number(), perTime: z.number(), habitMax: z.number(),
            shy: z.number(), offended: z.number(), refuseResent: z.number(), backResent: z.number(),
            openness: z.object({ private: z.number(), hall: z.number() }).strict(),
            allure: z.object({ top: z.number(), bottom: z.number(), all: z.number() }).strict(),
            tip: z.object({ top: z.number(), bottom: z.number(), all: z.number() }).strict(),
            consent: z.object({ top: z.number(), bottom: z.number(), all: z.number() }).strict(),
            gossip: z.object({ top: z.number(), bottom: z.number(), all: z.number() }).strict(),
            arousalPerTick: z.number(), ownMargin: z.number(), ownChance: z.number().min(0).max(1),
          })
          .strict(),
        her: z
          .object({
            harassedAt: z.number(), harassedHonesty: z.number(), maxResent: z.number(),
            comfortMood: z.number(), comfortEnergy: z.number(), teaseArousal: z.number(), teaseDesire: z.number(), affectionDesire: z.number(),
            chance: z.object({ comfort: z.number(), tease: z.number(), affection: z.number() }).strict(),
            ignoredResent: z.number(), declinedResent: z.number(), publicCools: z.number(), remarkHonesty: z.number(),
            protect: z.object({ interest: z.number(), desire: z.number(), resent: z.number() }).strict(),
            endure: z.object({ resent: z.number(), expect: z.number() }).strict(),
            ask: z.object({ arousal: z.number(), openness: z.number(), resent: z.number() }).strict(),
            comfort: z.object({ mood: z.number(), resent: z.number() }).strict(),
            stretchSteps: z.array(z.number()), hisSteps: z.array(z.number()),
          })
          .strict(),
        annoy: z.object({ tired: z.number(), done: z.number(), guestRefused: z.number(), guestHesitant: z.number(), guestEager: z.number(), guestPushed: z.number(), guestPushedFar: z.number(), husbandTouch: z.number(), lightContempt: z.number(), lightResent: z.number(), husbandAsk: z.number(), husbandRefused: z.number(), cameRelief: z.number(), coolShift: z.number(), coolPrep: z.number(), keptOvernight: z.number(), consent: z.number(), strip: z.number(), spillToHim: z.number(), spillToGuests: z.number() }).strict(),
        repeat: z.object({ scale: z.array(z.number()).min(1), pester: z.number() }).strict(),
        touchCum: z.object({ from: z.array(id), fromDenied: z.number().int(), base: z.number(), perDenied: z.number(), max: z.number().min(0).max(1) }).strict(),
        complainAt: z.number(),
        complainEveryDays: z.number().int(),
        hear: z.object({ resent: z.number() }).strict(),
        probe: z.object({ resent: z.number() }).strict(),
        pushBack: z.object({ resent: z.number() }).strict(),
        shockFromTier: z.number().int(), // "I do not mind" about things from this tier up hurts a faithful wife
        shockAtFidelity: z.number(),
        confessAtHonesty: z.number(), // asked about the evening, she owns up from this honesty...
        confessUpToTier: z.number().int(), // ...to things up to this tier
      })
      .strict(),
    guest: z
      .object({
        round: z.object({ interest: z.number(), stay: z.number().int(), drunk: z.number() }).strict(),
        encourage: z.object({ tiersAhead: z.number().int(), expect: z.number(), consent: z.number() }).strict(),
        throwOut: z.object({ affinity: z.number(), reputation: z.number() }).strict(),
        joinUpToTier: z.number().int(),
        joinExpect: z.number(),
      })
      .strict(),
    taste: z.object({ came: z.number(), eager: z.number(), hesitant: z.number(), min: z.number(), max: z.number(), typeEager: z.number() }).strict(),
  })
  .strict();
export type Outfit = z.infer<typeof outfitSchema>;
export type Latent = z.infer<typeof latentSchema>;
export type Manners = z.infer<typeof mannersSchema>;

// [24.12] the cellar: infusions (content/cellar.yaml)
export const cellarSchema = z
  .object({
    fromDay: z.number().int(),
    bottles: z.number().int(),
    shelves: z.object({ start: z.number().int(), steps: z.array(z.object({ n: z.number().int(), cost: z.number() }).strict()) }).strict(),
    barrel: z.object({ cost: z.number(), stars: z.number().int(), slow: z.number() }).strict(),
    window: z.number().int(),
    perMiss: z.number().int(),
    spoilAfter: z.number().int(),
    plain: z.object({ stars: z.tuple([z.number().int(), z.number().int()]), days: z.tuple([z.number().int(), z.number().int()]) }).strict(),
    demand: z.number(),
    price: z.array(z.number()).length(6),
    signature: z.object({ stars: z.number().int(), reputation: z.number() }).strict(),
    guestChance: z.number(),
    hintChance: z.number(),
    herMood: z.number(),
    bases: z.array(z.object({ id: z.string(), cost: z.number(), unlock: z.number().optional() }).strict()),
    adds: z.array(z.object({ id: z.string(), cost: z.number() }).strict()),
    recipes: z.array(z.object({ base: z.string(), add: z.string(), stars: z.number().int().min(1).max(5), days: z.number().int().min(1) }).strict()),
  })
  .strict();
export type CellarTuning = z.infer<typeof cellarSchema>;
// [24.12] the dish of the day (content/dishes.yaml)
export const dishesSchema = z
  .object({
    fromDay: z.number().int(),
    cost: z.number(),
    fine: z.object({ cost: z.number(), fromLevel: z.number().int(), arrivals: z.number(), cooks: z.number().int() }).strict(),
    levels: z.array(z.number().int()).length(5),
    arrivals: z.object({ base: z.number(), fit: z.number(), perLevel: z.number(), pair: z.number() }).strict(),
    guestChance: z.number(),
    dishes: z.array(z.object({ id: z.string(), fits: z.array(z.string()), price: z.number().optional() }).strict()),
  })
  .strict();
export type DishesTuning = z.infer<typeof dishesSchema>;
// [24.12] regulars with a story, and the cat (content/regulars.yaml)
export const regularsSchema = z
  .object({
    fromDay: z.number().int(),
    gap: z.number().int(),
    chance: z.number(),
    stories: z.array(
      z
        .object({
          id: z.string(),
          steps: z.number().int().min(2),
          ask: z.number().int().optional(),
          needs: z.enum(["dish"]).optional(),
          reward: z
            .object({
              reputation: z.number().optional(),
              mood: z.number().optional(),
              money: z.number().optional(),
              hint: z.boolean().optional(),
              dish: z.boolean().optional(),
              times: z.number().int().optional(),
              bottles: z.object({ base: z.string(), add: z.string(), stars: z.number().int(), n: z.number().int() }).strict().optional(),
            })
            .strict(),
        })
        .strict(),
    ),
    cat: z
      .object({
        fromDay: z.number().int(),
        bowl: z.number(),
        basket: z.number(),
        comesAfter: z.number().int(),
        shiftChance: z.number(),
        giftEvery: z.tuple([z.number().int(), z.number().int()]),
        giftMoney: z.number(),
        money: z.tuple([z.number().int(), z.number().int()]),
        herStages: z.array(z.number().int()).length(3),
        names: z.array(z.string()),
      })
      .strict(),
  })
  .strict();
export type RegularsTuning = z.infer<typeof regularsSchema>;
export const phoneSchema = z
  .object({
    numberAtTier: z.number().int(), // how far things must have gone before he asks for her number
    numberAffinity: z.number(),
    textChance: z.number().min(0).max(1), // per day, per man who has her number
    replyAffinity: z.number(), // she answers from this affinity up; warmly from twice that
    comingTonightChance: z.number().min(0).max(1),
    expectedArrivesAtTick: z.number().int().positive(),
    peekMild: z.number(),
    peekWarm: z.number(),
    peekNoticedChance: z.number().min(0).max(1),
    callIgnored: z.number(),
    callBreathless: z.number(),
    buttDialChance: z.number().min(0).max(1),
    buttDial: z.number(),
  })
  .strict();
export type PhoneTuning = z.infer<typeof phoneSchema>;

export type Room = z.infer<typeof roomSchema> & { zone: string };
export type PatronType = z.infer<typeof patronTypeSchema>;
export type Balance = z.infer<typeof balanceSchema>;
export type NameEntry = z.infer<typeof nameSchema>;
export type Act = z.infer<typeof actSchema>;
export type SceneLayout = z.infer<typeof sceneSchema>;
export type ConsentTuning = z.infer<typeof consentSchema>;
export type BodyTuning = z.infer<typeof bodySchema>;
export type SecrecyTuning = z.infer<typeof secrecySchema>;

const steps = z.array(z.tuple([z.number(), z.string()]));
export const lookSchema = z
  .object({
    marks: z.object({ byAct: z.record(z.string(), z.array(z.string()).min(1)), husbandWhere: z.record(z.string(), z.string()), lasts: z.record(z.string(), z.number().positive()), dripAfter: z.number(), onHim: z.number() }).strict(),
    after: z.record(z.string(), z.number().positive()),
    // how a picture is chosen when the pack has no exact one (systems/packfind.ts)
    group: z.object({ same: z.record(z.string(), z.string()), plain: z.array(z.string()) }).strict(),
    alias: z.record(z.string(), z.string()).default({}),
    match: z.object({ room: z.number(), other: z.number(), lacks: z.number().min(0).max(1), wholeCap: z.number(), aloneCap: z.number(), tags: z.record(z.string(), z.number()) }).strict(),
    words: z
      .object({
        outfit: z.record(z.string(), z.object({ tags: z.string(), core: z.string().optional(), top: z.string().optional(), lift: z.string().optional(), under: z.string().optional(), negative: z.string().optional() }).strict()), under: z.record(z.string(), z.object({ bra: z.string(), panties: z.string() }).strict()), bare: z.record(z.string(), z.array(z.string())), panties: z.record(z.string(), z.string()),
        mood: z.array(z.object({ when: z.string(), tags: z.array(z.string()) }).strict()), drunk: steps, stretch: z.record(z.string(), steps), sore: z.record(z.string(), steps).default({}), fin: z.record(z.string(), z.array(z.string())).default({}),
        cum: z.record(z.string(), z.string()), after: z.record(z.string(), z.string()), size: z.array(z.string()).length(5), man: z.record(z.string(), z.array(z.string())),
        hisCum: z.string(), hisStretch: steps, room: z.record(z.string(), z.string()), act: z.record(z.string(), z.string()),
      })
      .strict(),
  })
  .strict();
export type Look = z.infer<typeof lookSchema>;

/** prompt.yaml: the words a picture needs besides the state - style, who each figure is, the pose of each figure per layout. */
export const PROMPT_ROLES = ["wife", "husband", "patron", "patron2", "patron3", "watcher"] as const;
export const promptSchema = z
  .object({
    style: z.object({ prefix: z.string().default(""), negative: z.string().default(""), detail: z.string().default("") }).strict(),
    poses: z.record(z.string(), z.record(z.string(), z.string().nullable().transform((s) => s ?? ""))),
    /** Words for the free close-ups (detail_<id>) and for their tags (`<tag>.<value>`): filled from the questionnaire. */
    details: z.record(z.string(), z.string().nullable().transform((s) => s ?? "")).default({}),
    tags: z.record(z.string(), z.string().nullable().transform((s) => s ?? "")).default({}),
    details_grok: z.record(z.string(), z.string().nullable().transform((s) => s ?? "")).default({}),
    detail_with: z.record(z.string(), z.array(z.string())).default({}),
    detail_nobody: z.array(z.string()).default([]),
    detail_head: z.array(z.string()).default([]),
    loras: z.record(z.string(), z.object({ file: z.string().min(1), weight: z.number().positive() }).strict()).default({}),
    detail_hands: z.record(z.string(), z.array(z.string())).default({}),
    tags_wayward: z.record(z.string(), z.string().nullable().transform((s) => s ?? "")).default({}),
    negatives: z.record(z.string(), z.string().nullable().transform((s) => s ?? "")).default({}),
    penis_when: z.string().default(""),
    penis_unless: z.string().default(""),
    her_nude_when: z.string().default(""),
    body: z.record(z.string(), z.string().regex(/^(dry|bare1|wet1|wet2|water|steam|oil)( messy)?( sweat)?$/)).default({}),
    face: z.record(z.string(), z.array(z.string())).optional(),
    under_hidden: z.array(z.string()).optional(),
    cage_hidden: z.array(z.string()).optional(),
    body_words: z.record(z.string(), z.string()).default({}),
    only: z.record(z.string(), z.array(z.string())).default({}),
    rules: z.array(z.object({ note: z.string().default(""), when: z.string().default("."), unless: z.string().optional(), with: z.string().optional(), without: z.string().optional(), add: z.string().optional(), her: z.string().optional(), negative: z.string().optional() }).strict()).default([]),
  })
  .strict();
export type PromptWords = z.infer<typeof promptSchema>;
/** cast.yaml: a character card per role. One cast = one picture pack. */
const cardSchema = z.object({ anchor: z.string().default(""), strength: z.number().min(0.4).max(1.4).default(1.2), appearance: z.string().default(""), body: z.string().default(""), nude: z.string().default(""), clothes: z.string().default(""), closeup: z.string().default(""), negative: z.string().default(""), outfits: z.record(z.string(), z.string()).optional() }).strict();
export const castSchema = z.object({ id, name: z.string(), wife: cardSchema, husband: cardSchema, patron: cardSchema, patron2: cardSchema, patron3: cardSchema, watcher: cardSchema }).strict();
export type Cast = z.infer<typeof castSchema>;
export type CastCard = z.infer<typeof cardSchema>;
/** heroine.yaml: what the heroine builder offers for her look, and the four preview pictures. */
export const heroineSchema = z
  .object({
    slots: z.array(z.object({ id, part: z.enum(["appearance", "body"]), options: z.record(z.string(), z.string()) }).strict()),
    marks: z.record(z.string(), z.string()),
    maxMarks: z.number().int().min(0),
    defaults: z.object({ nude: z.string().default(""), negative: z.string().default("") }).strict(),
    previews: z.array(z.object({ id, type: z.string(), location: z.string(), roles: z.array(z.string()), tags: z.record(z.string(), z.string()).default({}) }).strict()),
  })
  .strict();
export type HeroineOptions = z.infer<typeof heroineSchema>;

export const EMOTIONS = ["anger", "contempt", "guilt", "shame", "longing", "disgust", "fear", "pride", "tenderness", "delight", "pity"] as const;
export type Emotion = (typeof EMOTIONS)[number];
const feelings = z.record(z.enum(EMOTIONS), z.number());
export const mindSchema = z
  .object({
    emotions: z.record(z.enum(EMOTIONS), z.object({ fade: z.number().min(0), night: z.number().min(0).max(1) }).strict()),
    showFrom: z.number(),
    morningGuiltyFidelity: z.number(),
    consent: z.object({ guest: feelings, husband: feelings }).strict(),
    gain: z.record(z.string(), z.union([feelings, z.number()])),
    thoughts: z.object({ from: z.number(), gap: z.number() }).strict(),
    trust: z.object({ start: z.number(), consent: z.number(), confess: z.number(), change: z.record(z.string(), z.number()) }).strict(),
    attributes: z
      .object({
        spread: z.number().int().min(0),
        charm: z.object({ tipShare: z.number() }).strict(),
        wit: z.object({ guiltyLook: z.number() }).strict(),
        stamina: z.object({ energy: z.number() }).strict(),
        composure: z.object({ annoy: z.number(), feel: z.number() }).strict(),
      })
      .strict(),
    wants: z.object({ hintFrom: z.number() }).strict(),
  })
  .strict();
export type Mind = z.infer<typeof mindSchema>;

const nums = z.record(z.string(), z.number());
export const termsSchema = z
  .object({
    wishRead: z.object({ say: z.number(), full: z.number(), fade: z.number(), perOpenness: z.number(), perUnfaithful: z.number(), perFresh: z.number(), gain: z.number(), cap: z.number(), againToday: z.number().int() }).strict(),
    wishes: z.record(z.string(), z.object({ read: z.number().optional(), consent: z.number().optional(), upTo: z.number().optional(), tip: z.number().optional(), needs: z.number(), outfit: z.number().optional(), offer: z.number().optional(), seen: z.boolean().optional(), expect: z.number().optional(), expectAll: z.number().optional(), byCharacter: z.number().optional() }).strict()),
    against: z.record(z.string(), z.array(z.string())),
    wishShock: nums,
    wishGlad: nums,
    staleAfter: z.number().int(),
    staleAnnoy: z.number(),
    items: z.array(z.object({ id, acts: z.array(id).optional(), where: z.array(z.string()).optional() }).strict()),
    cumObeys: z.number(),
    ask: z.object({ maxSure: z.number(), fromTier: z.number(), trust: z.number(), honesty: z.number(), upToTierHidden: z.number(), tellPerTier: z.number(), heard: z.record(z.string(), z.number()), heardShare: z.number(), retroEvery: z.number(), polite: z.record(z.string(), z.number()), politeRead: z.number(), perDay: z.number(), yes: nums, later: nums, no: nums, explain: nums, because: nums, relent: nums, reluctant: z.object({ fidelity: z.number(), upToTier: z.number(), chance: z.number(), yes: nums, yesTakes: nums, no: nums, later: nums }).strict() }).strict(),
    stance: z.object({ free: nums, polite: nums, away: nums, hidden: z.number(), likedFrom: z.number(), likedResent: z.number(), praise: nums, own: nums }).strict(),
    dares: z.object({ list: z.array(z.object({ id, act: id.optional(), bare: z.enum(["top", "bottom", "all"]).optional(), margin: z.number().optional() }).strict()), reasons: nums, curiousPerOpenness: z.number(), herPick: z.number(), fromHim: z.number(), perEvening: z.number(), done: nums, refused: nums, flashHeat: z.number(), flashTip: z.number(), own: z.object({ margin: z.number(), chance: z.number().min(0).max(1), perMargin: z.number().min(0) }).strict() }).strict(),
    about: z.object({ liked: z.object({ expect: z.number(), arousal: z.number(), shockFidelity: z.number(), shock: nums }).strict(), disliked: nums, never: nums, tell: nums, protect: nums }).strict(),
    promises: z.record(z.string(), z.object({ days: z.number().int(), kept: z.number(), broken: z.number(), contempt: z.number() }).strict()),
    press: z.object({ base: z.number(), perLowConfidence: z.number(), submissive: z.number(), perTrust: z.number(), gaveIn: nums, snapped: nums }).strict(),
    morning: z.object({ ignoredDesire: z.number(), ignored: nums }).strict(),
  })
  .strict();
export type Terms = z.infer<typeof termsSchema>;

export const floorSchema = z
  .object({
    moments: z
      .object({
        chancePerTick: z.number(),
        likeAffinity: z.number(),
        list: z.array(
          z
            .object({
              id,
              when: z.object({ regular: z.boolean().optional(), newcomer: z.boolean().optional(), approach: z.string().optional(), minInterest: z.number().optional(), minDrunk: z.number().optional(), minGenerosity: z.number().optional(), maxGenerosity: z.number().optional(), minAffinity: z.number().optional(), waiting: z.boolean().optional(), noNumber: z.boolean().optional(), pushyNear: z.boolean().optional() }).strict(),
              needOpen: z.number().optional(),
              hers: z.boolean().optional(),
              reveals: z.boolean().optional(),
              perEvening: z.number().int().optional(),
              weight: z.number().optional(),
              shows: z.string().optional(),
              likeAffinity: z.number().optional(),
              good: nums.optional(),
              bad: nums.optional(),
              secret: nums.optional(), // on top, while she has something to hide
            })
            .strict(),
        ),
      })
      .strict(),
    deal: z.object({ fromTier: z.number(), chance: z.number(), drunkGenerous: z.tuple([z.number(), z.number()]), priceFactor: z.number(), hourFactor: z.number(), raise: z.array(z.number()), acceptPerGenerosity: z.number(), acceptPerInterest: z.number(), wantBonus: z.number(), expires: z.number(), soldTrust: z.number(), soldResent: z.number(), refusedAffinity: z.number(), refuseHerLiked: nums, refuseHerRelief: nums }).strict(),
    groups: z.object({ fromDay: z.number(), chancePerDay: z.number(), arriveTick: z.tuple([z.number(), z.number()]), stay: z.number(), size: z.tuple([z.number().int(), z.number().int()]), kinds: z.array(id), saunaChance: z.number(), saunaHeat: z.number(), saunaTier: z.number(), trayEvery: z.number(), trayWait: z.number(), bill: z.tuple([z.number(), z.number()]), tipHer: z.number(), tipHusband: z.number(), heatPerRound: z.number(), heatHer: z.number(), restlessReputation: z.number(), beats: z.object({ step: z.number().int(), maxSteps: z.number().int(), stepHeat: z.number(), serve: z.number().int(), talk: z.number().int(), decide: z.number().int(), warmHeat: z.number(), rowdyHeat: z.number(), pullOutHeat: z.number() }).strict(), inside: z.tuple([z.number(), z.number()]), longInside: z.tuple([z.number(), z.number()]), tierByHeat: z.array(z.tuple([z.number(), z.number()])), pressurePerMan: z.number(), manyBonus: z.number(), tipPerTier: z.number(), husbandEnergy: z.number(), refusedHeat: z.number() }).strict(),
    table: z.object({ minutes: z.number().int(), perEvening: z.number().int(), slipDrunk: z.number(), slipHonesty: z.number(), slipSuspicion: z.number(), cards: z.object({ bet: z.array(z.number().int()), winChance: z.number(), perDrunk: z.number(), stayTicks: z.number() }).strict(), rivalCools: z.number() }).strict(),
    join: z.object({ consentBonus: z.number(), hersRate: z.number(), power: z.number(), done: nums, refused: nums, lazyPower: z.number(), downgrade: z.number(), ruinBase: z.number(), ruinPerPower: z.number(), ruinMax: z.number(), ruined: z.object({ mood: z.number(), power: z.number(), confidence: z.number() }).strict() }).strict(),
    details: z.object({ drop: z.array(z.string()), bulgeHeat: z.number(), himArousal: z.number(), wet: z.array(z.number()), accentClass: z.number().int(), xrayChance: z.number().min(0).max(1), body: z.object({ order: z.array(z.string()), hide: z.record(z.string(), z.array(z.string())) }).strict() }).strict(),
    roam: z.object({ meet: z.object({ chance: z.number(), interest: z.number(), affinity: z.number(), openness: z.number(), arousal: z.number(), extra: z.number().int() }).strict(), sauna: z.object({ chance: z.number(), minutes: z.tuple([z.number().int(), z.number().int()]), orderAfter: z.number(), bareHeat: z.number(), bareDrunk: z.number(), likeOpenness: z.number(), arousal: z.number() }).strict(), chancePerMinute: z.number().min(0), places: z.array(z.object({ id: z.string(), to: z.string(), weight: z.number().positive(), minutes: z.tuple([z.number().int(), z.number().int()]), gap: z.number().int() }).strict()).min(1) }).strict(),
    crowd: z.object({ fromTier: z.number(), max: z.number().int(), gatherPerMinute: z.number(), privateFollow: z.number(), heatPerMinute: z.number(), perWatcher: nums, boldOpenness: z.number(), watcherMinute: nums, joinAfter: z.number(), joinHeat: z.number(), joinPerMinute: z.number(), joinWatchBonus: z.number(), joinMax: z.number().int(), heat: z.object({ from: z.number(), perArousal: z.number(), perMan: z.number() }).strict(), husbandInvite: z.number(), herInvite: z.object({ arousal: z.number(), chance: z.number().min(0).max(1), bonus: z.number() }).strict(), joinPressure: z.number(), invited: z.number(), joinerRate: z.number(), joinTip: z.number(), refusedHeat: z.number(), reactEvery: z.number().int(), leaveChance: z.number(), leaveReputation: z.number(), gossipPerWatcher: z.number(), afterInterest: z.number(), dispersed: nums, dispersedBold: nums, dispersedShy: nums }).strict(),
    finish: z.object({ wants: nums, likedAffinity: z.number(), drunk: z.number(), holdConfidence: z.number(), offendedAffinity: z.number(), offendedConfidence: z.number(), swallowOpenness: z.number(), held: nums, unwilling: nums, glad: nums, shows: z.number().int(), lock: z.object({ arousal: z.number(), openness: z.number() }).strict() }).strict(),
  })
  .strict();
export type Floor = z.infer<typeof floorSchema>;

const ids = z.array(z.string());
export const intimacySchema = z
  .object({
    lead: z.object({ ordinaryShare: z.number(), variety: z.number(), takesAtPower: z.number(), takesChance: z.number(), takesFrom: z.number(), takesPerPower: z.number(), takesMax: z.number(), takesConfidence: z.number(), keepFrom: z.number(), keepPerPower: z.number(), cruelKeep: z.number(), cruelTakes: z.number(), hisActsPower: z.number(), softHis: z.array(z.string()), softHisPower: z.number(), repeatWeight: z.number(), remember: z.number(), hisTurnBase: z.number(), hisTurnPerPower: z.number(), hisTurnMax: z.number(), holdAt: z.number(), slipPerTurn: z.number(), slipped: nums, minTurns: z.number(), maxTurns: z.number(), begAllowDesire: z.number(), begDenied: nums, takeBack: nums, ending: z.object({ ruined: z.number(), snowball: z.number(), lickClean: z.number() }).strict(), ruinedPower: z.number(), snowballPower: z.number(), snowballOpenness: z.number(), lickPower: z.number(), power: z.number() }).strict(),
    her: z
      .object({
        cruelFrom: z.number(),
        tones: z.tuple([z.number(), z.number(), z.number()]),
        starts: z.object({ base: z.number(), perConfidence: z.number(), perArousal: z.number(), perPower: z.number(), max: z.number(), acts: z.array(z.string()), onHim: z.array(z.string()), onHimFrom: z.number(), onHimBase: z.number(), onHimPerPower: z.number(), onHimCruel: z.number(), onHimMax: z.number() }),
      powerFrom: z.object({ early: z.number(), leftWanting: z.number(), pestering: z.number(), declined: z.number(), guest: z.number() }).strict(),
        owes: z.object({ max: z.number(), pester: z.number(), punishPower: z.number(), ruinPer: z.number(), randomRuin: z.number(), forgiveMood: z.number(), forgiveChance: z.number(), forgivePower: z.number() }).strict(),
        why: z.object({ needFrustration: z.number(), needPower: z.number(), rewardMood: z.number(), rewardDesire: z.number(), rewardPower: z.number(), playPower: z.number(), playChance: z.number(), guestArousal: z.number() }).strict(),
        second: z.object({ base: z.number(), perLibido: z.number(), energy: z.number(), maxRounds: z.number(), refusedResent: z.number() }).strict(),
        report: z.object({ turns: z.array(z.number()), his: z.number() }).strict(),
        punish: z.array(id),
        need: z.array(id),
      })
      .strict(),
    finish: z.object({ dodgeConfidence: z.number(), holdArousal: z.number(), holdDesire: z.number(), holdChance: z.number() }).strict(),
    after: z.object({ willingOpenness: z.number(), reversePower: z.number(), done: nums, reversed: nums, refused: nums }).strict(),
    talk: z.object({ sayMine: nums, sayMineLaugh: nums, sayMinePower: z.number(), lookAtMe: nums }).strict(),
    zones: z.object({ perMinute: z.number(), perOversize: z.number(), mouth: z.number(), slickCuts: z.number(), slickArousal: z.number(), slickConsent: z.number(), fade: z.number(), night: z.number(), consentFrom: z.number(), consent: z.number(), enoughAt: z.number(), enough: z.number(), thoughtAt: z.number() }).strict(),
    fatigue: z.object({ perAct: z.number(), perMinute: z.number(), husbandShare: z.number(), from: z.number(), per: z.number(), enoughAt: z.number(), enough: z.number(), past: z.number(), night: z.number(), thoughtAt: z.number() }).strict(),
    marks: z.object({ visible: z.array(z.string()), guests: nums, husbandSuspicion: z.number(), husbandOpen: z.record(z.string(), nums), cleanPerMark: z.number(), cleanAfter: z.number(), skipChance: z.number() }).strict(),
    dress: z.object({ lowMood: z.number(), lowMoodStep: z.number(), fearStep: z.number(), wantStep: z.number(), wishStep: z.number(), debtStep: z.number(), worryStep: z.number() }).strict(),
    wear: z.object({ night: z.string(), nightOut: z.string(), picture: z.record(z.string(), z.string()).optional(), nightBold: z.string(), boldOpenness: z.number(), wash: z.string(), home: z.string(), allure: nums, noPantiesAllure: z.number() }).strict(),
    bedroom: z
      .object({ ask: ids, menu: z.object({ main: ids, groups: z.record(z.string(), ids) }).strict(), counter: ids, counterHard: ids, his: ids, needsToy: ids, upstairs: ids, join: ids, switchTo: ids, ownEnd: ids, herPleasure: nums, herPleasureDefault: z.number(), fixedPleasure: nums, finish: z.record(z.string(), ids), pullOut: ids, soft: ids, givesHer: ids, untouched: ids, needsHer: ids })
      .strict(),
  })
  .strict();
export type Intimacy = z.infer<typeof intimacySchema>;

export interface Content {
  look: Look;
  prompt: PromptWords;
  casts: Cast[];
  heroine: HeroineOptions;
  mind: Mind;
  terms: Terms;
  floor: Floor;
  intimacy: Intimacy;
  rooms: Room[];
  patronTypes: PatronType[];
  names: NameEntry[];
  balance: Balance;
  acts: Act[];
  scenes: SceneLayout[];
  consent: ConsentTuning;
  body: BodyTuning;
  secrecy: SecrecyTuning;
  kinks: Kinks;
  play: Play;
  retiredOutfits: Record<string, string>; // outfit taken out of the game -> what a save gets instead
  traits: TraitDef[];
  phone: PhoneTuning;
  cellar: CellarTuning;
  dishes: DishesTuning;
  regulars: RegularsTuning;
  outfits: Outfit[];
  latents: Latent[];
  manners: Manners;
  day: DayTuning;
  presets: Preset[];
  locales: Record<string, Record<string, string>>;
}
