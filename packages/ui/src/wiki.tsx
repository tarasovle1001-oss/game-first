import { useMemo, useState } from "react";

// The guide (01.12, Alexey): what every scale and system is, what moves it and what it moves - in words, no numbers.
// Texts live here in both languages: an entry is { id, group, ru, en, see }. A new mechanic adds an entry in the same commit.
type Text = { title: string; what: string; from?: string; to?: string };
type Entry = { id: string; group: string; ru: Text; en: Text; see?: string[] };
type Lang = "ru" | "en";

const GROUPS: { id: string; ru: string; en: string }[] = [
  { id: "her", ru: "Кто она", en: "Who she is" },
  { id: "state", ru: "Её состояние", en: "How she is right now" },
  { id: "pair", ru: "Вы двое", en: "You and her" },
  { id: "guests", ru: "Гости", en: "Guests" },
  { id: "body", ru: "Тело и размеры", en: "Body and sizes" },
  { id: "bed", ru: "Постель", en: "The bedroom" },
  { id: "cafe", ru: "Кафе", en: "The cafe" },
  { id: "game", ru: "Игра", en: "The game" },
];

const E: Entry[] = [
  // --- who she is
  { id: "openness", group: "her", see: ["consent", "outfits", "dares"],
    ru: { title: "Открытость", what: "Насколько далеко она готова зайти: с гостями, в одежде, на людях.", from: "Растёт от всего нового, что она попробовала и ей понравилось, от показов в зале, от фантазий наедине. Сама почти не падает.", to: "Согласие на акты, какие наряды наденет, покажет ли себя сама, останется ли при тебе, когда ты застал её одну." },
    en: { title: "Openness", what: "How far she is willing to go: with guests, in what she wears, in front of people.", from: "Grows from every new thing she tried and liked, from showing herself on the floor, from her own fantasies. Hardly ever drops.", to: "Consent to acts, which outfits she will wear, whether she shows herself unasked, whether she carries on when you walk in on her." } },
  { id: "confidence", group: "her", see: ["power", "lead"],
    ru: { title: "Уверенность", what: "Насколько она держится своего и не даёт собой командовать.", to: "Чаще берёт ведение в постели, увернётся от того, чего не хотела, труднее продавить после отказа." },
    en: { title: "Confidence", what: "How firmly she stands her ground.", to: "She takes the lead in bed more often, dodges what she did not want, is harder to push after a no." } },
  { id: "fidelity", group: "her", see: ["consent", "mode"],
    ru: { title: "Верность", what: "Тормоз на всё, что с другими мужчинами.", from: "Падает от фантазий о других, от того, что уже случилось, от обид на тебя.", to: "Главный минус в согласии с гостями. Пока высокая - максимум флирт и касания." },
    en: { title: "Fidelity", what: "The brake on everything with other men.", from: "Drops from fantasies about others, from what has already happened, from resentment.", to: "The main minus in consent with guests. While it is high, flirting and touches are the limit." } },
  { id: "honesty", group: "her", see: ["mode", "suspicion"],
    ru: { title: "Честность", what: "Расскажет ли она сама и скажет ли правду, когда спросишь.", from: "В игре только падает: соврала, отпёрлась, изобразила, ответила на звонок при госте.", to: "Вечерние рассказы, держит ли твои запреты за спиной, признается ли на прямой вопрос." },
    en: { title: "Honesty", what: "Whether she tells you herself and tells the truth when asked.", from: "Only drops in play: a lie, a denial, a faked night, a phone call taken with a guest beside her.", to: "Her evening accounts, whether she keeps your rules behind your back, whether she admits it when asked straight." } },
  { id: "libido", group: "her", see: ["frustration", "solo"],
    ru: { title: "Либидо", what: "Сколько ей нужно секса вообще.", to: "Как быстро копится неудовлетворённость, как часто она сама тянется к тебе ночью и к ящику с игрушками днём, плюс в согласии." },
    en: { title: "Libido", what: "How much sex she needs at all.", to: "How fast frustration builds, how often she reaches for you at night and for her drawer by day, a plus in consent." } },
  { id: "latents", group: "her", see: ["consent"],
    ru: { title: "Скрытые черты", what: "Склонности, о которых ты узнаёшь по ходу: нравится, когда смотрят, уступает напору, важен размер, тайна заводит, деньги убеждают, злая жилка и другие.", to: "Каждая даёт свой плюс в согласии в своей ситуации и свои реплики. Пока черта не раскрыта, в разборе согласия она видна как \"что-то в ней, чего ты пока не понимаешь\"." },
    en: { title: "Hidden leanings", what: "Things about her you learn as you go: likes being watched, gives in to pushing, cares about size, the secret excites her, money persuades her, a cruel streak and others.", to: "Each adds to consent in its own situation and brings its own lines. Until it is revealed it shows in the consent breakdown as \"something in her you do not understand yet\"." } },
  { id: "attrs", group: "her",
    ru: { title: "Обаяние, ум, выносливость, самообладание", what: "Врождённые качества. Обаяние - больше чаевых. Ум - лучше скрывает. Выносливость - меньше устаёт. Самообладание - меньше раздражается, пугается и стыдится." },
    en: { title: "Charm, wit, stamina, composure", what: "What she was born with. Charm - more tips. Wit - she hides things better. Stamina - she tires less. Composure - less annoyance, fear and shame." } },
  { id: "presets", group: "her",
    ru: { title: "Пресеты жены", what: "Пресет - только стартовый набор ползунков и черт. Дальше игра смотрит на сами ползунки, а не на имя пресета: две жены с одинаковыми числами ведут себя одинаково." },
    en: { title: "Wife presets", what: "A preset is only a starting set of sliders and leanings. From then on the game reads the sliders, not the preset's name." } },
  // --- state
  { id: "energy", group: "state",
    ru: { title: "Энергия", what: "Её силы на сегодня.", from: "Тратится работой и сексом, возвращается сном и отдыхом.", to: "Без сил она отказывает и уходит наверх, зал остаётся на тебе. У тебя свои силы: без сна они кончаются, и ты засыпаешь на несколько часов." },
    en: { title: "Energy", what: "What she has left for today.", from: "Spent on work and sex, restored by sleep and rest.", to: "With none left she refuses and goes upstairs, and the floor is yours. You have your own: without sleep it runs out and you drop off for a few hours." } },
  { id: "mood", group: "state", see: ["tips", "consent"],
    ru: { title: "Настроение", what: "Как ей сегодня.", from: "Внимание, подарки, хороший вечер поднимают; приставания, отказы с твоей стороны, усталость и обиды опускают.", to: "Чаевые, согласие, простит ли она тебе долг." },
    en: { title: "Mood", what: "How her day is going.", from: "Attention, gifts and a good evening lift it; pestering, being turned down, tiredness and resentment lower it.", to: "Tips, consent, whether she lets a debt of yours go." } },
  { id: "arousal", group: "state", see: ["consent", "crowd"],
    ru: { title: "Возбуждение", what: "Насколько она заведена прямо сейчас.", from: "Флирт, касания, взгляды зала, сам акт. Спадает после оргазма и со временем.", to: "Сильный плюс в согласии, особенно в разгаре сцены: следующий шаг и следующий мужчина даются легче." },
    en: { title: "Arousal", what: "How worked up she is right now.", from: "Flirting, touches, the room watching, the act itself. Drops after she comes and with time.", to: "A strong plus in consent, most of all in the middle of a scene: the next step and the next man come easier." } },
  { id: "drunk", group: "state",
    ru: { title: "Опьянение", what: "Сколько она выпила за вечер.", to: "Плюс в согласии, сильнее с чертой \"выпив, теряет тормоза\". Пьяный гость тоже считается отдельно." },
    en: { title: "Drunk", what: "How much she has had tonight.", to: "A plus in consent, stronger with the \"loose when tipsy\" leaning. A drunk guest counts on his own." } },
  { id: "frustration", group: "state", see: ["solo", "toys", "power"],
    ru: { title: "Неудовлетворённость", what: "Сколько ночей и раз она осталась ни с чем.", from: "Растёт, когда ты кончил раньше, не довёл, не пришёл. Падает от её оргазмов - с тобой, с гостем или наедине.", to: "Толкает её к игрушкам и к другим мужчинам, даёт ей власть над тобой, с какого-то уровня она приходит ночью сама." },
    en: { title: "Frustration", what: "How many nights and times she was left with nothing.", from: "Grows when you finish early, do not get her there, do not come to her. Drops with her orgasms - with you, a guest or alone.", to: "Pushes her to toys and to other men, gives her power over you, and past some point she comes to you at night herself." } },
  { id: "satisfied", group: "state",
    ru: { title: "Удовлетворена", what: "Она только что получила своё.", to: "Какое-то время ей никто не нужен: минус в согласии и у гостей, и у тебя." },
    en: { title: "Satisfied", what: "She has just had hers.", to: "For a while she needs nobody: a minus in consent for guests and for you." } },
  { id: "feelings", group: "state", see: ["consent"],
    ru: { title: "Чувства", what: "Злость на тебя, презрение, вина, стыд, тоска, отвращение, страх, гордость, нежность, восторг. Возникают от событий и гаснут со временем.", to: "Одна строка в согласии (\"что она сейчас чувствует\"), её тон и реплики. Вина после измены делает её ласковее с тобой, презрение - жёстче." },
    en: { title: "Feelings", what: "Anger at you, contempt, guilt, shame, longing, disgust, fear, pride, tenderness, delight. They come from events and fade with time.", to: "One line in consent (\"what she feels right now\"), her tone and her lines. Guilt after cheating makes her gentler with you, contempt makes her harder." } },
  { id: "annoy", group: "state",
    ru: { title: "Раздражение", what: "Насколько её достали - ты или гости.", from: "Повторные просьбы после отказа, приставания, грубость. Проходит само.", to: "Минус в согласии (\"её уже достали\", \"он её уже достал\"), резкие ответы." },
    en: { title: "Annoyance", what: "How fed up she is - with you or with the guests.", from: "Asking again after a no, pestering, rudeness. Passes on its own.", to: "A minus in consent, sharp answers." } },
  // --- pair
  { id: "desire", group: "pair", see: ["bed"],
    ru: { title: "Желание к тебе", what: "Насколько она хочет именно тебя.", from: "Хорошие ночи и внимание поднимают; ночи ни с чем, сравнение с гостями и обиды опускают.", to: "Согласие с тобой, тянется ли сама, удержит ли тебя в себе, пожалеет ли, когда она ведёт." },
    en: { title: "Desire for you", what: "How much she wants you in particular.", from: "Good nights and attention lift it; empty nights, comparing you to guests and resentment lower it.", to: "Consent with you, whether she reaches for you, whether she is kind when she leads." } },
  { id: "resent", group: "pair",
    ru: { title: "Обида", what: "Что она тебе не простила.", from: "Продавил после отказа, ворвался, не сдержал слово, забрал ведение, выгнал того, кто ей нравился.", to: "Минус в согласии с тобой; с чертой \"обиды толкают к другим\" - плюс с гостями. С обидой она чаще покупает себе игрушку." },
    en: { title: "Resentment", what: "What she has not forgiven you.", from: "Pushing after a no, barging in, a broken promise, taking the lead back, sending away a man she liked.", to: "A minus in consent with you; with the right leaning, a plus with guests. Resentful, she buys herself a toy more readily." } },
  { id: "trust", group: "pair", see: ["honesty"],
    ru: { title: "Доверие", what: "Верит ли она, что с тобой можно быть откровенной.", from: "Сдержанные обещания, защита от назойливого гостя, спокойная реакция на рассказ. Падает от нарушенного слова и давления.", to: "Расскажет ли сама, строка в согласии с тобой." },
    en: { title: "Trust", what: "Whether she believes she can be open with you.", from: "Kept promises, standing up for her, a calm reaction to what she tells you. Drops with a broken word and with pressure.", to: "Whether she tells you things, a line in consent with you." } },
  { id: "power", group: "pair", see: ["lead", "owes", "cage", "nights"],
    ru: { title: "Её власть над тобой", what: "Кто в паре решает. Начинается с нуля.", from: "Растёт от твоих провалов в постели, от приставаний, от твоих отказов ей, от дня с мужчиной крупнее тебя, от того, что ты всё знаешь и терпишь. Немного падает, когда она прощает долг.", to: "Её тон (просит - предлагает - говорит - приказывает), берёт ли ведение и отдаст ли его обратно, её ночи, клетка, жёсткие встречные предложения, испорченные финалы." },
    en: { title: "Her power over you", what: "Who decides in the couple. Starts at zero.", from: "Grows with your failures in bed, with pestering, with turning her down, with a day spent with a bigger man, with you knowing and putting up with it. Drops a little when she forgives a debt.", to: "Her tone (asks - suggests - says - orders), whether she takes the lead and gives it back, her nights, the cage, hard counter-offers, ruined endings." } },
  { id: "owes", group: "pair", see: ["power", "endings"],
    ru: { title: "Долги", what: "Счёт того, что ты ей должен за ночи: кончил рано, оставил ни с чем, приставал, отказал.", from: "Гасится, если в ту же ночь довёл дело до конца, или она сама прощает в хороший день.", to: "Пока власти мало - это только её мысли. Потом она взыскивает: приходит \"наказать\", и испорченный финал тем вероятнее, чем больше долг. Выключается пунктом \"Она ведёт\"." },
    en: { title: "What you owe her", what: "Her count of nights owed: you came early, left her wanting, pestered, turned her down.", from: "Cleared if you make it up the same night, or she lets one go on a good day.", to: "With little power it is only her thoughts. Later she collects: she comes \"to punish\", and a ruined ending is likelier the more is owed. Off with the \"She leads\" switch." } },
  { id: "mode", group: "pair", see: ["suspicion", "honesty"],
    ru: { title: "Скрытый и открытый брак", what: "Скрытый: она прячет от тебя, спрашивает разрешения только до касаний, дальше молчит или отказывается сама. Открытый: ты знаешь, она рассказывает, можно смотреть, присоединяться, звать гостей.", from: "Переход только в одну сторону: поймал её, она призналась, или подозрение дошло до предела.", to: "Что ты видишь, какие действия есть в меню, какими словами написаны строки." },
    en: { title: "Hidden and open marriage", what: "Hidden: she hides it from you, asks leave only up to touching, beyond that keeps quiet or refuses on her own. Open: you know, she tells you, you may watch, join, wave guests over.", from: "It only goes one way: you catch her, she confesses, or suspicion reaches the top.", to: "What you see, which actions the menu has, how the lines are worded." } },
  { id: "suspicion", group: "pair", see: ["mode", "marks"],
    ru: { title: "Подозрение", what: "Насколько ты догадываешься, в скрытом браке.", from: "Следы на ней, пустая кровать ночью, оговорки гостей, телефон, её вид после. Каждый день немного спадает. Твой стиль (наивный, поощряющий, ревнивый) умножает прирост.", to: "На пределе брак становится открытым. Можно спросить её прямо - признается или отопрётся." },
    en: { title: "Suspicion", what: "How much you have guessed, in a hidden marriage.", from: "Marks on her, an empty bed at night, a guest's slip, her phone, how she looks afterwards. Fades a little each day. Your style (naive, encouraging, jealous) multiplies the gain.", to: "At the top the marriage becomes open. You can ask her straight - she admits it or denies it." } },
  { id: "terms", group: "pair", see: ["consent"],
    ru: { title: "Чего ты хочешь, можно и нельзя", what: "Пожелания (какой ей быть) держатся, пока их повторяешь, и слабеют без повторения. Разрешения и запреты - по одной вещи с другими мужчинами. Обещания нужно сдержать в срок.", to: "Строки в согласии: \"что, по её мнению, ты разрешаешь\", \"ты сегодня этого хотел\". За спиной она держит запрет по своей честности." },
    en: { title: "What you want, allowed and not", what: "Wishes (how she should be) last while you repeat them and fade when you do not. Permissions and bans cover one thing with other men each. Promises have to be kept in time.", to: "Lines in consent: \"what she thinks you allow\", \"you wanted this today\". Behind your back she keeps a ban as far as her honesty goes." } },
  // --- guests
  { id: "consent", group: "guests", see: ["ladder", "inspector"],
    ru: { title: "Согласие: как она решает", what: "На каждое предложение складываются плюсы и минусы, итог - охотно, нехотя или отказ.", from: "Плюсы: возбуждение, выпила, открытость, либидо, он ей нравится, его обаяние, уже было, деньги, её вкусы и скрытые черты, твоё разрешение или просьба, уже в процессе, сама начала. Минусы: верность, слишком торопится, давит, видят другие, муж рядом, устала, только что получила своё, едва знакомы, достали, натёрто, размер не по ней.", to: "Что произойдёт дальше. Полный разбор по строкам показывает инспектор и карточка \"почему\" под картинкой." },
    en: { title: "Consent: how she decides", what: "Every proposal adds up pluses and minuses; the result is eager, hesitant or a no.", from: "Pluses: arousal, drink, openness, libido, she likes him, his charm, it has happened before, money, her tastes and leanings, your permission or wish, already at it, she started it. Minuses: fidelity, he is rushing, he is pushing, others can see, husband nearby, tired, just had hers, barely know him, fed up, sore, a size beyond her.", to: "What happens next. The inspector and the \"why\" card under the picture show it line by line." } },
  { id: "ladder", group: "guests", see: ["consent"],
    ru: { title: "Лестница актов", what: "Акты стоят по ступеням: разговор, флирт, касания, поцелуй, руки, рот, секс, анал. Гость поднимается на одну ступень за раз; прыжок через ступени - минус \"слишком торопится\".", to: "Что уже было с этим гостем, запоминается: в следующий раз он начинает ближе к тому же, и это плюс в согласии." },
    en: { title: "The ladder of acts", what: "Acts stand on steps: talk, flirting, touching, a kiss, hands, mouth, sex, anal. A guest climbs one step at a time; jumping steps costs him \"he is rushing\".", to: "What has happened with a guest is remembered: next time he starts closer to it, and it is a plus in consent." } },
  { id: "patron", group: "guests", see: ["tips"],
    ru: { title: "Гость: интерес, симпатия, жар", what: "Интерес - насколько он пришёл ради неё. Симпатия - что она о нём думает. Жар - насколько он заведён сегодня.", from: "Интерес растёт от её внимания, показов и от того, что он видел. Симпатия - от хорошего обращения и её оргазмов с ним. Жар - от вечера, падает после того, как он кончил.", to: "Интерес - чаевые и настойчивость. Симпатия - согласие. Жар - когда он попробует следующий шаг и подключится ли к сцене." },
    en: { title: "A guest: interest, liking, heat", what: "Interest - how much he came for her. Liking - what she thinks of him. Heat - how worked up he is tonight.", from: "Interest grows with her attention, with what she shows and what he has seen. Liking - with good manners and her orgasms with him. Heat - through the evening, drops once he has come.", to: "Interest - tips and persistence. Liking - consent. Heat - when he tries the next step and whether he joins a scene." } },
  { id: "tips", group: "guests", see: ["outfits", "money"],
    ru: { title: "Чаевые и деньги гостя", what: "Чаевые зависят от его щедрости и интереса, её настроения, обаяния, наряда, манеры, от того, раздета ли она, стоишь ли ты за баром, от чистоты и интерьера.", to: "Гость не платит за каждый акт: он пробует, она решает, насколько далеко, деньги приходят в конце. Деньги на столе - отдельный плюс в согласии." },
    en: { title: "Tips and a guest's money", what: "Tips depend on his generosity and interest, her mood, charm, outfit, manner, whether she is undressed, whether you are behind the bar, on cleanliness and the interior.", to: "A guest does not pay per act: he tries, she decides how far, the money comes at the end. Money on the table is its own plus in consent." } },
  { id: "crowd", group: "guests", see: ["arousal", "gossip"],
    ru: { title: "Зрители и группа", what: "Если сцена идёт на виду, гости подходят смотреть. Заведённый зритель может попроситься к ней; если она смелая и возбуждена - позовёт сама. В открытом браке позвать можешь и ты.", from: "Каждый следующий мужчина - отдельное согласие, в разгаре оно даётся легче. Место для него выбирается по тому, что свободно.", to: "После сцены у всех, кто смотрел, растёт интерес, по городу идут сплетни. Присоединение выключается пунктом \"Гости присоединяются\", зрители смотрят всегда." },
    en: { title: "Watchers and groups", what: "When a scene is in plain sight, guests come over to watch. A worked-up watcher may ask to join; bold and aroused, she waves one in herself. In an open marriage you can invite one too.", from: "Each further man is a consent of his own, easier in the thick of it. His place is whatever is free.", to: "Afterwards everyone who watched wants her more and the town talks. Joining is off with the \"Guests join\" switch; watching is always on." } },
  { id: "dares", group: "guests", see: ["openness"],
    ru: { title: "Поручения на вечер", what: "\"Спорим, не сможешь\": поцеловать, сесть на колени, дать потрогать, танец, стриптиз, шот с тела, показать грудь, пройти голой. Несколько за вечер.", to: "Согласится или нет - по её открытости и причине, которую ты назвал. Достаточно открытая, выпившая и заведённая покажет себя и без просьбы." },
    en: { title: "Dares for the evening", what: "\"Bet you won't\": a kiss, his lap, letting him touch, a dance, a striptease, a body shot, a flash, a walk naked. A few an evening.", to: "Whether she does it turns on her openness and the reason you give. Open, tipsy and worked up enough, she shows herself unasked." } },
  { id: "lodgers", group: "guests",
    ru: { title: "Жильцы и ночь", what: "Гость может снять номер. К закрытию остальные расходятся, жилец остаётся наверху. Она заходит к жильцам вечером и утром, ночью может уйти к тому, кто ей нравится.", to: "Проснёшься ли ты - случай; в скрытом браке пустая кровать добавляет подозрение." },
    en: { title: "Lodgers and the night", what: "A guest can rent a room. At closing the others leave, a lodger stays upstairs. She looks in on lodgers in the evening and morning, and at night may slip out to one she likes.", to: "Whether you wake is chance; in a hidden marriage an empty bed adds suspicion." } },
  { id: "gossip", group: "guests",
    ru: { title: "Сплетни", what: "Что о ней говорит город.", from: "Растут от сцен при свидетелях.", to: "Больше гостей приходит \"за этим\", часть тех, кто хотел просто поужинать, перестаёт ходить." },
    en: { title: "Gossip", what: "What the town says about her.", from: "Grows with scenes that had witnesses.", to: "More guests come \"for that\"; some who only wanted supper stop coming." } },
  // --- body
  { id: "sizes", group: "body", see: ["stretch", "sizetaste"],
    ru: { title: "Размеры", what: "У тебя размер небольшой, у гостей заметно больше, изредка приходят очень крупные. Она привыкла к тебе.", to: "Размер больше привычного - бросок: любопытство против готовности тела. Не вышло - она предложит другое (рука, рот, бёдра) и запомнит размер, который не взяла." },
    en: { title: "Sizes", what: "Yours is small, the guests' clearly bigger, now and then a very big man comes in. She is used to you.", to: "A size above what she is used to is a roll: curiosity against what her body is ready for. If it does not go, she offers something else (hand, mouth, thighs) and remembers the size she could not take." } },
  { id: "stretch", group: "body", see: ["sizes", "toys"],
    ru: { title: "Растяжение", what: "К какому размеру привыкло её тело, отдельно спереди и сзади.", from: "Растёт от каждого раза с размером больше привычного - с гостем или с игрушкой. Без практики медленно возвращается, но часть остаётся навсегда.", to: "Какой размер она возьмёт без броска, её мысли и реплики о том, что тебя она чувствует хуже. Крупные планы растянутости выключаются пунктом \"Растянутость\"." },
    en: { title: "Stretch", what: "What size her body is used to, front and back apart.", from: "Grows each time with a size above the usual - a guest or a toy. Without practice it slowly comes back, but part stays for good.", to: "What she takes without a roll, her thoughts and lines about feeling you less. The close-ups are off with the \"Gaping\" switch." } },
  { id: "sizetaste", group: "body", see: ["sizes", "solo"],
    ru: { title: "Вкус к размеру", what: "Насколько размер у неё в голове.", from: "Растёт, когда с мужчиной крупнее тебя она кончила, когда увидела чужой размер, от фантазий и игрушек больше твоего.", to: "Тянет её в секс-шоп и к крупным гостям, строка в согласии про размер, анал наедине." },
    en: { title: "Taste for size", what: "How much size is on her mind.", from: "Grows when a bigger man made her come, when she has seen what other men have, with fantasies and toys bigger than you.", to: "Draws her to the sex shop and to big guests, the size line in consent, the back way on her own." } },
  { id: "sore", group: "body",
    ru: { title: "Натёртость", what: "Сколько раз за день и какого размера - тело устаёт, отдельно по местам.", to: "Минус в согласии на то же место, она сама сворачивает к другому. Проходит за ночь." },
    en: { title: "Soreness", what: "How many times a day and what size - her body tires, place by place.", to: "A minus in consent for the same place; she turns to another. Gone by morning." } },
  { id: "marks", group: "body", see: ["suspicion"],
    ru: { title: "Следы", what: "Сперма на ней и в ней держится какое-то время, пока не смоет. Куда кончают - решают акт, твои запреты и её согласие.", to: "Видны на картинке и в крупных планах; в скрытом браке ты можешь их заметить. Внутри - следующему легче. Места \"на лицо\", \"в рот\", \"внутрь\" выключаются своими пунктами." },
    en: { title: "Marks", what: "Cum on her and in her lasts a while, until she washes. Where it goes is decided by the act, your bans and her consent.", to: "It shows in the picture and the close-ups; in a hidden marriage you may notice it. Inside her, the next man goes in easier. Face, mouth and inside each have a switch." } },
  { id: "toys", group: "body", see: ["solo", "stretch"],
    ru: { title: "Игрушки и секс-шоп", what: "Она покупает игрушки на свои чаевые: первую, когда ей не хватает, следующую - на ступень больше, когда прежняя перестала ощущаться. Можешь купить и подарить сам, сходить вместе.", to: "Так её тело меняется и в верной игре. Часть игрушек годится и для тебя. Покупки и игрушки на ней выключаются пунктом \"Игрушки на ней\"; сам поход в секс-шоп остаётся." },
    en: { title: "Toys and the sex shop", what: "She buys toys from her own tips: the first when she is left wanting, the next a step bigger once the old one does nothing. You can buy one as a gift or go together.", to: "This is how her body changes even in a faithful game. Some toys serve for you as well. Buying and toys on her are off with the \"Toys on her\" switch; the trip to the shop stays." } },
  { id: "solo", group: "body", see: ["frustration", "toys"],
    ru: { title: "Она одна", what: "Днём, пока тебя нет в спальне, или ночью рядом с тобой. С игрушкой или пальцами.", from: "Чаще при высокой неудовлетворённости и либидо.", to: "Снимает неудовлетворённость. Фантазии о других понемногу поднимают открытость и вкус к размеру и снижают верность. Зайдёшь - либо выставит, либо продолжит при тебе." },
    en: { title: "On her own", what: "By day while you are out of the bedroom, or at night beside you. With a toy or her fingers.", from: "More often when frustration and libido are high.", to: "Takes frustration off. Fantasies about others slowly raise openness and taste for size and lower fidelity. Walk in and she either sends you out or carries on in front of you." } },
  // --- bed
  { id: "bed", group: "bed", see: ["desire", "endings"],
    ru: { title: "Секс с ней", what: "У каждого своя шкала до оргазма. Темп, смена акта, слова двигают обе. Кончил раньше, обмяк, оставил её ни с чем - это запоминается.", to: "Хорошая ночь поднимает желание. Провал - неудовлетворённость, её власть и долг. Она может сама попросить другое или предложить встречное вместо того, что просил ты." },
    en: { title: "Sex with her", what: "Each of you has a scale to orgasm. Pace, a change of act and words move both. Coming early, going soft, leaving her with nothing are remembered.", to: "A good night lifts desire. A failure means frustration, her power and a debt. She may ask for something else or counter what you asked for." } },
  { id: "lead", group: "bed", see: ["power", "endings"],
    ru: { title: "Она ведёт", what: "С властью и уверенностью она сама берёт ведение, или ты отдаёшь. Тогда она выбирает акт и темп, держит тебя на грани, решает, когда тебе можно.", to: "Забрать ведение назад при большой власти может не получиться. Просьба \"пожалуйста\" работает не всегда. Выключается пунктом \"Она ведёт\"." },
    en: { title: "She leads", what: "With power and confidence she takes the lead herself, or you hand it over. Then she picks the act and the pace, holds you at the edge, decides when you may.", to: "With enough power taking it back may fail. \"Please\" does not always work. Off with the \"She leads\" switch." } },
  { id: "endings", group: "bed", see: ["lead", "owes"],
    ru: { title: "Концовки, когда ведёт она", what: "Обычная, в неё, испорченный оргазм, поцелуй со спермой, \"убери за собой\".", from: "Испорченный - от долга и от её власти, никогда в ночь-награду. Остальные - от власти и открытости.", to: "Каждая выключается своим пунктом в \"Что показывать\"." },
    en: { title: "Endings when she leads", what: "Plain, inside her, a ruined orgasm, a snowball kiss, \"clean up after yourself\".", from: "Ruined comes from what you owe and from her power, never on a reward night. The others from power and openness.", to: "Each has its own switch in \"What to show\"." } },
  { id: "nights", group: "bed", see: ["power", "lead"],
    ru: { title: "Её ночи", what: "С некоторой власти ночь иногда решает она: дразнит и не даёт, садится на лицо, игнорирует (в открытом браке), или сеанс - \"это или ничего\".", to: "В такую ночь ты не просишь. Чем больше власть, тем чаще. Выключается пунктом \"Она ведёт\"; отдельные акты - своими пунктами." },
    en: { title: "Her nights", what: "From some power on, now and then the night is hers: she teases and denies, sits on your face, ignores you (open marriage), or a session - \"this or nothing\".", to: "On such a night you do not ask. The more power, the more often. Off with the \"She leads\" switch; single acts with their own." } },
  { id: "games", group: "bed", see: ["power", "nights", "goods", "kinks"],
    ru: { title: "Её игры с тобой", what: "Короткие сцены, которые она затевает сама: меряет линейкой, сравнивает с мизинцем или со своей игрушкой, смеётся, жалеет, дрочит двумя пальцами, глядя в телефон; пользуется тобой, пока ты спишь, или будит, доводит до края и засыпает. Когда ты упал или кончил сразу - у неё есть на это слова.", from: "Нужна её власть над тобой (чем больше, тем чаще и жёстче) и включённое \"она ведёт\". Игра начинается вечером после закрытия, если ночь ещё ничем не занята. Сравнение с гостем вслух - только когда между вами всё открыто; иначе это остаётся её мыслью.", to: "Понемногу растят её власть, бьют по твоей уверенности, заводят тебя. Утром - свои сцены: стояк, проверка замка, отчёт о вчерашнем госте." },
    en: { title: "Her games with you", what: "Short scenes of her own making: she measures you with a ruler, compares you to her little finger or to her toy, laughs, pities, strokes you with two fingers while looking at her phone; she uses you while you sleep, or wakes you, takes you to the edge and goes back to sleep. When you go soft or come at once, she has words for it.", from: "They need her power over you (the more, the oftener and harsher) and \"she leads\" switched on. A game starts in the evening after closing, if the night is not taken up by something else. Comparing you to a guest aloud happens only once everything is in the open; otherwise it stays her thought.", to: "They add a little to her power, cut into your confidence and work you up. The morning has scenes of its own: you wake hard, the lock is checked, the count of yesterday's guest is read out." } },
  { id: "goods", group: "bed", see: ["games", "toys"],
    ru: { title: "Аптека и полка рядом с игрушками", what: "Спрей-задержка и помпа - твои: с первым ты держишься дольше до утра, со второй до утра чуть больше (и она это заметит). Капли - для неё: пьёт сама, когда хочет вечер полегче. Снотворное и гель она покупает сама и тебе не показывает: после таблетки в чае ты не проснёшься ночью, после геля хватает одного касания.", to: "Товары покупаются в городе: аптечное - в магазинах, остальное - там же, где игрушки. Всё это выключается выключателями." },
    en: { title: "The pharmacy and the shelf by the toys", what: "The delay spray and the pump are yours: with the first you last longer until the morning, with the second there is a little more of you until the morning (and she will notice). The drops are for her: she takes them herself when she wants an easier evening. The sleeping pills and the gel she buys herself and does not show you: after a pill in your tea you do not wake at night, after the gel one touch is enough.", to: "Bought in town: the pharmacy things in the shops, the rest where the toys are. All of it can be switched off." } },
  { id: "hole", group: "guests", see: ["consent", "mode", "kinks"],
    ru: { title: "Дыра в стене", what: "Последняя кабинка туалета кафе. Она уходит туда на десять-тридцать минут, гости подходят с другой стороны по одному; тот, кто уже был, может кивнуть следующему. Рот, рука, при большой открытости - прижимается к стенке.", from: "Нужны её открытость, хотя бы один гость, с которым уже доходило до рта, и (пока всё скрыто) невысокая верность. В открытом браке она говорит, куда идёт, и может позвать тебя смотреть с её стороны. В скрытом может шепнуть, что это сюрприз только для тебя, - а кто был у этой дыры до тебя и кто придёт после, знает только она.", to: "Чаевые ей, опыт и растяжение ей, память гостям. Выключается в разделе \"Групповое\"." },
    en: { title: "The hole in the wall", what: "The last cabin of the cafe toilet. She goes there for ten to thirty minutes and guests come to the other side one at a time; a man who has been may nod the next one over. Her mouth, her hand, and with enough openness she backs up to the wall.", from: "It takes her openness, at least one guest she has already had in her mouth, and (while things are hidden) not too much fidelity. With nothing hidden she says where she is going and may call you in to watch from her side. In a hidden marriage she may whisper that it is a surprise for you alone - and who was at that hole before you, and who comes after, only she knows.", to: "Tips for her, practice and stretch for her, a memory for the guests. Switched off under \"Group\"." } },
  { id: "week", group: "cafe", see: ["time", "evening"],
    ru: { title: "Неделя и часы", what: "Кафе открыто с трёх до одиннадцати. После закрытия остаётся длинный вечер: чай на кухне, сериал, разговор, постель, её игры - она засыпает около двух. Воскресенье - выходной: двери закрыты, день ваш, вечер дома начинается в девять.", to: "В воскресенье нет выручки, а аренда идёт. Взнос по долгу - по субботам." },
    en: { title: "The week and the hours", what: "The cafe is open from three to eleven. After closing there is a long evening: tea in the kitchen, a series, talk, the bed, her games - she falls asleep around two. Sunday is the day off: the doors stay shut, the day is yours, the evening at home starts at nine.", to: "No takings on Sunday, and the rent still runs. The loan instalment falls on Saturdays." } },
  { id: "cage", group: "bed", see: ["power"],
    ru: { title: "Клетка", what: "Надевает она, в постели, это её инициатива. Каждое утро решает, оставить или снять.", to: "В клетке тебе доступно только то, что не требует тебя самого. Можно попросить снять - поможет ли, зависит от того, у кого ключ. Выключается пунктом \"Клетка\"." },
    en: { title: "The cage", what: "She puts it on, in bed, on her own initiative. Every morning she decides whether it stays.", to: "Locked up, you have only what needs nothing of you. You can ask her to take it off - whether that helps depends on who holds the key. Off with the \"Chastity\" switch." } },
  { id: "him", group: "bed",
    ru: { title: "Ты", what: "Силы, возбуждение, ночи без разрядки.", from: "Возбуждение растёт от того, что видишь и слышишь, и от ночей без разрядки.", to: "Заведённый, ты кончаешь быстрее. Можно снять напряжение самому, пока она не рядом - она может застать." },
    en: { title: "You", what: "Energy, arousal, nights without release.", from: "Arousal grows with what you see and hear and with nights without release.", to: "Worked up, you come sooner. You can see to yourself while she is elsewhere - she may walk in." } },
  // --- cafe
  { id: "money", group: "cafe",
    ru: { title: "Деньги и долг", what: "Касса кафе и её собственный кошелёк с чаевыми - разные вещи. На кафе висит долг с регулярным платежом.", to: "Из кассы - закупки, реклама, подарки, взнос. Из своего кошелька она покупает наряды и игрушки." },
    en: { title: "Money and the debt", what: "The till and her own purse of tips are separate. The cafe carries a debt with a regular payment.", to: "The till pays for supplies, flyers, gifts, the installment. From her purse she buys outfits and toys." } },
  { id: "house", group: "cafe", see: ["tips"],
    ru: { title: "Запасы, чистота, репутация", what: "Запасы кончаются - нечего подавать. Чистота и интерьер влияют на чаевые. Репутация - сколько гостей придёт.", from: "Закупай и убирай днём. Репутация падает, когда гость ушёл недовольным или увидел то, за чем не приходил." },
    en: { title: "Supplies, cleanliness, reputation", what: "Out of supplies means nothing to serve. Cleanliness and the interior move tips. Reputation is how many guests come.", from: "Buy and clean by day. Reputation drops when a guest leaves unhappy or sees what he did not come for." } },
  { id: "outfits", group: "cafe", see: ["openness", "tips"],
    ru: { title: "Наряды", what: "Каждый наряд требует своей открытости; смелее наряд - больше чаевых и внимания. Попросить можно и раздеться.", to: "Одета, как ты просил, - она весь вечер это чувствует: плюс в согласии. Чуть не дотягивает по открытости - может купить наряд сама." },
    en: { title: "Outfits", what: "Each outfit asks for its own openness; a bolder one means more tips and attention. You can also ask her to undress.", to: "Dressed as you asked, she feels it all evening: a plus in consent. Nearly bold enough, she may buy an outfit herself." } },
  // --- game
  { id: "time", group: "game",
    ru: { title: "Время и ожидание", what: "День идёт по часам: день, смена, ночь. Обычное ожидание - 5, 15, 60 минут; в сцене - 1, 5, 15.", to: "Ожидание прерывается, когда меняется акт, приходит концовка или что-то случается." },
    en: { title: "Time and waiting", what: "The day runs by the clock: afternoon, shift, night. Ordinary waits are 5, 15, 60 minutes; in a scene 1, 5, 15.", to: "A wait stops when the act changes, an ending comes or something happens." } },
  { id: "sight", group: "game", see: ["mode"],
    ru: { title: "Что ты видишь", what: "Ты видишь то, что происходит в твоей комнате; о соседней - только звуки. Прозрачный режим показывает игроку всё, муж при этом по-прежнему не знает.", to: "Строки, которых муж не видел, в журнале помечены." },
    en: { title: "What you see", what: "You see what happens in your room; of the next one only sounds. The see-everything view shows the player all of it while the husband still does not know.", to: "Lines the husband did not see are marked in the journal." } },
  { id: "kinks", group: "game",
    ru: { title: "Что показывать", what: "Переключатели в новой игре и в меню: анал, фемдом, групповое, сперма, растяжение, игрушки, напоказ - целиком или по пунктам. Менять можно в любой момент.", to: "Выключенное не предлагается, не случается и не рисуется. Душ, она одна, секс-шоп, зрители и \"попросить раздеться\" работают всегда." },
    en: { title: "What to show", what: "Switches in a new game and in the menu: anal, femdom, group, cum, stretch, toys, exhibition - whole or item by item. Change them any time.", to: "What is off is not offered, does not happen and is not drawn. Her shower, her alone, the sex shop, watchers and \"ask her to undress\" are always on." } },
  { id: "pics", group: "game",
    ru: { title: "Картинки", what: "Игра описывает сцену ключом (кто, где, что, во что одета, следы) и берёт из пака кадр с этим ключом. Одно состояние - один кадр.", to: "Нет точного кадра - берётся ближайший той же сцены, иначе её портрет. Рядом с картинкой - крупные планы того, что только что случилось." },
    en: { title: "Pictures", what: "The game describes a scene with a key (who, where, what, what she wears, marks) and takes the frame with that key from the pack. Same state, same frame.", to: "With no exact frame the nearest of the same scene is used, otherwise her portrait. Close-ups of what has just happened go beside it." } },
  { id: "hernights", group: "bed", see: ["lead", "power", "frustration"],
    ru: { title: "Её ночи и её инициатива", what: "Она сама начинает: садится сверху, тянет твою голову вниз, а с властью - и то, что делается с тобой (палец, игрушка, страпон, ноги, сесть на лицо, дразнить). Её ночи идут шагами по минутам, короткое ожидание останавливается на каждом шаге.", from: "Чем сильнее она хочет тебя, чем увереннее в себе и чем больше у неё власти. Она помнит свои последние выборы и редко повторяется.", to: "Встать и уйти посреди её ночи - ответ, и она его запомнит. Переключатель \"Она ведёт\" всё это убирает." },
    en: { title: "Her nights and her initiative", what: "She starts things herself: gets on top, pulls your head down, and with power - what is done to you (a finger, a toy, a strap-on, her feet, sitting on your face, teasing). Her nights run in beats by the minute; a short wait stops on each beat.", from: "The more she wants you, the surer she is and the more power she holds. She remembers her last picks and seldom repeats.", to: "Getting up and leaving in the middle of her night is an answer, and she remembers it. The \"She leads\" switch removes all of it." } },
  { id: "yourlook", group: "pair", see: ["outfits", "terms"],
    ru: { title: "Её вид и твой ответ", what: "Когда она впервые выходит смелее, чем раньше (новый наряд, сама что-то сняла), игра ждёт твоего ответа: нравится, промолчать, переоденься, скандал.", to: "Ответ двигает то, что она считает разрешённым, и ночью она к нему возвращается. \"Одевайся смелее\" работает, только если в шкафу есть что-то смелее - она скажет, если нет." },
    en: { title: "Her look and your answer", what: "The first time she comes out bolder than before (a new outfit, something taken off on her own), the game waits for your answer: like it, say nothing, go and change, a row.", to: "The answer moves what she believes is allowed, and at night she comes back to it. \"Dress bolder\" works only if there is something bolder in the wardrobe - she tells you if there is not." } },
  { id: "aftertalk", group: "pair", see: ["terms", "mode", "honesty"],
    ru: { title: "Разговор ночью о госте", what: "То, как ты ответил на гостя днём (остановил, кивнул, промолчал), она поднимает ночью в постели. Один разговор за ночь - о самом сильном твоём ответе.", from: "Что она скажет, зависит от неё: скрытная скажет \"тебе показалось\", верная - спасибо, уверенная будет стоять на своём.", to: "Немного двигает желание, обиду и подозрение. В скрытом браке сама она рассказывает дальше прикосновений только при высокой правдивости." },
    en: { title: "The night talk about a guest", what: "How you answered a guest during the day (stopped it, nodded, said nothing) she brings up in bed at night. One talk a night - about the strongest thing you did.", from: "What she says depends on her: one who hides things says you imagined it, a faithful one thanks you, a sure one holds her ground.", to: "It moves desire, resentment and suspicion a little. In a hidden marriage she tells you of her own accord past touching only when her honesty is high." } },
  { id: "hisbody", group: "body", see: ["toys", "power", "cage"],
    ru: { title: "Твоё тело", what: "У мужа свой предел размера: тело привыкает постепенно. Слишком большая игрушка не войдёт ни наедине, ни по твоей просьбе в постели - но попытка немного учит.", from: "Растёт от каждого раза и сильнее - от размера чуть выше привычного.", to: "Какие игрушки она может на тебе использовать, её реплики о том, как ты привыкаешь. Довести себя рукой рядом с ней - сцена по минутам, и если она смотрит с усмешкой, власть уходит к ней." },
    en: { title: "Your body", what: "The husband has his own size limit: the body gets used to it step by step. A toy far too big will not go in, alone or because you asked in bed - but trying teaches a little.", from: "Grows with every time, more with a size just above the usual.", to: "Which toys she can use on you, her lines about how you are getting used to it. Finishing by hand next to her is a scene by the minute, and if she watches with a smirk, power goes to her." } },
  { id: "evening", group: "cafe", see: ["house", "gossip", "time"],
    ru: { title: "Работа в зале, уборка, вечер в городе", what: "Заказ принимается на карте: в комнате, где ты стоишь, плашка становится оранжевой. \"Работать в зале\" - ряд длительностей, как ожидание. Уборка даёт убывающую отдачу: первые минуты чистят больше всего, вылизывать до блеска невыгодно.", to: "Вечером в городе можно выпить пива с мужиками (и услышать, что говорят про кафе), пройтись или перекусить - кафе в это время работает без тебя. Мыться можно сколько угодно, польза - раз за часть дня; если она зовёт в душ, это вопрос, на который надо ответить." },
    en: { title: "Working the floor, cleaning, an evening in town", what: "An order is taken on the map: in the room you stand in the plate turns orange. \"Work the floor\" is a row of durations, like waiting. Cleaning gives diminishing returns: the first minutes clean the most, polishing is not worth it.", to: "In the evening in town you can have a beer with the men (and hear what is said about the cafe), take a walk or eat - the cafe runs without you meanwhile. You can wash as often as you like, it helps once per part of the day; when she calls you into the shower it is a question you have to answer." } },
  { id: "hints", group: "game", see: ["sight", "suspicion"],
    ru: { title: "Что ты проспал", what: "В обычном (непрозрачном) режиме её ночь без тебя не видна. Остаётся намёк: полусон и мелочь не на месте утром.", to: "Намёк ничего не утверждает. Ночной уход из спальни в скрытом браке чуть добавляет подозрения." },
    en: { title: "What you slept through", what: "In the ordinary (non-transparent) view her night without you is not shown. A hint remains: a half-dream and a small thing out of place in the morning.", to: "The hint asserts nothing. Her leaving the bedroom at night adds a little suspicion in a hidden marriage." } },
  { id: "inspector", group: "game", see: ["consent"],
    ru: { title: "Инспектор", what: "Показывает после каждого действия, какие шкалы изменились и почему, и разбор согласия по строкам.", to: "Лучший способ понять, почему она сказала \"да\" или \"нет\"." },
    en: { title: "The inspector", what: "After every action it shows which scales moved and why, and the consent breakdown line by line.", to: "The best way to see why she said yes or no." } },
];

