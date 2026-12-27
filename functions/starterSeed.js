const admin = require('firebase-admin');

async function seedStarterLibrary(db, COLLECTIONS, force = false) {
  const markerRef = db.doc(`${COLLECTIONS.FEATURED}/starter_seed_v1`);
  if (!force) {
    const marker = await markerRef.get();
    if (marker.exists) return false;
    const [serSnap, novSnap, audSnap] = await Promise.all([
      db.collection(COLLECTIONS.SERIES).limit(1).get(),
      db.collection(COLLECTIONS.NOVELS).limit(1).get(),
      db.collection(COLLECTIONS.AUDIO).limit(1).get(),
    ]);
    if (!serSnap.empty && !novSnap.empty && !audSnap.empty) {
      await markerRef.set({ seededAtMs: Date.now() }, { merge: true });
      return false;
    }
  }

  const nowMs = Date.now();
  const batch = db.batch();

  // 1. Short Stories
  const shortStories = [
    {
      id: 'st_lost_letter',
      title: 'The Lost Letter',
      slug: 'the-lost-letter',
      description: 'An old envelope found inside a library book changes two lives forever.',
      coverImage: '',
      contentType: 'short_story',
      categoryId: 'cat_emotion',
      categoryName: 'Emotion',
      tags: ['Emotion', 'Kindness', 'Short'],
      author: 'LexiQuest Editorial',
      difficulty: 'beginner',
      readingDurationMin: 2,
      content:
        'One rainy Tuesday, Meera opened an old novel from the corner shelf of her town library. Inside the front cover, a folded yellow letter slipped onto her lap. The handwriting was neat and gentle. It was written by a young student named Kabir twenty years ago, thanking his teacher for believing in him when everyone else gave up.\n\nMeera smiled and showed the letter to the librarian. To her surprise, the librarian recognized the name immediately. Kabir had become a school principal in a nearby village. That evening, Meera sent a photo of the letter to his school. Two days later, Kabir visited the library to thank her in person, proving that kind words never truly get lost.',
      hindiSummary:
        'एक पुरानी किताब में मिला बीस साल पुराना पत्र मीरा को उसके लेखक कबीर से मिला देता है, जो साबित करता है कि अच्छे शब्द कभी खोते नहीं।',
      words: [
        { word: 'envelope', meaning: 'लिफ़ाफ़ा' },
        { word: 'gentle', meaning: 'विनम्र / कोमल' },
        { word: 'recognized', meaning: 'पहचाना' },
        { word: 'proving', meaning: 'साबित करते हुए' },
      ],
      published: true,
      featured: false,
      trending: true,
      createdAtMs: nowMs - 10000,
      updatedAtMs: nowMs,
    },
    {
      id: 'st_kind_neighbor',
      title: 'A Kind Neighbor',
      slug: 'a-kind-neighbor',
      description: 'How a simple cup of tea built a lifelong friendship across generations.',
      coverImage: '',
      contentType: 'short_story',
      categoryId: 'cat_friendship',
      categoryName: 'Friendship',
      tags: ['Friendship', 'Daily Life', 'Warmth'],
      author: 'LexiQuest Editorial',
      difficulty: 'beginner',
      readingDurationMin: 2,
      content:
        'When Rohan moved into a new apartment, he knew nobody in the building. Every morning, he rushed to work without speaking to anyone. One Sunday, his power went out while he was preparing breakfast. A gentle knock came at the door. Standing outside was Mr. Verma, his seventy-year-old neighbor, holding a warm flask of tea and two cups.\n\nThey sat on the balcony and talked for an hour about books, cricket, and life. From that morning onward, Rohan never felt lonely in the big city. A small act of kindness turned two strangers into family.',
      hindiSummary:
        'नए शहर में अकेले रहने वाले रोहन की ज़िंदगी तब बदल जाती है जब उसके बुज़ुर्ग पड़ोसी बिजली जाने पर चाय लेकर आते हैं।',
      words: [
        { word: 'apartment', meaning: 'फ्लैट / कमरा' },
        { word: 'neighbor', meaning: 'पड़ोसी' },
        { word: 'lonely', meaning: 'अकेला' },
        { word: 'kindness', meaning: 'दयालुता' },
      ],
      published: true,
      featured: false,
      trending: true,
      createdAtMs: nowMs - 20000,
      updatedAtMs: nowMs,
    },
  ];

  for (const s of shortStories) {
    batch.set(db.doc(`${COLLECTIONS.STORIES}/${s.id}`), {
      ...s,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  // 2. Story Series + Episodes
  const series = [
    {
      id: 'ser_dream_comes_true',
      title: 'A Dream Comes True',
      slug: 'a-dream-comes-true',
      description: 'A story of hard work, hope, and determination as Aarav prepares for his biggest opportunity.',
      coverImage: '',
      bannerImage: '',
      contentType: 'series',
      categoryId: 'cat_motivation',
      categoryName: 'Motivation',
      tags: ['Motivation', 'Student', 'Success'],
      author: 'LexiQuest Editorial',
      difficulty: 'beginner',
      readingDurationMin: 12,
      totalEpisodes: 3,
      unlockMode: 'all',
      published: true,
      featured: true,
      trending: true,
      createdAtMs: nowMs - 5000,
      updatedAtMs: nowMs,
    },
    {
      id: 'ser_science_fair',
      title: 'The Science Fair Mystery',
      slug: 'the-science-fair-mystery',
      description: 'Three curious friends team up to build a solar model and solve a missing-notes puzzle.',
      coverImage: '',
      bannerImage: '',
      contentType: 'series',
      categoryId: 'cat_science',
      categoryName: 'Science',
      tags: ['Science', 'Mystery', 'Teamwork'],
      author: 'LexiQuest Editorial',
      difficulty: 'intermediate',
      readingDurationMin: 10,
      totalEpisodes: 3,
      unlockMode: 'all',
      published: true,
      featured: true,
      trending: true,
      createdAtMs: nowMs - 8000,
      updatedAtMs: nowMs,
    },
  ];

  for (const ser of series) {
    batch.set(db.doc(`${COLLECTIONS.SERIES}/${ser.id}`), {
      ...ser,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  const episodes = [
    {
      id: 'ep_dream_1',
      seriesId: 'ser_dream_comes_true',
      episodeNumber: 1,
      title: 'The Quiet Morning',
      description: 'Aarav sets a 5 AM routine to improve his English and math skills.',
      content:
        'Every morning at five, while the street outside was still dark and quiet, Aarav switched on his small desk lamp. His friends often teased him for waking up so early, but Aarav had a clear goal in his heart. He wanted to win the national scholarship.\n\nHe kept a small notebook beside his pillow. Every day he wrote ten new English words and spoke five sentences aloud in front of the mirror. At first, his voice shook. Yet week after week, his confidence grew stronger.',
      hindiSummary: 'आरव हर सुबह 5 बजे उठकर छात्रवृत्ति जीतने के लिए रोज़ 10 नए अंग्रेज़ी शब्द सीखता है।',
      words: [
        { word: 'scholarship', meaning: 'छात्रवृत्ति' },
        { word: 'confidence', meaning: 'आत्मविश्वास' },
        { word: 'routine', meaning: 'दिनचर्या' },
      ],
      durationSec: 180,
      published: true,
    },
    {
      id: 'ep_dream_2',
      seriesId: 'ser_dream_comes_true',
      episodeNumber: 2,
      title: 'The First Setback',
      description: 'A mock test score shakes Aarav, until his mentor shares a golden rule.',
      content:
        'In the practice exam, Aarav scored lower than he expected. Disappointed, he closed his books and walked to the school garden. His teacher, Mrs. Nair, noticed his sad face and sat beside him.\n\n"A low score is not the end," she said calmly. "It is simply a map showing you where to focus next." Those words lifted the heavy weight from his shoulders. Aarav went home and studied every mistake with fresh energy.',
      hindiSummary: 'अभ्यास परीक्षा में कम अंक आने पर आरव निराश होता है, लेकिन उसकी शिक्षिका उसे गलतियों से सीखने की प्रेरणा देती हैं।',
      words: [
        { word: 'disappointed', meaning: 'निराश' },
        { word: 'mentor', meaning: 'मार्गदर्शक' },
        { word: 'mistake', meaning: 'गलती' },
      ],
      durationSec: 180,
      published: true,
    },
    {
      id: 'ep_dream_3',
      seriesId: 'ser_dream_comes_true',
      episodeNumber: 3,
      title: 'The Result Day',
      description: 'Months of quiet discipline finally pay off on the big stage.',
      content:
        'Three months later, the final results were announced in the school hall. When the principal called out Aarav Sharma for the first prize, the entire hall erupted in applause. Aarav looked at his parents in the front row, their eyes shining with pride.\n\nThat day he realized that big dreams do not happen overnight. They are built quietly, one honest day at a time.',
      hindiSummary: 'महीनों की मेहनत के बाद आरव को पहला पुरस्कार मिलता है और उसे एहसास होता है कि बड़े सपने रोज़ की मेहनत से पूरे होते हैं।',
      words: [
        { word: 'applause', meaning: 'तालियाँ' },
        { word: 'discipline', meaning: 'अनुशासन' },
        { word: 'pride', meaning: 'गर्व' },
      ],
      durationSec: 180,
      published: true,
    },
    {
      id: 'ep_sci_1',
      seriesId: 'ser_science_fair',
      episodeNumber: 1,
      title: 'The Missing Notebook',
      description: 'The night before the science fair, Ananya discovers their project notes are gone.',
      content:
        'Ananya, Dev, and Sara had spent three weeks building a smart solar water purifier. On Thursday afternoon, just one day before the state science fair, Ananya opened her locker and gasped. Their blue project notebook was missing!\n\nWithout the data charts inside it, the judges would never accept their model. "Stay calm," Dev said, pointing at a faint chalk footprint near the lab door. The mystery had just begun.',
      hindiSummary: 'विज्ञान मेले से एक दिन पहले अनन्या के प्रोजेक्ट की नोटबुक गायब हो जाती है और तीन दोस्त सुराग ढूँढना शुरू करते हैं।',
      words: [
        { word: 'purifier', meaning: 'शुद्ध करने वाला यंत्र' },
        { word: 'footprint', meaning: 'पैरों का निशान' },
        { word: 'mystery', meaning: 'रहस्य' },
      ],
      durationSec: 180,
      published: true,
    },
    {
      id: 'ep_sci_2',
      seriesId: 'ser_science_fair',
      episodeNumber: 2,
      title: 'Clues in the Lab',
      description: 'The trio follows the chalk trail to the school greenhouse.',
      content:
        'Following the white chalk marks down the hallway, the three friends reached the quiet greenhouse behind the playground. On the wooden bench sat the school gardener, smiling warmly.\n\n"I found this blue notebook near the gate," he said, handing it over safely. "The wind blew it out of your bag when you ran to catch the bus!" All three friends laughed with relief.',
      hindiSummary: 'चाक के निशान का पीछा करते हुए उन्हें नोटबुक माली के पास सुरक्षित मिलती है।',
      words: [
        { word: 'greenhouse', meaning: 'पौधघर' },
        { word: 'relief', meaning: 'राहत' },
        { word: 'trail', meaning: 'रास्ता / निशान' },
      ],
      durationSec: 160,
      published: true,
    },
    {
      id: 'ep_sci_3',
      seriesId: 'ser_science_fair',
      episodeNumber: 3,
      title: 'Gold Medal Moment',
      description: 'Their solar purifier impresses the judges and wins first place.',
      content:
        'On Friday morning, Ananya explained the solar purifier clearly while Dev demonstrated the clean water output. The judges praised their teamwork and practical thinking. When the gold medal was placed around their necks, they knew that staying calm under pressure was their greatest discovery.',
      hindiSummary: 'तीनों दोस्तों का सोलर प्यूरीफायर जजों को खूब पसंद आता है और उन्हें गोल्ड मेडल मिलता है।',
      words: [
        { word: 'demonstrated', meaning: 'प्रदर्शित किया' },
        { word: 'practical', meaning: 'व्यावहारिक' },
        { word: 'discovery', meaning: 'खोज' },
      ],
      durationSec: 160,
      published: true,
    },
  ];

  for (const ep of episodes) {
    batch.set(db.doc(`${COLLECTIONS.EPISODES}/${ep.id}`), {
      ...ep,
      thumbnail: '',
      audioUrl: '',
      releaseDate: '2026-12-27',
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  // 3. Novels + Chapters
  const novels = [
    {
      id: 'nov_beyond_hills',
      title: 'Beyond the Hills',
      slug: 'beyond-the-hills',
      description: 'A heartfelt journey of a young mountain girl who dreams of building a school in her remote village.',
      coverImage: '',
      contentType: 'novel',
      categoryId: 'cat_adventure',
      categoryName: 'Adventure',
      tags: ['Novel', 'Adventure', 'Inspiration'],
      author: 'Mira Sen',
      difficulty: 'intermediate',
      readingDurationMin: 18,
      totalChapters: 3,
      published: true,
      featured: false,
      trending: true,
      createdAtMs: nowMs - 12000,
      updatedAtMs: nowMs,
    },
    {
      id: 'nov_silent_hero',
      title: 'The Silent Hero',
      slug: 'the-silent-hero',
      description: 'A gripping story of courage, honesty, and standing up for what is right.',
      coverImage: '',
      contentType: 'novel',
      categoryId: 'cat_life_lessons',
      categoryName: 'Life Lessons',
      tags: ['Novel', 'Courage', 'Wisdom'],
      author: 'Raghav Verma',
      difficulty: 'intermediate',
      readingDurationMin: 15,
      totalChapters: 3,
      published: true,
      featured: false,
      trending: true,
      createdAtMs: nowMs - 15000,
      updatedAtMs: nowMs,
    },
  ];

  for (const nov of novels) {
    batch.set(db.doc(`${COLLECTIONS.NOVELS}/${nov.id}`), {
      ...nov,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  const chapters = [
    {
      id: 'ch_hills_1',
      novelId: 'nov_beyond_hills',
      chapterNumber: 1,
      title: 'The Misty Valley',
      description: 'Tara walks three miles across the hills to reach the nearest library.',
      content:
        'High above the clouds, in a quiet Himalayan village, Tara woke up to the sound of mountain wind. There was no bookstore in her village, only tall pine trees and winding stone paths. Every Saturday, she walked three miles down the valley to borrow books from a small community center.\n\nHer father often asked why she loved stories so much. Tara always pointed toward the distant peaks and smiled. "Because every book is a window to a world beyond these hills," she replied.',
      hindiSummary: 'पहाड़ी गाँव की तारा किताबें पढ़ने के लिए हर शनिवार तीन मील पैदल चलकर घाटी जाती है।',
      words: [
        { word: 'valley', meaning: 'घाटी' },
        { word: 'distant', meaning: 'दूर' },
        { word: 'borrow', meaning: 'उधार लेना' },
      ],
      durationSec: 240,
      published: true,
    },
    {
      id: 'ch_hills_2',
      novelId: 'nov_beyond_hills',
      chapterNumber: 2,
      title: 'The Wooden Desk',
      description: 'Tara begins teaching younger children under a giant oak tree.',
      content:
        'One afternoon, Tara noticed five younger children sitting near the river, drawing letters in the wet sand. They wanted to learn how to read, just like her. The next morning, Tara carried an old chalkboard under the shade of a giant oak tree.\n\nAt first, only four children came. Within a month, twenty eager students sat in neat rows on woven mats, reciting English words together while birds sang above them.',
      hindiSummary: 'तारा एक बड़े पेड़ के नीचे गाँव के छोटे बच्चों को पढ़ाना शुरू करती है।',
      words: [
        { word: 'eager', meaning: 'उत्सुक' },
        { word: 'reciting', meaning: 'बोलकर दोहराना' },
        { word: 'shade', meaning: 'छाँव' },
      ],
      durationSec: 240,
      published: true,
    },
    {
      id: 'ch_hills_3',
      novelId: 'nov_beyond_hills',
      chapterNumber: 3,
      title: 'A New Horizon',
      description: 'Visitors from the city help turn Tara’s outdoor class into a real library.',
      content:
        'When a group of travelers passed through the village in autumn, they were amazed to see children reading fluently under the open sky. Deeply moved by Tara’s dedication, they donated two hundred books and solar lamps for the winter evenings.\n\nTara’s tiny outdoor class grew into the village’s very first school. She had proven that you do not need to leave the mountains to change the world.',
      hindiSummary: 'शहर से आए यात्री तारा की लगन देखकर गाँव में किताबें और सोलर लैंप दान करते हैं, जिससे पहला स्कूल बनता है।',
      words: [
        { word: 'dedication', meaning: 'समर्पण' },
        { word: 'fluently', meaning: 'धाराप्रवाह' },
        { word: 'horizon', meaning: 'क्षितिज / नया दायरा' },
      ],
      durationSec: 240,
      published: true,
    },
    {
      id: 'ch_hero_1',
      novelId: 'nov_silent_hero',
      chapterNumber: 1,
      title: 'The Heavy Rain',
      description: 'Vikram finds a lost wallet on a stormy evening.',
      content:
        'Rain poured heavily over the bus station as Vikram waited for the last bus home. Near the ticket counter, he spotted a black leather wallet lying in a puddle. Inside were crisp notes, an identity card, and a hospital slip.\n\nVikram’s own pockets were nearly empty, yet he did not hesitate for a second. He checked the address on the card and decided to return it right away.',
      hindiSummary: 'बारिश की शाम विक्रम को बस स्टेशन पर एक खोया हुआ बटुआ मिलता है और वह उसे लौटाने निकल पड़ता है।',
      words: [
        { word: 'hesitate', meaning: 'हिचकिचाना' },
        { word: 'puddle', meaning: 'पानी का गड्ढा' },
        { word: 'identity', meaning: 'पहचान' },
      ],
      durationSec: 200,
      published: true,
    },
    {
      id: 'ch_hero_2',
      novelId: 'nov_silent_hero',
      chapterNumber: 2,
      title: 'The Hospital Gate',
      description: 'Vikram reaches the clinic just in time.',
      content:
        'After walking twenty minutes through the storm, Vikram reached the city clinic. A worried father stood outside the pharmacy, searching his pockets in panic. When Vikram handed him the wallet, tears of gratitude filled the man’s eyes.\n\nThe money was for his mother’s urgent medicine. He tried to offer Vikram a reward, but Vikram gently refused with a smile.',
      hindiSummary: 'विक्रम अस्पताल पहुँचकर बटुआ उसके मालिक को लौटा देता है और इनाम लेने से विनम्रता से मना कर देता है।',
      words: [
        { word: 'gratitude', meaning: 'आभार / कृतज्ञता' },
        { word: 'urgent', meaning: 'अत्यावश्यक' },
        { word: 'refused', meaning: 'मना कर दिया' },
      ],
      durationSec: 200,
      published: true,
    },
    {
      id: 'ch_hero_3',
      novelId: 'nov_silent_hero',
      chapterNumber: 3,
      title: 'True Strength',
      description: 'Honesty brings an unexpected blessing.',
      content:
        'A week later, Vikram received a call for an interview at a respected logistics company. Sitting across the desk was the very man he had helped outside the clinic. Honesty had spoken louder than any resume.\n\nVikram walked out with a job offer and a quiet lesson he would carry forever: true heroism needs no spotlight.',
      hindiSummary: 'एक हफ्ते बाद विक्रम को उसी व्यक्ति की कंपनी में नौकरी मिलती है, जो साबित करता है कि ईमानदारी सबसे बड़ी ताकत है।',
      words: [
        { word: 'honesty', meaning: 'ईमानदारी' },
        { word: 'unexpected', meaning: 'अप्रत्याशित' },
        { word: 'spotlight', meaning: 'दिखावा / सुर्खियाँ' },
      ],
      durationSec: 200,
      published: true,
    },
  ];

  for (const ch of chapters) {
    batch.set(db.doc(`${COLLECTIONS.CHAPTERS}/${ch.id}`), {
      ...ch,
      audioUrl: '',
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  // 4. Audio Stories
  const audioStories = [
    {
      id: 'aud_morning_walk',
      title: 'The Power of Five Minutes',
      slug: 'the-power-of-five-minutes',
      description: 'A soothing audio story about how five minutes of daily practice transforms your life.',
      coverImage: '',
      contentType: 'audio_story',
      categoryId: 'cat_inspirational',
      categoryName: 'Inspirational',
      tags: ['Audio', 'Habits', 'Focus'],
      author: 'LexiQuest Editorial',
      narrator: 'LexiVoice',
      difficulty: 'beginner',
      readingDurationMin: 2,
      durationSec: 90,
      audioUrl: '',
      transcriptText:
        'Most people wait for a free hour to start learning something new. Yet great skills are rarely built in giant leaps. They grow in quiet five-minute steps. Five minutes of reading every morning sharpens your mind. Five minutes of listening trains your ear to understand natural English. Start small today, stay consistent tomorrow, and watch how quickly five minutes becomes a lifelong superpower.',
      transcriptSegments: [
        { startSec: 0, endSec: 18, text: 'Most people wait for a free hour to start learning something new.' },
        { startSec: 18, endSec: 36, text: 'Yet great skills are rarely built in giant leaps. They grow in quiet five-minute steps.' },
        { startSec: 36, endSec: 54, text: 'Five minutes of reading every morning sharpens your mind.' },
        { startSec: 54, endSec: 72, text: 'Five minutes of listening trains your ear to understand natural English.' },
        { startSec: 72, endSec: 90, text: 'Start small today, stay consistent tomorrow, and watch how quickly five minutes becomes a lifelong superpower.' },
      ],
      words: [
        { word: 'consistent', meaning: 'निरंतर / लगातार' },
        { word: 'sharpens', meaning: 'तेज़ करता है' },
        { word: 'superpower', meaning: 'महाशक्ति' },
      ],
      published: true,
      featured: false,
      trending: true,
      createdAtMs: nowMs - 6000,
      updatedAtMs: nowMs,
    },
    {
      id: 'aud_midnight_train',
      title: 'The Midnight Station',
      slug: 'the-midnight-station',
      description: 'Listen to a calming mystery set on a quiet winter railway platform.',
      coverImage: '',
      contentType: 'audio_story',
      categoryId: 'cat_mystery',
      categoryName: 'Mystery',
      tags: ['Audio', 'Mystery', 'Night'],
      author: 'LexiQuest Editorial',
      narrator: 'LexiVoice',
      difficulty: 'intermediate',
      readingDurationMin: 2,
      durationSec: 95,
      audioUrl: '',
      transcriptText:
        'The clock above platform two struck eleven-thirty as cool winter fog drifted over the tracks. Aman tightened his scarf and checked his watch. Sitting alone on the wooden bench was an elderly violinist tuning his instrument. When he began to play a gentle melody, the entire empty station felt warm and alive. Before the midnight train arrived, the old man smiled and whispered, "Music is how we remember the people we love."',
      transcriptSegments: [
        { startSec: 0, endSec: 20, text: 'The clock above platform two struck eleven-thirty as cool winter fog drifted over the tracks.' },
        { startSec: 20, endSec: 40, text: 'Aman tightened his scarf and checked his watch.' },
        { startSec: 40, endSec: 65, text: 'Sitting alone on the wooden bench was an elderly violinist tuning his instrument. When he began to play a gentle melody, the entire empty station felt warm and alive.' },
        { startSec: 65, endSec: 95, text: 'Before the midnight train arrived, the old man smiled and whispered, "Music is how we remember the people we love."' },
      ],
      words: [
        { word: 'fog', meaning: 'कोहरा' },
        { word: 'melody', meaning: 'मधुर धुन' },
        { word: 'whispered', meaning: 'धीरे से कहा' },
      ],
      published: true,
      featured: false,
      trending: false,
      createdAtMs: nowMs - 9000,
      updatedAtMs: nowMs,
    },
  ];

  for (const a of audioStories) {
    batch.set(db.doc(`${COLLECTIONS.AUDIO}/${a.id}`), {
      ...a,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  }

  batch.set(markerRef, { seededAtMs: nowMs }, { merge: true });
  await batch.commit();
  return true;
}

module.exports = { seedStarterLibrary };
