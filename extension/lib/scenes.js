// The first accepted spelling drives the blanks and Show hint. Alternatives
// account for speech recognition, punctuation and the two Hindi scripts.
const bollywood = [
  {
    id: "control-uday",
    sceneUrl: "https://tenor.com/view/control-control-welcome-nana-patekar-control-control-uday-gif-26659725",
    title: "Welcome",
    setup: "me hovering over the app i closed eleven seconds ago",
    clue: "Uday takes a deep breath. He says the same word on either side of his name.",
    hint: "starts with “control…”",
    answers: [
      "control uday control", "control udai control", "कंट्रोल उदय कंट्रोल", "कंट्रोल उदय कन्ट्रोल",
      "कंट्रोल उदय control", "control उदय control"
    ],
    imageAlt: "Uday in sunglasses on a boat, trying to keep his cool"
  },
  {
    id: "geet",
    sceneUrl: "https://tenor.com/view/jab-we-met-kareena-kapoor-mai-apni-favourite-hoon-main-apni-favourite-hoon-im-my-own-favourite-gif-18566620",
    title: "Jab We Met",
    setup: "“whose story have you watched seven times?” me, on my own profile",
    clue: "Geet’s answer to the world. She’s her own favourite.",
    hint: "starts with “main apni…”",
    answers: [
      "main apni favourite hoon", "main apni favorite hoon", "mai apni favourite hoon",
      "mai apni favorite hoon", "main apni favourite hu", "main apni favorite hu",
      "mai apni favourite hu", "mai apni favorite hu", "mein apni favourite hoon",
      "main apni favourite hun", "main apni favorite hun", "mai apni favourite hun",
      "mai apni favorite hun", "mein apni favorite hoon", "मैं अपनी फेवरेट हूँ",
      "मैं अपनी फेवरिट हूँ", "मैं अपनी फेविरिट हूँ", "मैं अपनी फेवराइट हूँ",
      "मैं अपनी favourite हूँ", "मैं अपनी favorite हूँ"
    ],
    imageAlt: "Geet smiles confidently across the table"
  },
  {
    id: "baburao",
    sceneUrl: "https://tenor.com/view/hera-pheri-ye-baburao-ka-style-hai-baburao-babu-bhaiyaa-yeh-baburao-ka-style-hai-gif-17562978",
    title: "Hera Pheri",
    setup: "blocking a website and then opening it to check if i blocked it",
    clue: "Who gets the credit for this signature move? Say Baburao’s catchphrase.",
    hint: "starts with “yeh Baburao…”",
    answers: [
      "yeh baburao ka style hai", "ye baburao ka style hai", "yeh babu rao ka style hai",
      "ye babu rao ka style hai", "yeh baburao ka ishtyle hai", "ye baburao ka ishtyle hai",
      "ये बाबूराव का स्टाइल है", "यह बाबूराव का स्टाइल है", "ये बाबू राव का स्टाइल है",
      "यह बाबू राव का स्टाइल है", "ये बाबूराव का इस्टाइल है", "ये बाबूराव का style है"
    ],
    imageAlt: "Baburao leans in while Shyam holds his cheek"
  },
  {
    id: "gabbar",
    sceneUrl: "https://www.youtube.com/watch?v=SsSZWH9aloc",
    title: "Sholay",
    setup: "the group chat says “a few people” sent me the same reel. i need a number.",
    clue: "Gabbar wants a headcount. Ask his three-word question.",
    hint: "starts with “kitne…”",
    answers: [
      "kitne aadmi the", "kitne admi the", "kitne aadmi they", "kitne admi they",
      "kitne aadmi thay", "kitne aadmi thhe", "कितने आदमी थे", "कितने आदमी थें"
    ],
    imageAlt: "Gabbar questions his men among the rocks"
  },
  {
    id: "picture",
    sceneUrl: "https://tenor.com/view/picture-abhi-baki-hai-mere-dost-shah-rukh-khan-om-shanti-om-gif-13437702642740154658",
    title: "Om Shanti Om",
    setup: "me closing my laptop at six. the spreadsheet i forgot about",
    clue: "Om tells his friend the movie isn’t over yet. Give him the full six words.",
    hint: "starts with “picture abhi…” and ends with “mere dost”",
    answers: [
      "picture abhi baaki hai mere dost", "picture abhi baki hai mere dost",
      "picture abhi baaki hai mere dosth", "picture abhi baki hai mere dosth",
      "पिक्चर अभी बाकी है मेरे दोस्त", "picture अभी बाकी है मेरे दोस्त"
    ],
    imageAlt: "Om holds up a bottle during his impromptu speech"
  },
  {
    id: "simran",
    sceneUrl: "https://www.youtube.com/watch?v=lNhZpUfB0Xo",
    title: "Dilwale Dulhania Le Jayenge",
    setup: "my laptop, finally letting me go outside for chai",
    clue: "“Ja Simran ja…” Finish Bauji’s line at the station. Go live your life.",
    hint: "the last four words start with “jee le…”",
    answers: [
      "jee le apni zindagi", "ji le apni zindagi", "jee le apni jindagi", "ji le apni jindagi",
      "ja simran ja jee le apni zindagi", "jaa simran jaa jee le apni zindagi",
      "ja simran ja ji le apni zindagi", "जी ले अपनी जिंदगी", "जी ले अपनी जिन्दगी",
      "जा सिमरन जा जी ले अपनी जिंदगी", "जा सिमरन जा जी ले अपनी जिन्दगी"
    ],
    imageAlt: "Bauji looks at Simran on the railway platform"
  },
  {
    id: "mogambo",
    sceneUrl: "https://tenor.com/view/mogambokhushhua-legendary-dialogue-actor-amrish-gif-13382768",
    title: "Mr. India",
    setup: "the algorithm when i watch a 12-minute video of a man fixing a toaster",
    clue: "The villain is pleased. Announce it in the third person.",
    hint: "three words starting with “Mogambo…”",
    answers: [
      "mogambo khush hua", "mogambo khush huwa", "mogambo khush huaa",
      "mugambo khush hua", "मोगैंबो खुश हुआ", "मोगैम्बो खुश हुआ",
      "मोगांबो खुश हुआ", "मोगेंबो खुश हुआ", "मोगाम्बो खुश हुआ", "मोगंबो खुश हुआ"
    ],
    imageAlt: "Mogambo looks down with a glint in his eye"
  },
  {
    id: "udna",
    sceneUrl: "https://www.youtube.com/watch?v=RnK9wokdySM",
    title: "Yeh Jawaani Hai Deewani",
    setup: "opened one travel reel. already checking if my passport is valid.",
    clue: "Before Bunny talks about running and falling, he says he wants to fly.",
    hint: "starts with “main udna…”",
    answers: [
      "main udna chahta hoon", "mai udna chahta hu", "main udna chahta hu",
      "main udna chahta hun", "mein udna chahta hoon", "mai udna chahta hoon",
      "main udna chahata hoon", "main udna chahata hu", "मैं उड़ना चाहता हूँ"
    ],
    imageAlt: "Bunny talks about his dreams under the night sky"
  },
  {
    id: "scheme",
    sceneUrl: "https://tenor.com/view/phir-hera-pheri-meme-25din-plan2020-money-gif-17303489",
    title: "Phir Hera Pheri",
    setup: "the finance guy in my feed after i liked one post about saving ₹50",
    clue: "Raju’s investment pitch. How many days to double your money?",
    hint: "starts with “25 din…”",
    answers: [
      "25 din mein paisa double", "25 din me paisa double", "25 din mai paisa double",
      "pachis din mein paisa double", "pachees din mein paisa double",
      "pachchis din mein paisa double", "pachchees din mein paisa double",
      "25 दिन में पैसा डबल", "पच्चीस दिन में पैसा डबल", "पचीस दिन में पैसा डबल", "२५ दिन में पैसा डबल",
      "25 दिन में पैसा double", "पच्चीस दिन में पैसा double"
    ],
    imageAlt: "Raju in sunglasses pitches a scheme to his friends"
  },
  {
    id: "deewaar",
    sceneUrl: "https://tenor.com/view/mere-paas-maa-hai-deewar-shashi-kapoor-inspector-ravi-verma-mere-gif-18356878134353830078",
    title: "Deewaar",
    square: true,
    setup: "“i’ve got three focus apps, a pomodoro timer and a life coach. tumhare paas kya hai?”",
    clue: "Ravi has a four-word answer. She can spot a phone under a textbook from two rooms away.",
    hint: "starts with “mere paas…”",
    answers: [
      "mere paas maa hai", "mere pas maa hai", "mere paas ma hai", "mere pas ma hai",
      "मेरे पास मां है", "मेरे पास मा है"
    ],
    imageAlt: "Vijay challenges Ravi, then Ravi delivers his reply"
  },
  {
    id: "professor",
    sceneUrl: "https://tenor.com/view/3idiots-kehna-kya-chahte-ho-gif-25723304",
    title: "3 Idiots",
    setup: "four minutes into a “quick” voice note and we’re still on the weather",
    clue: "The professor wants a straight answer. Ask what the student is trying to say.",
    hint: "starts with “arey kehna…”",
    answers: [
      "arey kehna kya chahte ho", "are kehna kya chahte ho", "arre kehna kya chahte ho",
      "arey kehna kya chahate ho", "kehna kya chahte ho", "kehna kya chahate ho",
      "अरे कहना क्या चाहते हो", "कहना क्या चाहते हो"
    ],
    imageAlt: "The engineering professor looks baffled by a student’s explanation"
  },
  {
    id: "keh-diya",
    sceneUrl: "https://tenor.com/view/keh-diya-na-bas-keh-diya-amitabh-bachchan-jaya-bachchan-gif-20393292",
    title: "Kabhi Khushi Kabhie Gham",
    setup: "me asking for one more reel. the timer at 00:00",
    clue: "Yash has spoken. He says it twice, with “na, bas” in the middle.",
    hint: "starts and ends with “keh diya”",
    answers: [
      "keh diya na bas keh diya", "keh diya naa bas keh diya", "kah diya na bas kah diya",
      "keh diya na bass keh diya", "keh dia na bas keh dia", "कह दिया ना बस कह दिया",
      "कह दिया न बस कह दिया", "केह दिया ना बस केह दिया"
    ],
    imageAlt: "Yash looks up with the final word in a family argument"
  },
  {
    id: "tareekh",
    sceneUrl: "https://tenor.com/view/damini-tarikh-pe-tarikh-sunny-deol-never-coming-lawyer-gif-13596901",
    title: "Damini",
    setup: "me moving the same task to tomorrow for the fourth day in a row",
    clue: "Sunny Deol is fed up with court dates. Say the three-word complaint once.",
    hint: "starts with “tareekh pe…”",
    answers: [
      "tareekh pe tareekh", "tarikh pe tarikh", "tarik pe tarik", "tarikh par tarikh", "tareek pe tareek",
      "taarikh pe taarikh", "tareekh pe tareekh tareekh pe tareekh", "tarikh pe tarikh tarikh pe tarikh",
      "तारीख पे तारीख", "तारीख पर तारीख", "तारीख पे तारीख तारीख पे तारीख"
    ],
    imageAlt: "A lawyer in a black coat makes an impassioned argument in court"
  },
  {
    id: "panvel",
    sceneUrl: "https://tenor.com/view/vasooli-golmaal3-abbey-jaldi-bol-kal-subah-panvel-nikalna-hai-mukesh-tiwari-gif-17854301",
    title: "Golmaal 3",
    setup: "every time a 40-second reel starts with “wait for the end”",
    clue: "“Jaldi bol…” Where does he have to leave for tomorrow morning? Finish the line.",
    hint: "starts with “kal subah…” and mentions Panvel",
    answers: [
      "kal subah panvel nikalna hai", "kal subha panvel nikalna hai",
      "kal subah panwel nikalna hai", "jaldi bol kal subah panvel nikalna hai",
      "abe jaldi bol kal subah panvel nikalna hai", "abey jaldi bol kal subah panvel nikalna hai",
      "कल सुबह पनवेल निकलना है", "जल्दी बोल कल सुबह पनवेल निकलना है",
      "अबे जल्दी बोल कल सुबह पनवेल निकलना है"
    ],
    imageAlt: "An impatient man with a red tilak leans towards the camera"
  },
  {
    id: "partner",
    sceneUrl: "https://tenor.com/view/partner2007-itni-khushi-mujhe-aaj-tak-nahi-hui-govinda-gif-20716346",
    title: "Partner",
    setup: "when the friend who sent me 38 reels finally sends the address",
    clue: "He’s never been this happy. Start with “itni khushi” and give him the whole line.",
    hint: "“itni khushi mujhe aaj tak…”",
    answers: [
      "itni khushi mujhe aaj tak nahi hui", "itni khushi mujhe aaj tak nhi hui",
      "itni khushi mujhe aj tak nahi hui", "itni khushi mujhe aaj tak nahin hui",
      "इतनी खुशी मुझे आज तक नहीं हुई", "इतनी खुशी मुझे आज तक नही हुई"
    ],
    imageAlt: "A man wipes away happy tears as his friend looks on"
  },
  {
    id: "karan-arjun",
    sceneUrl: "https://www.youtube.com/watch?v=DfaOKfDXxcA",
    title: "Karan Arjun",
    setup: "waiting for the two people who saw my message and haven’t replied",
    clue: "A mother is sure both her sons will return. Name them in her four-word prediction.",
    hint: "starts with “mere Karan…”",
    answers: [
      "mere karan arjun aayenge", "mere karan arjun ayenge", "mere karan arjun aayengey",
      "mere karan arjun aenge", "mere karan arjun aaenge", "मेरे करण अर्जुन आएंगे", "मेरे करन अर्जुन आएंगे",
      "मेरे करण अर्जुन आयेंगे", "मेरे करन अर्जुन आयेंगे"
    ],
    imageAlt: "A mother tells the villagers she is certain her sons will return"
  },
  {
    id: "jhappi",
    sceneUrl: "https://www.youtube.com/watch?v=RTaBcR20BIo",
    title: "Munna Bhai M.B.B.S.",
    setup: "what i actually needed when i sent the group chat that eighth cat video",
    clue: "Munna’s mum has a name for a hug that makes everything better. Three words.",
    hint: "starts with “jaadu ki…”",
    answers: [
      "jaadu ki jhappi", "jadu ki jhappi", "jaadu ki jhapi", "jadu ki jhapi",
      "jaadu ki jappi", "jadu ki jappi", "जादू की झप्पी", "जादू की झपी",
      "अपुन की मां उसको जादू की झप्पी बोलती है", "apun ki maa usko jaadu ki jhappi bolti hai"
    ],
    imageAlt: "Munna in a yellow shirt walks down a hospital corridor"
  },
  {
    id: "dangal",
    sceneUrl: "https://www.youtube.com/watch?v=VyJ0X64E8tc",
    title: "Dangal",
    setup: "the family group chat when my sisters beat every cousin’s screen-time record",
    clue: "“Mhaari chhoriyan…” Finish Mahavir’s question. Are his girls any less than the boys?",
    hint: "starts with “chhoron se…”",
    answers: [
      "chhoron se kam hai ke", "choron se kam hai ke", "chhoro se kam hai ke",
      "choro se kam hai ke", "chhoron se kam hain ke", "chhoron se kam hai kya",
      "mhaari chhoriyan chhoron se kam hai ke", "mhari choriyan choro se kam hai ke",
      "छोरों से कम है के", "छोरों से कम हैं के", "छोरों से कम है क्या",
      "म्हारी छोरियां छोरों से कम है के", "मारी छोरियां छोरों से कम है के"
    ],
    imageAlt: "Mahavir looks up as he talks about his daughters"
  },
  {
    id: "bhool",
    sceneUrl: "https://www.youtube.com/watch?v=KjRWaM7lVsg",
    title: "Bhool Bhulaiyaa",
    setup: "opened the laptop to pay a bill. somehow i’m watching a raccoon wash grapes.",
    clue: "Ask the question everyone in the haunted mansion is thinking. What’s going on?",
    hint: "starts with “yeh kya…”",
    answers: [
      "yeh kya ho raha hai", "ye kya ho raha hai", "yeh kya ho rha hai",
      "ye kya ho rha hai", "yeh kya ho raha he", "ये क्या हो रहा है", "यह क्या हो रहा है"
    ],
    imageAlt: "A bewildered couple in white turn to each other in the mansion"
  },
  {
    id: "tussi",
    sceneUrl: "https://tenor.com/view/tusi-na-jao-gif-20765196",
    title: "Kuch Kuch Hota Hai",
    setup: "the feed seeing my cursor move towards the little ×",
    clue: "“Tussi jaa rahe ho?” Finish the little boy’s plea for her to stay.",
    hint: "starts with “tussi na…”",
    answers: [
      "tussi na jao", "tussi naa jao", "tusi na jao", "tusi naa jao", "tussi na jaao", "tussi naa jaao",
      "tussi ja rahe ho tussi na jao", "tussi jaa rahe ho tussi na jao",
      "तुस्सी ना जाओ", "तुस्सी न जाओ", "तुसी ना जाओ", "तुसी न जाओ", "तुस्सी जा रहे हो तुस्सी ना जाओ"
    ],
    imageAlt: "A small boy in a green patka looks up to say goodbye"
  }
];