const L = {
  ru: { title: "Справка", search: "Поиск", from: "От чего меняется", to: "На что влияет", see: "См. также", close: "Закрыть", none: "Ничего не найдено", note: "Без точных чисел: что на что влияет." },
  en: { title: "Guide", search: "Search", from: "What moves it", to: "What it moves", see: "See also", close: "Close", none: "Nothing found", note: "No exact numbers: what moves what." },
};

export function WikiDialog({ lang, onClose }: { lang: string; onClose(): void }) {
  const lg: Lang = lang === "ru" ? "ru" : "en";
  const [id, setId] = useState(E[0]!.id);
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? E.filter((e) => [e[lg].title, e[lg].what, e[lg].from ?? "", e[lg].to ?? ""].some((x) => x.toLowerCase().includes(s))) : E;
  }, [q, lg]);
  const cur = E.find((e) => e.id === id) ?? E[0]!;
  const t = L[lg];
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog wiki" onClick={(e) => e.stopPropagation()}>
        <div className="wiki-head">
          <h1>{t.title}</h1>
          <span className="muted small">{t.note}</span>
          <button onClick={onClose}>{t.close}</button>
        </div>
        <div className="wiki-body">
          <nav className="wiki-nav">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} />
            {list.length === 0 && <p className="muted small">{t.none}</p>}
            {GROUPS.map((g) => {
              const items = list.filter((e) => e.group === g.id);
              if (!items.length) return null;
              return (
                <div key={g.id}>
                  <div className="wiki-group">{g[lg]}</div>
                  {items.map((e) => (
                    <button key={e.id} className={e.id === cur.id ? "on" : ""} onClick={() => setId(e.id)}>
                      {e[lg].title}
                    </button>
                  ))}
                </div>
              );
            })}
          </nav>
          <article className="wiki-entry">
            <h2>{cur[lg].title}</h2>
            <p>{cur[lg].what}</p>
            {cur[lg].from && (
              <>
                <h3>{t.from}</h3>
                <p>{cur[lg].from}</p>
              </>
            )}
            {cur[lg].to && (
              <>
                <h3>{t.to}</h3>
                <p>{cur[lg].to}</p>
              </>
            )}
            {cur.see?.length ? (
              <p className="wiki-see">
                <span className="muted">{t.see}: </span>
                {cur.see.map((s) => {
                  const e = E.find((x) => x.id === s);
                  return e ? (
                    <button key={s} className="link" onClick={() => setId(s)}>
                      {e[lg].title}
                    </button>
                  ) : null;
                })}
              </p>
            ) : null}
          </article>
        </div>
      </div>
    </div>
  );
}
