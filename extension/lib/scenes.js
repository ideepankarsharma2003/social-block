// The first spelling drives the blanks and hints. Accept complete lines in
// Roman Hindi and Devanagari, including common speech recognition spellings.
const scenes = [
  {
    id: "control-uday",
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

export const BUILTIN_CARDS = scenes.map((scene) => ({
  ...scene,
  category: "bollywood",
  speechLang: "hi-IN",
  image: `assets/cards/${scene.id}.webp`,
  blankDisplay: scene.answers[0].replace(/\S/g, "_")
}));