const hollywood = [
  {
    id: "scientist",
    sceneUrl: "https://tenor.com/view/you-know-i-am-something-of-a-scientist-myself-smiling-willem-dafoe-spider-man2-gif-17148884",
    title: "Spider-Man",
    setup: "me after testing whether reels are more addictive in dark mode",
    clue: "Norman Osborn hears Peter likes science. Naturally, he has to mention his own qualifications.",
    hint: "starts with “I’m something…”",
    answers: [
      "I'm something of a scientist myself", "im something of a scientist myself",
      "I am something of a scientist myself", "you know I'm something of a scientist myself",
      "you know I am something of a scientist myself"
    ],
    imageAlt: "Norman Osborn smiles as he meets Peter outside the lab"
  },
  {
    id: "captain",
    sceneUrl: "https://tenor.com/view/captain-phillips-i-am-the-captain-now-captain-now-captain-tom-hanks-gif-17194281",
    title: "Captain Phillips",
    setup: "autoplay, the second i take my hand off the mouse",
    clue: "“Look at me.” Finish the announcement about who’s in charge of the ship.",
    hint: "starts with “I’m the…”",
    answers: [
      "I'm the captain now", "I am the captain now", "im the captain now",
      "look at me I'm the captain now", "look at me I am the captain now"
    ],
    imageAlt: "Muse points two fingers at his eyes on the bridge"
  },
  {
    id: "paid",
    sceneUrl: "https://tenor.com/view/kenny-were-the-millers-you-guys-are-getting-paid-will-poulter-gif-15947352",
    title: "We're the Millers",
    setup: "finding out the other people posting 37 times a day are influencers",
    clue: "Everyone else is comparing paychecks. Kenny has a five-word question.",
    hint: "starts with “you guys…”",
    answers: ["you guys are getting paid", "you guys are gettin paid", "wait you guys are getting paid"],
    imageAlt: "Kenny looks confused in front of the RV"
  },
  {
    id: "truman",
    sceneUrl: "https://tenor.com/view/good-afternoon-good-evening-and-good-n-ight-truman-show-gif-10948302",
    title: "The Truman Show",
    square: true,
    setup: "me saying bye to the group chat before going offline for nine minutes",
    clue: "“In case I don’t see ya…” Give Truman’s three greetings for the rest of the day.",
    hint: "start with “good afternoon” and finish with “good night”",
    answers: [
      "good afternoon good evening and good night", "good afternoon good evening and goodnight",
      "in case I don't see ya good afternoon good evening and good night",
      "in case I don't see you good afternoon good evening and good night"
    ],
    imageAlt: "Truman smiles before delivering his farewell"
  },
  {
    id: "escalated",
    sceneUrl: "https://tenor.com/view/anchorman-will-ferrell-gif-23527901",
    title: "Anchorman",
    setup: "one video about a leaky tap later, i’ve priced out a whole new kitchen",
    clue: "Ron Burgundy sums up how fast a disagreement got out of hand.",
    hint: "starts with “boy, that…”",
    answers: ["boy that escalated quickly", "well that escalated quickly", "that escalated quickly"],
    imageAlt: "Ron Burgundy faces a rival news team in a blue suit"
  },
  {
    id: "chocolates",
    sceneUrl: "https://tenor.com/view/forrest-gump-my-momma-always-said-life-was-like-a-box-of-chocolates-box-of-chocolates-you-never-know-what-youre-gonna-get-gif-9516960",
    title: "Forrest Gump",
    setup: "the next reel could be a puppy. it could also be a man explaining taxes.",
    clue: "Mama always said life was like a particular box of sweets. Start with “life”.",
    hint: "“life was like a box of…”",
    answers: [
      "life was like a box of chocolates", "life is like a box of chocolates",
      "my mama always said life was like a box of chocolates",
      "my momma always said life was like a box of chocolates"
    ],
    imageAlt: "Forrest sits on a park bench with a box on his lap"
  },
  {
    id: "iron-man",
    sceneUrl: "https://tenor.com/view/tony-stark-iron-man-i-am-oh-snap-gif-22026646",
    title: "Avengers: Endgame",
    setup: "fixed the office printer by turning it off and on. they want to know who did it.",
    clue: "Thanos says he’s inevitable. Tony replies with his superhero name.",
    hint: "starts with “and I am…”",
    answers: ["and I am Iron Man", "and I am Ironman", "I am Iron Man", "I am Ironman", "and I'm Iron Man"],
    imageAlt: "Tony Stark holds up one hand with the glowing Infinity Stones"
  },
  {
    id: "reference",
    sceneUrl: "https://tenor.com/view/i-understood-that-reference-chris-evans-steve-rogers-captain-america-solnishka-gif-23187399",
    title: "The Avengers",
    setup: "when the group chat finally sends a meme from a movie i’ve actually seen",
    clue: "Everyone else moves on. Steve Rogers is thrilled he got the joke.",
    hint: "starts with “I understood…”",
    answers: ["I understood that reference", "hey I understood that reference"],
    imageAlt: "Steve Rogers points across the table as the joke clicks"
  },
  {
    id: "bargain",
    sceneUrl: "https://tenor.com/view/dr-strange-benedict-cumberbatch-wizard-marvel-dormammu-gif-16536908",
    title: "Doctor Strange",
    setup: "me asking the timer for another five minutes. again.",
    clue: "“Dormammu…” Finish the offer Doctor Strange keeps making in the time loop.",
    hint: "starts with “I’ve come…”",
    answers: [
      "I've come to bargain", "ive come to bargain", "I have come to bargain",
      "Dormammu I've come to bargain", "Dormammu I have come to bargain", "Dormammu ive come to bargain"
    ],
    imageAlt: "Doctor Strange faces Dormammu in the Dark Dimension"
  },
  {
    id: "myself",
    sceneUrl: "https://tenor.com/view/thanos-fine-ill-do-it-myself-avengers-marvel-infinity-gauntlet-gif-15873608",
    title: "Avengers: Age of Ultron",
    setup: "when i send a reel to the group chat and have to be the first one to laugh",
    clue: "Thanos puts on the gauntlet. He’s done delegating.",
    hint: "starts with “fine, I’ll…”",
    answers: ["fine I'll do it myself", "fine ill do it myself", "fine I will do it myself"],
    imageAlt: "Thanos raises the Infinity Gauntlet"
  }
];

const series = [
  {
    id: "reacher",
    sceneUrl: "https://tenor.com/view/reacher-reacher-amazon-prime-reacher-tv-series-details-details-matter-gif-25055657",
    image: "assets/cards/reacher.jpg",
    title: "Reacher",
    setup: "“you said five minutes.” “yes, but i didn’t say which five.”",
    clue: "Reacher’s rule for an investigation. The little things count.",
    hint: "two words beginning with “details…”",
    answers: ["details matter", "in an investigation details matter", "in an investigation the details matter"],
    imageAlt: "Jack Reacher narrows his eyes in a tan jacket"
  },
  {
    id: "punisher",
    sceneUrl: "https://tenor.com/view/punisher-no-no-no-tanklorde-gif-13191678230910881285",
    image: "assets/cards/punisher.jpg",
    title: "The Punisher",
    setup: "the timer hits 00:01 and the chef still hasn’t cut into the cake",
    clue: "Frank Castle needs a second. Say the same word three times to buy him some time.",
    hint: "say “wait” three times",
    answers: [
      "wait wait wait", "wait wait wait wait", "no no no wait wait wait",
      "no no no no wait wait wait", "no no no no wait wait wait wait"
    ],
    imageAlt: "Frank Castle in a plaid shirt looks down in alarm"
  },
  {
    id: "you",
    sceneUrl: "https://tenor.com/view/love-quinn-netflix-you-joe-goldberg-hello-you-joe-goldberg-gif-11737354041448542220",
    image: "assets/cards/you.jpg",
    title: "You",
    setup: "the tab i closed thirty seconds ago, watching me type the first letter of its name",
    clue: "Joe Goldberg spots someone across the room. Give his signature two-word greeting.",
    hint: "starts with “hello…” and ends with the title",
    answers: ["hello you", "well hello you", "well hello there you", "hello there you"],
    imageAlt: "Joe Goldberg peeks around a corner"
  },
  {
    id: "dexter",
    sceneUrl: "https://tenor.com/view/dexter-gif-5173852",
    image: "assets/cards/dexter.jpg",
    title: "Dexter",
    square: true,
    setup: "me at 11:58 pm, absolutely certain this is when i fix my sleep schedule",
    clue: "Dexter’s opening voiceover in Miami. Which night is it?",
    hint: "starts with “tonight’s…”",
    answers: ["tonight's the night", "tonights the night", "tonight is the night"],
    imageAlt: "Dexter Morgan looks straight ahead in a dim room"
  },
  {
    id: "flash",
    sceneUrl: "https://tenor.com/view/the-flash-iris-west-allen-run-barry-run-run-arrowverse-gif-1863184033377754421",
    image: "assets/cards/flash.jpg",
    title: "The Flash",
    setup: "my legs when i hear the delivery guy say he’s already downstairs",
    clue: "Give Barry Allen his three-word pep talk. His first name goes in the middle.",
    hint: "starts and ends with “run”",
    answers: ["run Barry run", "run Berry run"],
    imageAlt: "Barry Allen sprints in the red Flash suit with lightning behind him"
  },
  {
    id: "arrow",
    sceneUrl: "https://tenor.com/view/you-have-failed-this-city-green-arrow-oliver-queen-arrow-gif-9539686",
    image: "assets/cards/arrow.jpg",
    title: "Arrow",
    setup: "the group chat when i forget to screen record a story before it disappears",
    clue: "Oliver Queen has his bow drawn. Deliver his verdict on behalf of Starling City.",
    hint: "starts with “you have failed…”",
    answers: ["you have failed this city", "you've failed this city", "youve failed this city"],
    imageAlt: "Oliver Queen draws his bow beneath a green hood"
  },
  {
    id: "damon",
    sceneUrl: "https://tenor.com/view/hello-brother-damon-salvatore-vampire-diaries-the-vampire-diaries-tvd-gif-10379816",
    image: "assets/cards/damon.jpg",
    title: "The Vampire Diaries",
    square: true,
    setup: "the second identical tab i opened because the first one was taking too long",
    clue: "Damon greets Stefan after years apart. Two words, one family reunion.",
    hint: "starts with “hello…”",
    answers: ["hello brother"],
    imageAlt: "Damon Salvatore tilts his head with a knowing smile"
  },
  {
    id: "friends",
    sceneUrl: "https://tenor.com/view/joey-tribbiani-friends-how-you-doin-gif-16213470",
    image: "assets/cards/friends.jpg",
    title: "Friends",
    setup: "my inbox sliding back into my life the minute i finish work",
    clue: "Joey Tribbiani’s favourite way to introduce himself. Eyebrow raise optional.",
    hint: "starts with “how you…”",
    answers: ["how you doin", "how you doing", "how are you doing", "how ya doin", "how ya doing"],
    imageAlt: "Joey leans around the chained apartment door"
  },
  {
    id: "office",
    sceneUrl: "https://tenor.com/view/please-no-michael-scott-the-office-no-god-please-no-steve-carell-gif-3532257",
    title: "The Office",
    setup: "when the meeting that could’ve been an email becomes a weekly series",
    clue: "Michael Scott sees Toby back at work. Say his four-word plea.",
    hint: "starts with “no, God…”",
    answers: ["no God please no", "no God no God please no", "no God please no no no"],
    imageAlt: "Michael Scott reacts to Toby’s return to the office"
  },
  {
    id: "breaking",
    sceneUrl: "https://tenor.com/view/breaking-bad-walter-white-say-my-name-heisenberg-gif-3564648",
    title: "Breaking Bad",
    setup: "the guy who sent the reel first, watching someone else get all the reactions",
    clue: "Walter White wants credit. What does he ask the other man to say?",
    hint: "starts with “say my…”",
    answers: ["say my name"],
    imageAlt: "Walter White waits for a reply in the desert"
  }
];

function makeCards(scenes, category, speechLang) {
  return scenes.map((scene) => ({
    ...scene,
    category,
    speechLang,
    image: scene.image ?? `assets/cards/${scene.id}.webp`,
    blankDisplay: scene.answers[0].replace(/\S/g, "_")
  }));
}

export const BUILTIN_CARDS = [
  ...makeCards(bollywood, "bollywood", "hi-IN"),
  ...makeCards([...hollywood, ...series], "hollywood", "en-US")
];
