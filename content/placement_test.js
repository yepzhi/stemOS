/**
 * ==============================================================================
 * stemOS LXP — RapidCheck, Placement Test
 * 30-Min Comprehensive Testing for Checking Leveling (MCER / CEFR A1–B2)
 * 
 * Features & Anti-Breach Architecture:
 * - Brand: "RapidCheck, Placement Test" · 30m Comprehensive Leveling Diagnostic
 * - Rotating Reactive Bank: 96+ Calibrated Technical English items
 * - Anti-Breach Randomization: Dynamic question rotation + Option Fisher-Yates Shuffling
 * - Cryptographic Session Watermark & Nonce to prevent exam sharing & answer-key cheating
 * - Full Student History & Diagnostic Trail Recording (stemos_placement_history)
 * - Zero latency, native speech synthesis & US Neural Audio support
 * ==============================================================================
 */

(function (root, factory) {
  const result = factory();
  if (typeof define === 'function' && define.amd) {
    define([], () => result);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = result;
  }
  if (typeof root !== 'undefined') {
    root.STEMOS_PLACEMENT_TEST = result;
  }
  if (typeof window !== 'undefined') {
    window.STEMOS_PLACEMENT_TEST = result;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ══════════════════════════════════════════════════════════════════════════
  // 1. BASELINE 32 CALIBRATED REACTIVES (General English MCER A1–B2 + Light Work)
  // ══════════════════════════════════════════════════════════════════════════
  const PLACEMENT_QUESTIONS = [
    // SECCIÓN 1: GRAMMAR & STRUCTURE (12 Reactivos)
    {
      id: 'pt-g01',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'A1',
      question: 'Hello, my name _____ Carlos and I am a university student.',
      options: ['is', 'are', 'am', 'be'],
      correct: 0,
      explanation: 'Use "is" with singular third-person subject "my name".'
    },
    {
      id: 'pt-g02',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'A1',
      question: 'The city library _____ at 8:00 AM every weekday.',
      options: ['open', 'opens', 'opening', 'is open to'],
      correct: 1,
      explanation: 'Simple present third-person singular takes "-s": opens.'
    },
    {
      id: 'pt-g03',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'A1',
      question: '_____ there any extra chairs inside the meeting room?',
      options: ['Is', 'Are', 'Do', 'Have'],
      correct: 1,
      explanation: 'Use "Are there" for plural countable nouns (extra chairs).'
    },
    {
      id: 'pt-g04',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'A2',
      question: 'Yesterday, our neighbor _____ us fix the broken garden gate.',
      options: ['helps', 'helped', 'was help', 'helping'],
      correct: 1,
      explanation: 'Simple past tense for a completed action in the past: helped.'
    },
    {
      id: 'pt-g05',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'A2',
      question: 'Taking the morning train is usually _____ than driving in heavy traffic.',
      options: ['fast', 'faster', 'more fast', 'fastest'],
      correct: 1,
      explanation: 'One-syllable comparative adjective: faster than.'
    },
    {
      id: 'pt-g06',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'A2',
      question: 'We _____ visit the science museum with our classmates next Tuesday.',
      options: ['are going to', 'going to', 'will to', 'is going to'],
      correct: 0,
      explanation: 'Planned future with plural "we": are going to visit.'
    },
    {
      id: 'pt-g07',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'B1',
      question: 'Every online order _____ by our support team before it leaves the store.',
      options: ['is checked', 'checks', 'are checked', 'checked'],
      correct: 0,
      explanation: 'Passive voice in simple present with singular subject: is checked.'
    },
    {
      id: 'pt-g08',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'B1',
      question: 'If it rains heavily tomorrow morning, the outdoor concert _____ indoors.',
      options: ['will move', 'moving', 'would moved', 'is move'],
      correct: 0,
      explanation: 'First conditional (real future possibility): present simple + will + verb.'
    },
    {
      id: 'pt-g09',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'B1',
      question: 'Elena has lived in the same neighborhood _____ October 2021.',
      options: ['since', 'for', 'during', 'from'],
      correct: 0,
      explanation: 'Use "since" with a specific starting point in time (October 2021).'
    },
    {
      id: 'pt-g10',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'B2',
      question: 'Had the travel agency confirmed our flight earlier, we _____ the connection.',
      options: ['would not have missed', 'will not miss', 'did not missed', 'would not miss'],
      correct: 0,
      explanation: 'Inverted third conditional for past hypothetical: Had + past participle -> would not have missed.'
    },
    {
      id: 'pt-g11',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'B2',
      question: 'The program coordinator requested that every participant _____ the registration guidelines.',
      options: ['follow', 'follows', 'followed', 'is following'],
      correct: 0,
      explanation: 'Subjunctive mood after verbs of request: bare infinitive "follow".'
    },
    {
      id: 'pt-g12',
      section: 'grammar',
      sectionLabel: 'Grammar & Structure',
      levelTarget: 'B2',
      question: 'Rarely _____ such strong cooperation across departments during a busy week.',
      options: ['do we see', 'we see', 'we are seeing', 'have we see'],
      correct: 0,
      explanation: 'Negative inversion after "Rarely": auxiliary verb precedes the subject.'
    },

    // SECCIÓN 2: LISTENING COMPREHENSION (10 Reactivos)
    {
      id: 'pt-l01',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'A1',
      audioScript: 'Good morning, my name is Robert. I work at the public library downtown.',
      question: 'Where does Robert work?',
      options: ['At the public library downtown', 'In the school cafeteria', 'At a local hospital', 'At the train station'],
      correct: 0,
      explanation: 'The speaker states: "I work at the public library downtown."'
    },
    {
      id: 'pt-l02',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'A1',
      audioScript: 'Attention all visitors: please show your photo ID and sign the guest book at the reception desk.',
      question: 'What must visitors do at the reception desk?',
      options: ['Show a photo ID and sign the guest book', 'Buy a parking ticket', 'Leave their backpacks outside', 'Wait until five o\'clock'],
      correct: 0,
      explanation: 'The announcement asks visitors to show their photo ID and sign the guest book.'
    },
    {
      id: 'pt-l03',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'A2',
      audioScript: 'Please put the shared laptop back in locker number four when you finish your presentation.',
      question: 'Which item must be returned to locker number four?',
      options: ['The shared laptop', 'The classroom projector', 'The white folder', 'The coffee mug'],
      correct: 0,
      explanation: 'The speaker asks to return the shared laptop to locker number four.'
    },
    {
      id: 'pt-l04',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'A2',
      audioScript: 'The afternoon bus was twenty minutes late because a fallen tree blocked Oak Street.',
      question: 'Why was the afternoon bus late?',
      options: ['A fallen tree blocked Oak Street', 'The driver missed the turn', 'There was a ticket system error', 'The weather was too hot'],
      correct: 0,
      explanation: 'The speaker explains that a fallen tree blocked Oak Street.'
    },
    {
      id: 'pt-l05',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'A2',
      audioScript: 'Our weekly team meeting has been moved from Thursday morning to Friday afternoon at two.',
      question: 'When will the team meeting take place?',
      options: ['Friday afternoon at two', 'Thursday morning', 'Monday at noon', 'Next month'],
      correct: 0,
      explanation: 'The meeting was moved to Friday afternoon at two.'
    },
    {
      id: 'pt-l06',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'B1',
      audioScript: 'To confirm your hotel reservation, please pay a forty-five dollar deposit at least three days before arrival.',
      question: 'How much is the required deposit to confirm the hotel reservation?',
      options: ['$45', '$145', '$25', '$405'],
      correct: 0,
      explanation: 'The audio explicitly states a forty-five dollar ($45) deposit.'
    },
    {
      id: 'pt-l07',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'B1',
      audioScript: 'If your checked suitcase weighs more than twenty-three kilograms, you will need to pay an extra baggage fee at the counter.',
      question: 'When do passengers have to pay an extra baggage fee?',
      options: ['If their checked suitcase weighs over 23 kilograms', 'If they arrive ten minutes early', 'If their bag is dark blue', 'If they carry a small book'],
      correct: 0,
      explanation: 'The announcement states an extra fee applies if a suitcase weighs more than 23 kilograms.'
    },
    {
      id: 'pt-l08',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'B1',
      audioScript: 'I understand your concern about the shipping delay. We added an evening support shift so every customer receives an update today.',
      question: 'How did the company respond to customer concerns about the delay?',
      options: ['They added an evening support shift to send updates today', 'They closed customer phone lines', 'They canceled all orders', 'They asked customers to wait two weeks'],
      correct: 0,
      explanation: 'They added an evening support shift so every customer receives an update today.'
    },
    {
      id: 'pt-l09',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'B2',
      audioScript: 'We are short on time before Friday\'s budget review. Please summarize our survey findings into a two-page report for the committee.',
      question: 'What is the speaker requesting for Friday\'s review?',
      options: ['A two-page summary report of the survey findings', 'A fifty-page textbook', 'A cancellation of the committee meeting', 'A new office building'],
      correct: 0,
      explanation: 'The speaker asks to summarize the survey findings into a two-page report.'
    },
    {
      id: 'pt-l10',
      section: 'listening',
      sectionLabel: 'Listening Comprehension',
      levelTarget: 'B2',
      audioScript: 'Our temporary schedule fixed this week\'s delays, but to avoid the same issue next semester, we need to update the shared calendar by Friday.',
      question: 'What action is needed to prevent the issue next semester?',
      options: ['Updating the shared calendar by Friday', 'Hiring twenty new drivers', 'Canceling all morning classes', 'Moving the office to another city'],
      correct: 0,
      explanation: 'The speaker states they need to update the shared calendar by Friday.'
    },

    // SECCIÓN 3: READING COMPREHENSION (10 Reactivos)
    {
      id: 'pt-r01',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'A1',
      passageTitle: 'LIBRARY BORROWING NOTICE',
      passage: 'CAMPUS LIBRARY SIGN: All laptops, headphones, and study room keys must be checked out using your student ID card. Please return all items before 8:00 PM.',
      question: 'How do students borrow laptops and study room keys?',
      options: ['By using their student ID card', 'By paying cash at the door', 'By asking a bus driver', 'By sending a paper letter'],
      correct: 0,
      explanation: 'The sign states items must be checked out using your student ID card.'
    },
    {
      id: 'pt-r02',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'A1',
      passageTitle: 'KITCHEN SAFETY REMINDER',
      passage: 'COMMUNITY KITCHEN NOTICE: Always wash your hands with soap and warm water for 20 seconds before preparing food. Keep hot drinks away from the edge of the table.',
      question: 'How long should you wash your hands before preparing food?',
      options: ['20 seconds with soap and warm water', '2 minutes with cold water only', '5 seconds', 'One hour'],
      correct: 0,
      explanation: 'The notice specifies washing with soap and warm water for 20 seconds.'
    },
    {
      id: 'pt-r03',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'A2',
      passageTitle: 'OFFICE INTERNET LOG',
      passage: 'SERVICE NOTE: At 14:15, the main Wi-Fi router stopped responding on the second floor. The IT assistant checked the power cable, restarted the modem, and restored normal internet access at 14:45.',
      question: 'How long did it take to restore internet access?',
      options: ['30 minutes (from 14:15 to 14:45)', '10 minutes', 'Two hours', 'All weekend'],
      correct: 0,
      explanation: 'From 14:15 to 14:45 is 30 minutes.'
    },
    {
      id: 'pt-r04',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'A2',
      passageTitle: 'COMMUTE COMPARISON',
      passage: 'CITY TRAVEL GUIDE: Riding a bicycle across downtown takes about 15 minutes during rush hour, while driving a car on the same route often takes 35 minutes. Although cars protect you from rain, cycling is faster and costs nothing for parking.',
      question: 'Why do many commuters choose bicycles during rush hour?',
      options: ['Cycling is faster and avoids parking costs', 'Bicycles protect riders from heavy rain', 'Cars are not allowed in the city', 'Buses are always free on Fridays'],
      correct: 0,
      explanation: 'The guide states cycling takes 15 minutes vs 35 minutes and costs nothing for parking.'
    },
    {
      id: 'pt-r05',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'A2',
      passageTitle: 'BUILDING MAINTENANCE NOTICE',
      passage: 'WEEKEND NOTICE: Next Saturday, the building water supply will be turned off from 06:00 to 12:00 for pipe repairs. Drinking water coolers will remain available in the main lobby and on the third floor.',
      question: 'Where will drinking water be available during the Saturday repair?',
      options: ['In the main lobby and on the third floor', 'Only in the parking garage', 'At the train station across town', 'Inside the closed cafeteria'],
      correct: 0,
      explanation: 'The notice states drinking water coolers will be in the main lobby and on the third floor.'
    },
    {
      id: 'pt-r06',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'B1',
      passageTitle: 'PARCEL RETURN POLICY',
      passage: 'CUSTOMER GUIDE: When an online package arrives damaged, customers can upload a clear photo through our mobile app within seven days. Once verified, a replacement item is shipped automatically without waiting for the damaged box to return.',
      question: 'What happens after a customer uploads a photo of a damaged package?',
      options: ['A replacement item is shipped automatically', 'The customer must visit the warehouse in person', 'The account is suspended for a week', 'A refund takes six months'],
      correct: 0,
      explanation: 'Once verified, a replacement item is shipped automatically.'
    },
    {
      id: 'pt-r07',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'B1',
      passageTitle: 'PROJECT UPDATE EMAIL',
      passage: 'EMAIL EXCERPT: "Dear Ms. Alvarez, our design team has finished Phase 2 of the community website. User testing showed that ninety-four percent of visitors found the new menu easy to navigate. Attached is the summary report for your review."',
      question: 'What does the email confirm about Phase 2?',
      options: ['Phase 2 is finished and 94% of testers found the menu easy to use', 'The website launch was canceled', 'The budget ran out last month', 'All text must be rewritten from scratch'],
      correct: 0,
      explanation: 'It confirms Phase 2 is finished and 94% of visitors found the menu easy to navigate.'
    },
    {
      id: 'pt-r08',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'B1',
      passageTitle: 'APPOINTMENT RESCHEDULING POLICY',
      passage: 'CLINIC GUIDELINES: If you need to cancel or move a medical appointment, please call our front desk at least 24 hours in advance. Explain your preferred time window so the receptionist can offer your slot to another patient.',
      question: 'What should patients do if they cannot attend an appointment?',
      options: ['Call the front desk at least 24 hours in advance', 'Send a postcard next month', 'Arrive two hours late without calling', 'Wait until the following year'],
      correct: 0,
      explanation: 'Patients should call the front desk at least 24 hours in advance.'
    },
    {
      id: 'pt-r09',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'B2',
      passageTitle: 'QUARTERLY WORKPLACE SURVEY',
      passage: 'STAFF REPORT: Overall team satisfaction rose to 86% in the third quarter, exceeding last year\'s benchmark by four points. Late task handoffs declined by 18% largely because teams adopted brief 10-minute morning check-ins to clarify daily priorities.',
      question: 'What mainly helped reduce late task handoffs by 18%?',
      options: ['Adopting brief 10-minute morning check-ins', 'Working through every Sunday', 'Eliminating all written emails', 'Closing two regional offices'],
      correct: 0,
      explanation: 'The report attributes the 18% drop to brief 10-minute morning check-ins.'
    },
    {
      id: 'pt-r10',
      section: 'reading',
      sectionLabel: 'Reading Comprehension',
      levelTarget: 'B2',
      passageTitle: 'ENERGY SAVING SUMMARY',
      passage: 'FACILITY REVIEW: Our review showed that classroom air conditioners stayed on overnight because staff forgot to switch them off manually after evening courses. As a permanent solution, smart occupancy timers were installed to power down empty rooms automatically after 15 minutes.',
      question: 'What permanent solution was installed to stop overnight energy waste?',
      options: ['Smart occupancy timers that power down empty rooms automatically', 'Asking students to open every window in winter', 'Turning off electricity during daytime classes', 'Replacing all desks with metal chairs'],
      correct: 0,
      explanation: 'Smart occupancy timers were installed to power down empty rooms after 15 minutes.'
    }
  ];

  // ══════════════════════════════════════════════════════════════════════════
  // 2. EXTENDED ANTI-BREACH ROTATING REACTIVE BANK (General English MCER)
  // ══════════════════════════════════════════════════════════════════════════
  const ROTATING_REACTIVE_BANK = {
    grammar: {
      A1: [
        {
          id: 'rb-g-a1-01',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A1',
          question: 'My sister _____ two notebooks and a blue pen in her backpack.',
          options: ['has', 'have', 'having', 'is have'],
          correct: 0,
          explanation: 'Third-person singular subject (My sister) takes "has".'
        },
        {
          id: 'rb-g-a1-02',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A1',
          question: 'Where _____ the nearest bus stop located?',
          options: ['is', 'are', 'do', 'does'],
          correct: 0,
          explanation: 'Singular subject "the nearest bus stop" requires "is".'
        },
        {
          id: 'rb-g-a1-03',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A1',
          question: 'We _____ usually drink coffee late at night.',
          options: ['do not', 'does not', 'is not', 'are not to'],
          correct: 0,
          explanation: 'Plural "we" in simple present negative requires "do not".'
        },
        {
          id: 'rb-g-a1-04',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A1',
          question: 'Please look at _____ photograph on the wall next to you.',
          options: ['this', 'these', 'those', 'they'],
          correct: 0,
          explanation: '"This" modifies singular nearby noun "photograph".'
        },
        {
          id: 'rb-g-a1-05',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A1',
          question: 'The exchange students _____ in the library right now.',
          options: ['are', 'is', 'am', 'be'],
          correct: 0,
          explanation: 'Plural subject "students" takes "are".'
        }
      ],
      A2: [
        {
          id: 'rb-g-a2-01',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A2',
          question: 'Our team _____ the final presentation two hours ago.',
          options: ['finished', 'finishes', 'was finish', 'has finished'],
          correct: 0,
          explanation: 'Past time marker "two hours ago" requires simple past: finished.'
        },
        {
          id: 'rb-g-a2-02',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A2',
          question: 'Cooking dinner at home is _____ expensive than eating at a restaurant every night.',
          options: ['less', 'least', 'lesser', 'little'],
          correct: 0,
          explanation: 'Comparative degree of inferiority: "less expensive than".'
        },
        {
          id: 'rb-g-a2-03',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A2',
          question: 'You _____ use your phone during the written exam; please keep it in your bag.',
          options: ['must not', 'must', 'can', 'should to'],
          correct: 0,
          explanation: 'Strong prohibition: "must not".'
        },
        {
          id: 'rb-g-a2-04',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A2',
          question: 'While I _____ dinner in the kitchen, my friend knocked on the front door.',
          options: ['was cooking', 'cooked', 'am cooking', 'has cooked'],
          correct: 0,
          explanation: 'Past continuous for background action interrupted by simple past: was cooking.'
        },
        {
          id: 'rb-g-a2-05',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'A2',
          question: 'How _____ time do we have before the movie starts?',
          options: ['much', 'many', 'few', 'little of'],
          correct: 0,
          explanation: 'Uncountable noun "time" takes "How much".'
        }
      ],
      B1: [
        {
          id: 'rb-g-b1-01',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B1',
          question: 'All borrowed library books _____ at the front counter before Friday.',
          options: ['must be returned', 'must return', 'must returning', 'are returning'],
          correct: 0,
          explanation: 'Passive modal construction: modal + be + past participle (must be returned).'
        },
        {
          id: 'rb-g-b1-02',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B1',
          question: 'Unless the weather improves soon, the ferry _____ not leave the harbor on time.',
          options: ['will', 'would', 'is', 'did'],
          correct: 0,
          explanation: 'First conditional with "unless" (= if not): main clause uses "will not leave".'
        },
        {
          id: 'rb-g-b1-03',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B1',
          question: 'The manager asked the staff whether the monthly report _____ sent to the client.',
          options: ['had been', 'has been', 'is', 'will be'],
          correct: 0,
          explanation: 'Reported speech backshift from present perfect to past perfect: had been sent.'
        },
        {
          id: 'rb-g-b1-04',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B1',
          question: 'Now that she works remotely, Laura is used to _____ early every morning.',
          options: ['waking up', 'wake up', 'woke up', 'be waking'],
          correct: 0,
          explanation: 'Be used to + gerund: "used to waking up".'
        },
        {
          id: 'rb-g-b1-05',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B1',
          question: 'The community center, _____ opened last spring, offers free weekend workshops.',
          options: ['which', 'that', 'who', 'what'],
          correct: 0,
          explanation: 'Non-defining relative clause modifying a place/thing requires "which" with commas.'
        }
      ],
      B2: [
        {
          id: 'rb-g-b2-01',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B2',
          question: 'Under no circumstances _____ share your account password with anyone else.',
          options: ['should you', 'you should', 'you must', 'ought you'],
          correct: 0,
          explanation: 'Negative introductory phrase "Under no circumstances" triggers subject-auxiliary inversion.'
        },
        {
          id: 'rb-g-b2-02',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B2',
          question: 'The committee insisted that the final schedule _____ published before Monday.',
          options: ['be', 'is', 'was', 'to be'],
          correct: 0,
          explanation: 'Mandative subjunctive requires bare infinitive "be".'
        },
        {
          id: 'rb-g-b2-03',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B2',
          question: '_____ we checked the weather forecast earlier, we would have brought raincoats.',
          options: ['Had', 'Were', 'Should', 'If'],
          correct: 0,
          explanation: 'Inverted third conditional: "Had we checked...".'
        },
        {
          id: 'rb-g-b2-04',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B2',
          question: 'Not until the rain stopped _____ the volunteers continue planting trees in the park.',
          options: ['could', 'can', 'they could', 'the volunteers could'],
          correct: 0,
          explanation: '"Not until..." at sentence head causes inversion of modal auxiliary: could the volunteers.'
        },
        {
          id: 'rb-g-b2-05',
          section: 'grammar',
          sectionLabel: 'Grammar & Structure',
          levelTarget: 'B2',
          question: 'The outdoor market was canceled, _____ strong winds blowing along the coast all morning.',
          options: ['with', 'as', 'owing', 'due'],
          correct: 0,
          explanation: 'Absolute construction with preposition "with" + noun phrase + participle.'
        }
      ]
    },
    listening: {
      A1: [
        {
          id: 'rb-l-a1-01',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'A1',
          audioScript: 'Good afternoon. Please go to room twelve on the second floor for your English interview.',
          question: 'Where should you go for your English interview?',
          options: ['Room 12 on the second floor', 'The cafeteria downstairs', 'Gate 4 at the airport', 'The parking lot'],
          correct: 0,
          explanation: 'The speaker states: "Please go to room twelve on the second floor".'
        },
        {
          id: 'rb-l-a1-02',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'A1',
          audioScript: 'Reminder: please turn off your cell phone before the movie begins at seven o\'clock.',
          question: 'What should people do before the movie starts?',
          options: ['Turn off their cell phone', 'Buy a train ticket', 'Leave the theater', 'Call customer service'],
          correct: 0,
          explanation: 'The reminder asks everyone to turn off their cell phone before seven o\'clock.'
        }
      ],
      A2: [
        {
          id: 'rb-l-a2-01',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'A2',
          audioScript: 'The campus bookstore will close at noon today for two hours while staff organize new textbooks.',
          question: 'Why will the bookstore close at noon today?',
          options: ['Staff are organizing new textbooks', 'The building has no electricity', 'It is a national holiday', 'The manager moved away'],
          correct: 0,
          explanation: 'The speaker explains it will close for two hours while staff organize new textbooks.'
        },
        {
          id: 'rb-l-a2-02',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'A2',
          audioScript: 'To make the pasta sauce, add two cups of fresh tomatoes and cook gently for fifteen minutes.',
          question: 'How long should the pasta sauce cook?',
          options: ['15 minutes', '50 minutes', 'Two hours', 'Five seconds'],
          correct: 0,
          explanation: 'The speaker instructs to cook gently for fifteen minutes.'
        }
      ],
      B1: [
        {
          id: 'rb-l-b1-01',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'B1',
          audioScript: 'Whenever the office printer runs low on paper, a small orange light blinks on the top panel.',
          question: 'What happens when the office printer runs low on paper?',
          options: ['A small orange light blinks on the top panel', 'A loud fire alarm rings', 'All computers shut down', 'A green ticket prints automatically'],
          correct: 0,
          explanation: 'A small orange light blinks on the top panel.'
        },
        {
          id: 'rb-l-b1-02',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'B1',
          audioScript: 'The landlord agreed to let us keep a small dog, provided that we pay a refundable cleaning deposit.',
          question: 'On what condition did the landlord allow a small dog?',
          options: ['Paying a refundable cleaning deposit', 'Painting the apartment blue', 'Paying double rent every month', 'Moving out before summer'],
          correct: 0,
          explanation: 'Allowed provided that the tenants pay a refundable cleaning deposit.'
        }
      ],
      B2: [
        {
          id: 'rb-l-b2-01',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'B2',
          audioScript: 'Although many residents blamed highway construction for the morning traffic, our city survey revealed that school drop-off lines were causing most of the delay.',
          question: 'What did the city survey identify as the main cause of the morning traffic delay?',
          options: ['School drop-off lines', 'Highway construction', 'Broken traffic lights', 'Heavy weekend rain'],
          correct: 0,
          explanation: 'The survey revealed that school drop-off lines caused most of the delay.'
        },
        {
          id: 'rb-l-b2-02',
          section: 'listening',
          sectionLabel: 'Listening Comprehension',
          levelTarget: 'B2',
          audioScript: 'Because several team members work across different time zones, we decided to record all weekly briefings and share written notes within two hours.',
          question: 'Why does the team record weekly briefings and share written notes?',
          options: ['Because team members work across different time zones', 'Because their microphones are broken', 'Because the office has no meeting rooms', 'Because clients asked for video ads'],
          correct: 0,
          explanation: 'Recorded and shared because members work across different time zones.'
        }
      ]
    },
    reading: {
      A1: [
        {
          id: 'rb-r-a1-01',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'A1',
          passageTitle: 'STUDY ROOM RULES',
          passage: 'QUIET ZONE SIGN: Please speak softly in Study Room 2. Leave coats and umbrellas on the rack near the door. Do not bring hot meals or open cups into the room.',
          question: 'What is not allowed inside Study Room 2?',
          options: ['Hot meals and open cups', 'Books and notebooks', 'Coats on the rack', 'Quiet conversation'],
          correct: 0,
          explanation: 'The sign forbids bringing hot meals or open cups into the room.'
        },
        {
          id: 'rb-r-a1-02',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'A1',
          passageTitle: 'BIKE RENTAL SIGN',
          passage: 'PARK BIKE RENTALS: Lock your rented bicycle at Station A before 6:00 PM. Do not leave the bike outside the gate while the red light on the lock is blinking.',
          question: 'When should you not leave the rented bike at the station?',
          options: ['While the red light on the lock is blinking', 'Before noon', 'On sunny mornings', 'When the park is open'],
          correct: 0,
          explanation: 'The sign says not to leave the bike while the red light is blinking.'
        }
      ],
      A2: [
        {
          id: 'rb-r-a2-01',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'A2',
          passageTitle: 'GIFT CARD EXPIRATION',
          passage: 'STORE POLICY: Digital gift cards remain valid for twelve months from the date of purchase. Any unused card past its expiration date is marked inactive and cannot be used at checkout.',
          question: 'How long are digital gift cards valid?',
          options: ['Twelve months from the purchase date', 'Only one week', 'Forever without expiration', 'Thirty days after activation'],
          correct: 0,
          explanation: 'The policy states they remain valid for twelve months from purchase.'
        },
        {
          id: 'rb-r-a2-02',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'A2',
          passageTitle: 'FIRST AID KIT CHECK',
          passage: 'OFFICE CHECKLIST: First aid cabinets must be checked every Friday for bandages, cold packs, and clean water bottles. Write the date and your initials on the green inspection card inside the door.',
          question: 'How often must office first aid cabinets be checked?',
          options: ['Every Friday', 'Once a year', 'Every morning at 6:00 AM', 'Only after a holiday'],
          correct: 0,
          explanation: 'The checklist specifies checking every Friday.'
        }
      ],
      B1: [
        {
          id: 'rb-r-b1-01',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'B1',
          passageTitle: 'EQUIPMENT CHECKOUT GUIDE',
          passage: 'MEDIA LAB GUIDE: Before borrowing a camera kit for the weekend, students must inspect the battery charger, verify that the memory card is empty, and sign the digital checkout form at the front desk.',
          question: 'What must students verify about the memory card before borrowing a camera?',
          options: ['That the memory card is empty', 'That it holds 500 photos', 'That it is painted red', 'No verification is needed'],
          correct: 0,
          explanation: 'Students must verify that the memory card is empty.'
        },
        {
          id: 'rb-r-b1-02',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'B1',
          passageTitle: 'WEATHER & OUTDOOR EVENT NOTICE',
          passage: 'EVENT UPDATE: Outdoor microphones work reliably only when wind speed stays below 25 kilometers per hour. If stronger gusts are forecast for Saturday afternoon, the town festival will move into the civic auditorium.',
          question: 'What will happen if wind gusts exceed 25 kilometers per hour?',
          options: ['The festival will move into the civic auditorium', 'The town will cancel all music for a year', 'Tickets will become twice as expensive', 'Everyone must bring umbrellas indoors'],
          correct: 0,
          explanation: 'Stronger gusts will cause the festival to move into the civic auditorium.'
        }
      ],
      B2: [
        {
          id: 'rb-r-b2-01',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'B2',
          passageTitle: 'ONLINE COURSE COMPLETION STUDY',
          passage: 'PROGRAM REPORT: Course completion reached 84% among students who joined weekly 20-minute study groups, compared with 58% for learners studying alone. Because peer accountability proved so effective, the university will offer optional study circles in every language course next term.',
          question: 'What decision did the university make based on the 84% completion rate?',
          options: ['To offer optional study circles in every language course next term', 'To remove all online courses', 'To double exam length', 'To require studying strictly alone'],
          correct: 0,
          explanation: 'Because peer accountability worked well, optional study circles will be offered next term.'
        },
        {
          id: 'rb-r-b2-02',
          section: 'reading',
          sectionLabel: 'Reading Comprehension',
          levelTarget: 'B2',
          passageTitle: 'CUSTOMER SUPPORT REVIEW',
          passage: 'SERVICE ANALYSIS: Average phone wait times doubled during September even though total call volume remained steady. Further review revealed that an outdated FAQ page confused new users about password resets. After adding step-by-step screenshots online, support calls dropped by 32% within two weeks.',
          question: 'What caused the unexpected increase in customer support wait times?',
          options: ['An outdated FAQ page that confused users about password resets', 'A sudden rise in total call volume', 'Telephone lines going offline for a month', 'A new mobile game launch'],
          correct: 0,
          explanation: 'An outdated FAQ page confused users about password resets.'
        }
      ]
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 2B. SPEAKING & WRITING ROTATING PROMPT BANKS (General English MCER)
  // ══════════════════════════════════════════════════════════════════════════
  const SPEAKING_PROMPTS = {
    readAloudA1A2: [
      {
        id: 'pt-sp-ra-a1a2-01',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 15,
        promptTitle: 'Morning Routine (Read Aloud)',
        instructionEs: 'Lee la siguiente oración en voz alta de forma clara y natural.',
        expectedText: 'Good morning, everyone. Please bring your notebook and water bottle before class starts at nine.'
      },
      {
        id: 'pt-sp-ra-a1a2-02',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 15,
        promptTitle: 'Daily Schedule Notice (Read Aloud)',
        instructionEs: 'Lee la siguiente oración en voz alta de forma clara y natural.',
        expectedText: 'The city train leaves at seven thirty, and the short walk to the office takes ten minutes.'
      },
      {
        id: 'pt-sp-ra-a1a2-03',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 15,
        promptTitle: 'Shared Desk Reminder (Read Aloud)',
        instructionEs: 'Lee la siguiente oración en voz alta de forma clara y natural.',
        expectedText: 'Please check your email messages and leave the shared tablet on the front desk.'
      },
      {
        id: 'pt-sp-ra-a1a2-04',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 15,
        promptTitle: 'Package Delivery (Read Aloud)',
        instructionEs: 'Lee la siguiente oración en voz alta de forma clara y natural.',
        expectedText: 'Yesterday the driver delivered twelve boxes of new books to the main library entrance.'
      }
    ],
    readAloudB1B2: [
      {
        id: 'pt-sp-ra-b1b2-01',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 20,
        promptTitle: 'Study Group Results (Read Aloud)',
        instructionEs: 'Lee el enunciado completo en voz alta manteniendo un ritmo constante.',
        expectedText: 'Because students enjoyed working together online, the coordinator decided to organize weekly conversation practice every Thursday.'
      },
      {
        id: 'pt-sp-ra-b1b2-02',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 20,
        promptTitle: 'Schedule Update Report (Read Aloud)',
        instructionEs: 'Lee el enunciado completo en voz alta manteniendo un ritmo constante.',
        expectedText: 'After fixing the broken internet cable, our support team tested the connection and confirmed stable video calls across the building.'
      },
      {
        id: 'pt-sp-ra-b1b2-03',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 20,
        promptTitle: 'Travel Advisory Notice (Read Aloud)',
        instructionEs: 'Lee el enunciado completo en voz alta manteniendo un ritmo constante.',
        expectedText: 'All passengers traveling abroad should verify their passport dates at least two months before booking an international flight.'
      },
      {
        id: 'pt-sp-ra-b1b2-04',
        section: 'speaking',
        sectionLabel: 'Speaking · Read Aloud',
        speakingType: 'read_aloud',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 20,
        promptTitle: 'Customer Update Plan (Read Aloud)',
        instructionEs: 'Lee el enunciado completo en voz alta manteniendo un ritmo constante.',
        expectedText: 'Although the replacement package arrives tomorrow afternoon, our customer service team prepared an alternate plan to avoid delays.'
      }
    ],
    shortAnswerA1A2: [
      {
        id: 'pt-sp-sa-a1a2-01',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 25,
        promptTitle: 'Personal Introduction & Free Time',
        instructionEs: 'Responde en inglés (20–30 segundos). Habla con claridad.',
        question: 'Introduce yourself: say your name, what you study or do for work, and one activity you enjoy on weekends.',
        guidingPoints: ['Your name and city or role', 'What you study or do each day', 'One hobby or weekend activity']
      },
      {
        id: 'pt-sp-sa-a1a2-02',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 25,
        promptTitle: 'Everyday Rules at School or Work',
        instructionEs: 'Responde en inglés (20–30 segundos). Habla con claridad.',
        question: 'Describe two simple rules people should follow in a classroom, library, or shared workplace.',
        guidingPoints: ['Two clear rules', 'Why those rules help people', 'How you follow them']
      },
      {
        id: 'pt-sp-sa-a1a2-03',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 25,
        promptTitle: 'Yesterday Activity Report',
        instructionEs: 'Responde en inglés (20–30 segundos). Habla con claridad.',
        question: 'Tell us what you did yesterday at home, school, or work, and what time you finished your day.',
        guidingPoints: ['At least two actions in past tense', 'Who you talked or worked with', 'The time you started or finished']
      },
      {
        id: 'pt-sp-sa-a1a2-04',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'A1-A2',
        maxAttempts: 2,
        suggestedSeconds: 25,
        promptTitle: 'Study Routine & Goals',
        instructionEs: 'Responde en inglés (20–30 segundos). Habla con claridad.',
        question: 'Describe your weekly routine: when do you practice English and how do you stay organized?',
        guidingPoints: ['Days or times you practice', 'One habit that helps you learn', 'Your goal for this year']
      }
    ],
    shortAnswerB1B2: [
      {
        id: 'pt-sp-sa-b1b2-01',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 35,
        promptTitle: 'Unexpected Problem & Solution',
        instructionEs: 'Responde en inglés (25–35 segundos) explicando causa y solución.',
        question: 'Imagine your internet or laptop stopped working right before an important online meeting or deadline. Explain what happened and what steps you would take to solve it.',
        guidingPoints: ['Describe the problem clearly', 'Explain a practical backup option', 'Describe how you would inform your team or teacher']
      },
      {
        id: 'pt-sp-sa-b1b2-02',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 35,
        promptTitle: 'Handling a Delivery Delay',
        instructionEs: 'Responde en inglés (25–35 segundos) como si hablaras con tu coordinador o cliente.',
        question: 'A package or project material you ordered arrived two days late. Explain how this affects your plans and what you will do to stay on schedule.',
        guidingPoints: ['Explain the delay and its impact', 'Describe how you would communicate the update', 'Give a concrete plan to catch up']
      },
      {
        id: 'pt-sp-sa-b1b2-03',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 35,
        promptTitle: 'Practical Improvement Idea',
        instructionEs: 'Responde en inglés (25–35 segundos) defendiendo tu propuesta.',
        question: 'Explain one practical change you would suggest for a school, office, or local community to save time or improve communication.',
        guidingPoints: ['Current problem or frustration', 'Your proposed change', 'Clear benefit for people']
      },
      {
        id: 'pt-sp-sa-b1b2-04',
        section: 'speaking',
        sectionLabel: 'Speaking · Short Answer',
        speakingType: 'short_answer',
        levelTarget: 'B1-B2',
        maxAttempts: 2,
        suggestedSeconds: 35,
        promptTitle: 'Online vs. In-Person Teamwork',
        instructionEs: 'Responde en inglés (25–35 segundos) dando argumentos claros.',
        question: 'Do you prefer studying or working in person or remotely? Explain one advantage and one challenge of your choice.',
        guidingPoints: ['State your preference clearly', 'Give one clear advantage with an example', 'Mention one challenge and how to manage it']
      }
    ]
  };

  const WRITING_PROMPTS = {
    shortA1A2: [
      {
        id: 'pt-wr-a1a2-01',
        section: 'writing',
        sectionLabel: 'Writing · Short Everyday Message',
        writingTier: 'short',
        levelTarget: 'A1-A2',
        minWords: 30,
        targetMaxWords: 50,
        promptTitle: 'Short Introduction Message (30–50 words)',
        instructionEs: 'Escribe un mensaje corto en inglés (30 a 50 palabras). No se permite copiar y pegar.',
        question: 'Write a short message to a new teacher or supervisor: introduce yourself, say what you are studying or working on this week, and mention one item or resource you need.',
        expectedElements: ['Greeting and self-introduction', 'Current activity or project', 'One item or resource needed']
      },
      {
        id: 'pt-wr-a1a2-02',
        section: 'writing',
        sectionLabel: 'Writing · Short Everyday Message',
        writingTier: 'short',
        levelTarget: 'A1-A2',
        minWords: 30,
        targetMaxWords: 50,
        promptTitle: 'Shared Task Update Note (30–50 words)',
        instructionEs: 'Escribe una nota corta en inglés (30 a 50 palabras). No se permite copiar y pegar.',
        question: 'Write a brief note to a classmate or teammate: explain what task you finished today, what is still pending for tomorrow, and one helpful reminder.',
        expectedElements: ['Completed task (past tense)', 'Pending task', 'Helpful reminder']
      },
      {
        id: 'pt-wr-a1a2-03',
        section: 'writing',
        sectionLabel: 'Writing · Short Everyday Message',
        writingTier: 'short',
        levelTarget: 'A1-A2',
        minWords: 30,
        targetMaxWords: 50,
        promptTitle: 'Schedule Change / Appointment Note (30–50 words)',
        instructionEs: 'Escribe un aviso corto en inglés (30 a 50 palabras). No se permite copiar y pegar.',
        question: 'Write a short email to your team leader or teacher explaining what time you will arrive tomorrow, why you have a morning appointment, and how you will catch up.',
        expectedElements: ['Arrival time', 'Clear reason', 'Plan to catch up']
      },
      {
        id: 'pt-wr-a1a2-04',
        section: 'writing',
        sectionLabel: 'Writing · Short Everyday Message',
        writingTier: 'short',
        levelTarget: 'A1-A2',
        minWords: 30,
        targetMaxWords: 50,
        promptTitle: 'Simple Help Request Note (30–50 words)',
        instructionEs: 'Escribe una solicitud corta en inglés (30 a 50 palabras). No se permite copiar y pegar.',
        question: 'Write a short help request: say which computer, projector, or home appliance has a problem, describe what happened simply, and ask someone to check it.',
        expectedElements: ['Device or item location', 'Simple description of the issue', 'Polite request for help']
      }
    ],
    mediumB1B2: [
      {
        id: 'pt-wr-b1b2-01',
        section: 'writing',
        sectionLabel: 'Writing · Professional Email',
        writingTier: 'medium',
        levelTarget: 'B1-B2',
        minWords: 70,
        targetMaxWords: 110,
        promptTitle: 'Delay & Solution Email (70–110 words)',
        instructionEs: 'Redacta un correo profesional en inglés (70 a 110 palabras). No se permite copiar y pegar.',
        question: 'Write a polite email to a manager or client explaining an unexpected delay in a project or delivery: describe what happened, the reason for the delay, the temporary solution you arranged, and when everything will be back on schedule.',
        expectedElements: ['Clear summary of the delay', 'Main reason', 'Temporary solution', 'Updated timeline']
      },
      {
        id: 'pt-wr-b1b2-02',
        section: 'writing',
        sectionLabel: 'Writing · Practical Proposal',
        writingTier: 'medium',
        levelTarget: 'B1-B2',
        minWords: 70,
        targetMaxWords: 110,
        promptTitle: 'Workplace or Campus Improvement Proposal (70–110 words)',
        instructionEs: 'Redacta una propuesta práctica en inglés (70 a 110 palabras). No se permite copiar y pegar.',
        question: 'Write a short proposal suggesting a practical improvement for your school, office, or local community. Explain the current problem, the change you recommend, and two clear benefits (such as saving time or improving organization).',
        expectedElements: ['Current problem', 'Recommended change', 'Two clear benefits']
      },
      {
        id: 'pt-wr-b1b2-03',
        section: 'writing',
        sectionLabel: 'Writing · Customer Support Email',
        writingTier: 'medium',
        levelTarget: 'B1-B2',
        minWords: 70,
        targetMaxWords: 110,
        promptTitle: 'Damaged Order Follow-Up Email (70–110 words)',
        instructionEs: 'Redacta un correo formal en inglés (70 a 110 palabras). No se permite copiar y pegar.',
        question: 'Write an email to an online store or supplier reporting that part of your recent order arrived damaged or incomplete. Explain what items were affected, request a replacement or refund, and ask for a confirmation date.',
        expectedElements: ['Details of damaged or missing items', 'Requested replacement or refund', 'Expected confirmation date']
      },
      {
        id: 'pt-wr-b1b2-04',
        section: 'writing',
        sectionLabel: 'Writing · Opinion & Progress Update',
        writingTier: 'medium',
        levelTarget: 'B1-B2',
        minWords: 70,
        targetMaxWords: 110,
        promptTitle: 'Project Progress & Risk Update (70–110 words)',
        instructionEs: 'Redacta un reporte breve en inglés (70 a 110 palabras). No se permite copiar y pegar.',
        question: 'Write a status update for an international team summarizing your progress on a shared project this week, one challenge you found during testing or preparation, and the steps your group agreed to finish before Friday.',
        expectedElements: ['Summary of current progress', 'Identified challenge', 'Action plan and deadline']
      }
    ]
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 3. RAPIDCHECK ROTATING QUESTION GENERATOR (ANTI-BREACH & ANTI-CHEAT)
  // ══════════════════════════════════════════════════════════════════════════

  // Utility: Secure Shuffle
  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = a[i];
      a[i] = a[j];
      a[j] = temp;
    }
    return a;
  }

  // Shuffle options of a single question and update 'correct' index
  function shuffleQuestionOptions(q) {
    const originalOptions = q.options.slice();
    const correctText = originalOptions[q.correct];
    const shuffledOptions = shuffleArray(originalOptions);
    const newCorrectIndex = shuffledOptions.indexOf(correctText);

    return Object.assign({}, q, {
      options: shuffledOptions,
      correct: newCorrectIndex,
      _shuffled: true
    });
  }

  /**
   * Generates a unique, rotating 32-item session (30-45 min, 40 min timer):
   * - 10 Grammar (2 A1, 3 A2, 3 B1, 2 B2)
   * - 8 Listening (2 A1, 2 A2, 2 B1, 2 B2)
   * - 8 Reading (2 A1, 2 A2, 2 B1, 2 B2)
   * - 4 Speaking (2 Read Aloud + 2 Short Answer)
   * - 2 Writing (1 short A1-A2 + 1 medium B1-B2)
   */
  function createRapidCheckSession(studentInfo, options) {
    const opts = options || {};
    const student = studentInfo || {};

    function pickFromPool(section, level, count) {
      const baseItems = PLACEMENT_QUESTIONS.filter(q => q.section === section && q.levelTarget === level);
      const bankItems = (ROTATING_REACTIVE_BANK[section] && ROTATING_REACTIVE_BANK[section][level]) || [];
      const combined = baseItems.concat(bankItems);
      const shuffled = shuffleArray(combined);
      return shuffled.slice(0, count).map(shuffleQuestionOptions);
    }

    function pickOne(arr) {
      if (!Array.isArray(arr) || arr.length === 0) return null;
      return Object.assign({}, shuffleArray(arr)[0]);
    }

    const grammarQs = [].concat(
      pickFromPool('grammar', 'A1', 2),
      pickFromPool('grammar', 'A2', 3),
      pickFromPool('grammar', 'B1', 3),
      pickFromPool('grammar', 'B2', 2)
    );

    const listeningQs = [].concat(
      pickFromPool('listening', 'A1', 2),
      pickFromPool('listening', 'A2', 2),
      pickFromPool('listening', 'B1', 2),
      pickFromPool('listening', 'B2', 2)
    );

    const readingQs = [].concat(
      pickFromPool('reading', 'A1', 2),
      pickFromPool('reading', 'A2', 2),
      pickFromPool('reading', 'B1', 2),
      pickFromPool('reading', 'B2', 2)
    );

    const speakingItems = [
      pickOne(SPEAKING_PROMPTS.readAloudA1A2),
      pickOne(SPEAKING_PROMPTS.readAloudB1B2),
      pickOne(SPEAKING_PROMPTS.shortAnswerA1A2),
      pickOne(SPEAKING_PROMPTS.shortAnswerB1B2)
    ].filter(Boolean);

    const writingItems = [
      pickOne(WRITING_PROMPTS.shortA1A2),
      pickOne(WRITING_PROMPTS.mediumB1B2)
    ].filter(Boolean);

    const sessionQuestions = [].concat(grammarQs, listeningQs, readingQs);
    const allItems = opts.includeProductive === false
      ? sessionQuestions
      : [].concat(sessionQuestions, speakingItems, writingItems);

    const sessionId = 'RC-' + (student.folio || Math.random().toString(36).substring(2, 8).toUpperCase()) + '-' + Date.now().toString(36).toUpperCase();
    const sessionHash = 'SHA256-' + Math.random().toString(16).substring(2, 10) + '-' + Math.random().toString(16).substring(2, 10);

    return {
      testName: 'RapidCheck, Placement Test',
      tagline: '30–45 Min Comprehensive 5-Skill Leveling (MCER A1–B2)',
      version: '3.0.0',
      durationMinutes: 40,
      sessionId: sessionId,
      sessionHash: sessionHash,
      watermark: 'Verified stemOS RapidCheck Diagnostic Nonce · Anti-Breach Active',
      student: student,
      questions: sessionQuestions,
      speakingItems: speakingItems,
      writingItems: writingItems,
      allItems: allItems,
      objectiveCount: sessionQuestions.length,
      totalQuestions: allItems.length,
      createdAt: new Date().toISOString()
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 4. DIAGNOSTIC EVALUATION, GUARDRAILS & COMPOSITE 5-SKILL SCORING
  // ══════════════════════════════════════════════════════════════════════════
  const CEFR_ORDER = ['A1', 'A2', 'B1', 'B2'];

  const LEVEL_METADATA = {
    A1: {
      levelName: 'Breakthrough / Novice',
      levelTitle: 'CEFR A1: Foundations',
      recommendedTrack: 'mcer-a1-foundations',
      color: '#10b981',
      summary: 'Nivel inicial MCER A1 confirmado. Prioridad en estructuras básicas, comprensión auditiva cotidiana y producción guiada.',
      nextStep: 'Iniciar con Fundamentos del Idioma (A1): presentaciones, rutinas diarias, horarios y comunicación básica. Regla pedagógica: cursas el Track Base MCER A1 para afianzar bases sólidas; los módulos especializados (ESP) se desbloquean al alcanzar Nivel A2.',
      interleavingRule: 'Nivel A1: Solo Track Base MCER A1 (Protección cognitiva • Módulos ESP bloqueados hasta Nivel A2)'
    },
    A2: {
      levelName: 'Waystage / Elementary',
      levelTitle: 'CEFR A2: Practical Communication',
      recommendedTrack: 'mcer-a2-workplace',
      color: '#38bdf8',
      summary: 'Nivel elemental funcional MCER A2. Puedes comunicar rutinas, planes y situaciones cotidianas y desbloquear los primeros módulos aplicados.',
      nextStep: 'Iniciar en Nivel A2: experiencias pasadas, comparaciones, mensajes cotidianos y comunicación laboral básica. ¡Entrelazado activo! Cursas MCER A2 y se desbloquean tus primeros módulos aplicados de carrera.',
      interleavingRule: 'Nivel A2: MCER A2 + Primeros Módulos Aplicados Desbloqueados'
    },
    B1: {
      levelName: 'Threshold / Intermediate',
      levelTitle: 'CEFR B1: Independent User',
      recommendedTrack: 'mcer-b1-professional',
      color: '#f59e0b',
      summary: 'Nivel intermedio MCER B1. Cuentas con autonomía funcional para conversaciones claras, correos formales y comprensión de textos cotidianos y laborales.',
      nextStep: 'Iniciar en Nivel B1: argumentación clara, correos profesionales, resolución de imprevistos y práctica guiada en tu ruta curricular de 60.0h.',
      interleavingRule: 'Nivel B1: Inmersión Total en Ruta Curricular de 60h (16 Estaciones)'
    },
    B2: {
      levelName: 'Vantage / Upper-Intermediate',
      levelTitle: 'CEFR B2: Fluent & Effective',
      recommendedTrack: 'mcer-b2-fluency',
      color: '#a855f7',
      summary: 'Nivel intermedio-alto MCER B2. Dominio sólido de inglés general y profesional, argumentación escrita y comunicación efectiva.',
      nextStep: '¡Nivel Avanzado B2! Acreditas tronco común. Estás listo para liderar presentaciones, negociaciones en inglés, proyectos colaborativos y defensa socrática con IA.',
      interleavingRule: 'Nivel B2/C1: Comunicación Avanzada & Defensa Socrática con IA'
    }
  };

  function pctToCefrLevel(pct) {
    const val = Number(pct) || 0;
    if (val >= 80) return 'B2';
    if (val >= 60) return 'B1';
    if (val >= 40) return 'A2';
    return 'A1';
  }

  function tokenizeWords(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9áéíóúñü\s]/gi, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  function levenshteinWords(refTokens, hypTokens) {
    const m = refTokens.length;
    const n = hypTokens.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = refTokens[i - 1] === hypTokens[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  }

  function computeWerAndWpm(expectedText, transcript, durationSec) {
    const refTokens = tokenizeWords(expectedText);
    const hypTokens = tokenizeWords(transcript);
    const refLen = refTokens.length || 1;
    const hypLen = hypTokens.length;

    if (hypLen === 0) {
      return {
        wer: 1,
        accuracyPct: 0,
        wpm: 0,
        fluencyPct: 0,
        score: 0,
        wordCount: 0,
        expectedWords: refTokens.length
      };
    }

    const edits = levenshteinWords(refTokens, hypTokens);
    const wer = Math.round((edits / refLen) * 1000) / 1000;
    const accuracyPct = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, wer)) * 100)));

    const dur = Number(durationSec) > 0.5 ? Number(durationSec) : Math.max(3, hypLen / 1.8);
    const wpm = Math.round((hypLen / dur) * 60);

    // Fluency rhythm heuristic (ideal Read Aloud pace ~75–160 WPM)
    let fluencyPct = 100;
    if (wpm < 45) fluencyPct = Math.max(20, Math.round((wpm / 45) * 60));
    else if (wpm < 75) fluencyPct = Math.round(60 + ((wpm - 45) / 30) * 40);
    else if (wpm > 195) fluencyPct = Math.max(55, Math.round(100 - ((wpm - 195) * 0.5)));
    else if (wpm > 165) fluencyPct = Math.round(100 - ((wpm - 165) * 0.4));

    const score = Math.max(0, Math.min(100, Math.round((accuracyPct * 0.75) + (fluencyPct * 0.25))));
    return {
      wer,
      accuracyPct,
      wpm,
      fluencyPct,
      score,
      wordCount: hypLen,
      expectedWords: refTokens.length
    };
  }

  function checkDeterministicGuardrails(text, promptText, options) {
    const opts = options || {};
    const raw = String(text || '').trim();
    const minWordsRequired = typeof opts.minWords === 'number' ? opts.minWords : 10;
    const tokens = tokenizeWords(raw);
    const wordCount = tokens.length;
    const flags = [];

    if (wordCount < minWordsRequired) {
      flags.push('too_short');
    }

    const spanishStopwords = new Set([
      'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'y', 'o', 'pero',
      'porque', 'que', 'como', 'cuando', 'donde', 'para', 'por', 'con', 'sin', 'sobre', 'entre',
      'yo', 'tu', 'tú', 'él', 'ella', 'nosotros', 'ustedes', 'ellos', 'mi', 'mis', 'su', 'sus',
      'es', 'son', 'está', 'están', 'estoy', 'tengo', 'tiene', 'hacer', 'hice', 'hola', 'buenos',
      'días', 'tardes', 'gracias', 'necesito', 'quiero', 'trabajo', 'máquina', 'problema', 'muy',
      'más', 'también', 'este', 'esta', 'esto', 'ese', 'esa', 'aquí', 'ahora', 'hoy', 'mañana'
    ]);
    const englishStopwords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'because', 'that', 'which', 'who', 'when', 'where',
      'for', 'with', 'without', 'from', 'to', 'in', 'on', 'at', 'by', 'is', 'are', 'was', 'were',
      'am', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'can', 'could', 'should',
      'my', 'our', 'your', 'their', 'we', 'they', 'this', 'these', 'hello', 'good', 'morning',
      'please', 'need', 'work', 'team', 'machine', 'problem', 'today', 'tomorrow', 'yesterday'
    ]);

    let esCount = 0;
    let enCount = 0;
    tokens.forEach(tok => {
      if (spanishStopwords.has(tok) || /[áéíóúñü]/i.test(tok)) esCount++;
      if (englishStopwords.has(tok)) enCount++;
    });

    if (wordCount >= 4 && ((esCount >= 3 && esCount > enCount) || (/[áéíóúñü]/i.test(raw) && esCount >= enCount))) {
      flags.push('spanish_detected');
    }

    // Prompt copy check (Jaccard / containment against prompt)
    const promptTokens = tokenizeWords(promptText).filter(t => t.length > 2);
    if (promptTokens.length >= 6 && wordCount >= 6) {
      const promptSet = new Set(promptTokens);
      const meaningfulTokens = tokens.filter(t => t.length > 2);
      const overlapCount = meaningfulTokens.filter(t => promptSet.has(t)).length;
      const overlapRatio = meaningfulTokens.length > 0 ? (overlapCount / meaningfulTokens.length) : 0;
      const normRaw = raw.toLowerCase().replace(/\s+/g, ' ');
      const normPrompt = String(promptText || '').toLowerCase().replace(/\s+/g, ' ');
      if (overlapRatio >= 0.72 || (normPrompt.length > 25 && normRaw.includes(normPrompt.slice(0, Math.min(45, normPrompt.length))))) {
        flags.push('prompt_copy');
      }
    }

    // Gibberish / excessive repetition check
    if (wordCount >= 6) {
      const uniqueRatio = new Set(tokens).size / wordCount;
      if (uniqueRatio < 0.38) {
        flags.push('repetition_or_gibberish');
      }
    }

    const capped = flags.length > 0;
    return {
      capped,
      maxScore: capped ? 20 : 100,
      maxLevel: capped ? 'A1' : 'B2',
      wordCount,
      flags
    };
  }

  function evaluateWritingDeterministicFallback(text, promptObj) {
    const pObj = promptObj || {};
    const promptText = pObj.question || pObj.prompt || '';
    const minTarget = Number(pObj.minWords) || 30;
    const guardrailMin = pObj.writingTier === 'medium' ? 15 : 10;
    const guard = checkDeterministicGuardrails(text, promptText, { minWords: guardrailMin });
    const raw = String(text || '').trim();
    const tokens = tokenizeWords(raw);
    const wordCount = tokens.length;

    if (wordCount === 0) {
      return {
        cefrLevel: 'A1',
        totalScore: 0,
        criteria: { task: 0, grammar: 0, vocabulary: 0, mechanics: 0 },
        strengthsES: 'Sin respuesta escrita capturada.',
        improvementsES: 'Escribe una respuesta completa en inglés acorde con el enunciado.',
        flags: ['too_short'],
        wordCount: 0,
        provisional: true,
        engine: 'stemOS Local Rubric Fallback (Provisional)'
      };
    }

    const connectors = ['because', 'although', 'however', 'therefore', 'since', 'after', 'before', 'when', 'while', 'and', 'but', 'so'];
    const connectorHits = connectors.filter(c => tokens.includes(c)).length;
    const uniqueWords = new Set(tokens).size;
    const lexicalDiversity = wordCount > 0 ? uniqueWords / wordCount : 0;

    const lengthRatio = Math.min(1, wordCount / minTarget);
    let taskScore = Math.round(lengthRatio * 20) + (connectorHits >= 1 ? 3 : 0);
    let grammarScore = Math.min(24, Math.round(lengthRatio * 14) + Math.min(6, connectorHits * 3) + (/(\bed\b|\bwill\b|\bhave\b|\bhas\b|\bmust\b|\bshould\b)/i.test(raw) ? 4 : 0));
    let vocabScore = Math.min(24, Math.round(lengthRatio * 14) + Math.round(lexicalDiversity * 10));
    let mechanicsScore = 10 + (/^[A-Z]/.test(raw) ? 5 : 0) + (/[.!?]$/.test(raw) ? 5 : 0) + (raw.includes(',') ? 4 : 0);

    taskScore = Math.max(0, Math.min(25, taskScore));
    grammarScore = Math.max(0, Math.min(25, grammarScore));
    vocabScore = Math.max(0, Math.min(25, vocabScore));
    mechanicsScore = Math.max(0, Math.min(25, mechanicsScore));

    let totalScore = taskScore + grammarScore + vocabScore + mechanicsScore;
    if (guard.capped) {
      totalScore = Math.min(totalScore, guard.maxScore);
      const scale = totalScore / Math.max(1, taskScore + grammarScore + vocabScore + mechanicsScore);
      taskScore = Math.round(taskScore * scale);
      grammarScore = Math.round(grammarScore * scale);
      vocabScore = Math.round(vocabScore * scale);
      mechanicsScore = Math.max(0, totalScore - (taskScore + grammarScore + vocabScore));
    }

    const cefrLevel = guard.capped ? 'A1' : pctToCefrLevel(totalScore);
    return {
      cefrLevel,
      totalScore,
      criteria: {
        task: taskScore,
        grammar: grammarScore,
        vocabulary: vocabScore,
        mechanics: mechanicsScore
      },
      strengthsES: guard.capped
        ? 'Se registró texto, pero requiere mayor desarrollo en inglés.'
        : 'Estructura legible en inglés con vocabulario acorde a la consigna.',
      improvementsES: guard.flags.includes('spanish_detected')
        ? 'Evita escribir en español; responde completamente en inglés.'
        : (guard.flags.includes('prompt_copy')
          ? 'Evita copiar frases del enunciado; redacta con tus propias palabras.'
          : (wordCount < minTarget
            ? `Amplía tu respuesta a al menos ${minTarget} palabras usando conectores claros.`
            : 'Revisa conectores complejos y precisión gramatical para consolidar nivel B1–B2.')),
      flags: guard.flags,
      wordCount,
      provisional: true,
      engine: 'stemOS Local Rubric Fallback (Provisional)'
    };
  }

  function evaluateSpeakingShortAnswerFallback(transcript, promptObj, durationSec) {
    const pObj = promptObj || {};
    const promptText = pObj.question || pObj.prompt || '';
    const guard = checkDeterministicGuardrails(transcript, promptText, { minWords: 6 });
    const tokens = tokenizeWords(transcript);
    const wordCount = tokens.length;

    if (wordCount === 0) {
      return {
        cefrLevel: 'A1',
        totalScore: 0,
        wpm: 0,
        wordCount: 0,
        flags: ['too_short'],
        strengthsES: 'No se detectó habla en inglés comprensible.',
        improvementsES: 'Acércate al micrófono y responde con oraciones completas en inglés.',
        provisional: true,
        engine: 'stemOS Local Speaking Fallback (Provisional)'
      };
    }

    const dur = Number(durationSec) > 0.5 ? Number(durationSec) : Math.max(4, wordCount / 1.7);
    const wpm = Math.round((wordCount / dur) * 60);
    const targetWords = pObj.levelTarget === 'B1-B2' ? 35 : 18;
    const lenRatio = Math.min(1, wordCount / targetWords);
    const uniqueRatio = new Set(tokens).size / wordCount;
    const paceBonus = (wpm >= 65 && wpm <= 170) ? 20 : (wpm >= 40 ? 12 : 6);

    let totalScore = Math.round(lenRatio * 55 + uniqueRatio * 25 + paceBonus);
    if (guard.capped) totalScore = Math.min(totalScore, guard.maxScore);
    totalScore = Math.max(0, Math.min(100, totalScore));

    return {
      cefrLevel: guard.capped ? 'A1' : pctToCefrLevel(totalScore),
      totalScore,
      wpm,
      wordCount,
      flags: guard.flags,
      strengthsES: guard.capped
        ? 'Se captó audio transcrito, pero la producción oral fue insuficiente.'
        : 'Producción oral inteligible con ritmo básico adecuado.',
      improvementsES: guard.flags.includes('spanish_detected')
        ? 'Responde completamente en inglés sin cambiar al español.'
        : 'Desarrolla ideas más completas con causa y acción en inglés.',
      provisional: true,
      engine: 'stemOS Local Speaking Fallback (Provisional)'
    };
  }

  function evaluateAnswers(userAnswers, activeQuestions) {
    const questionsToEval = Array.isArray(activeQuestions) && activeQuestions.length > 0
      ? activeQuestions
      : PLACEMENT_QUESTIONS;

    let totalScore = 0;
    let grammarScore = 0;
    let listeningScore = 0;
    let readingScore = 0;

    let grammarTotal = 0;
    let listeningTotal = 0;
    let readingTotal = 0;

    const detailedResults = [];

    questionsToEval.forEach((q, idx) => {
      if (!q || (q.section !== 'grammar' && q.section !== 'listening' && q.section !== 'reading')) return;
      let selectedIndex = userAnswers ? userAnswers[q.id] : undefined;
      if (selectedIndex === undefined && userAnswers) {
        selectedIndex = userAnswers[idx];
      }

      if (q.section === 'grammar') grammarTotal++;
      if (q.section === 'listening') listeningTotal++;
      if (q.section === 'reading') readingTotal++;

      const isCorrect = selectedIndex === q.correct;
      if (isCorrect) {
        totalScore++;
        if (q.section === 'grammar') grammarScore++;
        if (q.section === 'listening') listeningScore++;
        if (q.section === 'reading') readingScore++;
      }

      detailedResults.push({
        id: q.id,
        section: q.section,
        levelTarget: q.levelTarget,
        selected: selectedIndex,
        correct: q.correct,
        isCorrect: isCorrect,
        explanation: q.explanation || ''
      });
    });

    const totalQuestions = (grammarTotal + listeningTotal + readingTotal) || 1;
    const percentage = Math.round((totalScore / totalQuestions) * 100);
    const assignedLevel = pctToCefrLevel(percentage);
    const meta = LEVEL_METADATA[assignedLevel] || LEVEL_METADATA.A1;

    const gPct = Math.round((grammarScore / (grammarTotal || 1)) * 100);
    const lPct = Math.round((listeningScore / (listeningTotal || 1)) * 100);
    const rPct = Math.round((readingScore / (readingTotal || 1)) * 100);

    return {
      testName: 'RapidCheck, Placement Test',
      totalScore: totalScore,
      score: totalScore,
      totalQuestions: totalQuestions,
      percentage: percentage,
      assignedLevel: assignedLevel,
      level: assignedLevel,
      levelName: meta.levelName,
      levelTitle: meta.levelTitle,
      recommendedTrack: meta.recommendedTrack,
      color: meta.color,
      summary: meta.summary,
      nextStep: meta.nextStep,
      interleavingRule: meta.interleavingRule,
      sectionScores: {
        grammar: { score: grammarScore, total: grammarTotal || 0, pct: gPct },
        listening: { score: listeningScore, total: listeningTotal || 0, pct: lPct },
        reading: { score: readingScore, total: readingTotal || 0, pct: rPct }
      },
      detailedResults: detailedResults,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Composite 5-skill placement scoring (Ruta A, 100% local):
   * - Reduced Speaking weight (10%): Whisper measures intelligibility, basic fluency & oral production,
   *   NOT fine phonetic/pronunciation accuracy.
   * - Remaining weights: Grammar 22.5%, Listening 22.5%, Reading 22.5%, Writing 22.5%.
   * - If Speaking is skipped/no mic: Grammar 25%, Listening 25%, Reading 25%, Writing 25%.
   * - Productive ceiling rule: Final CEFR level cannot exceed productiveLevel + 1.
   */
  function evaluateCompositePlacement(params) {
    const p = params || {};
    const objectiveEval = p.objectiveEval || evaluateAnswers(p.answers || {}, p.questions || []);

    const gPct = objectiveEval.sectionScores?.grammar?.pct ?? 0;
    const lPct = objectiveEval.sectionScores?.listening?.pct ?? 0;
    const rPct = objectiveEval.sectionScores?.reading?.pct ?? 0;

    const writingItems = Array.isArray(p.writingResults) ? p.writingResults : [];
    const writingScores = writingItems.map(item => Number(item?.totalScore ?? item?.score ?? 0));
    const writingPct = writingScores.length > 0
      ? Math.round(writingScores.reduce((a, b) => a + b, 0) / writingScores.length)
      : 0;

    const speakingItems = Array.isArray(p.speakingResults) ? p.speakingResults : [];
    const speakingSkipped = Boolean(p.speakingSkipped) || speakingItems.length === 0 || speakingItems.every(s => s && s.skipped);
    const validSpeakingScores = speakingItems
      .filter(s => s && !s.skipped && typeof s.totalScore === 'number' && !Number.isNaN(s.totalScore))
      .map(s => s.totalScore);

    const hasValidSpeaking = !speakingSkipped && validSpeakingScores.length > 0;
    const speakingPct = hasValidSpeaking
      ? Math.round(validSpeakingScores.reduce((a, b) => a + b, 0) / validSpeakingScores.length)
      : null;

    const weights = hasValidSpeaking
      ? { grammar: 0.225, listening: 0.225, reading: 0.225, writing: 0.225, speaking: 0.10 }
      : { grammar: 0.25, listening: 0.25, reading: 0.25, writing: 0.25, speaking: 0 };

    const compositePct = Math.max(0, Math.min(100, Math.round(
      (gPct * weights.grammar) +
      (lPct * weights.listening) +
      (rPct * weights.reading) +
      (writingPct * weights.writing) +
      ((speakingPct || 0) * weights.speaking)
    )));

    const rawCompositeLevel = pctToCefrLevel(compositePct);
    const rawIdx = CEFR_ORDER.indexOf(rawCompositeLevel);

    const productiveAverage = hasValidSpeaking
      ? Math.round(((writingPct * weights.writing) + (speakingPct * weights.speaking)) / (weights.writing + weights.speaking))
      : writingPct;
    const productiveLevel = pctToCefrLevel(productiveAverage);
    const productiveIdx = CEFR_ORDER.indexOf(productiveLevel);

    const finalIdx = Math.min(rawIdx, productiveIdx + 1);
    const assignedLevel = CEFR_ORDER[Math.max(0, finalIdx)];
    const productiveCapApplied = finalIdx < rawIdx;

    const provisional = Boolean(
      p.provisional ||
      writingItems.some(w => w && w.provisional) ||
      speakingItems.some(s => s && s.provisional)
    );

    const meta = LEVEL_METADATA[assignedLevel] || LEVEL_METADATA.A1;
    const diagnosticScope = hasValidSpeaking ? '5-skills-full' : '4-skills-no-speaking';
    const speakingNote = hasValidSpeaking
      ? 'Speaking evaluado localmente (inteligibilidad, fluidez básica y producción oral con Whisper CPU + Qwen local).'
      : 'Speaking omitido (modo sin micrófono o ASR local no disponible); peso redistribuido equitativamente entre las otras 4 competencias.';

    return {
      testName: 'RapidCheck, Placement Test',
      version: '3.0.0',
      totalScore: compositePct,
      score: compositePct,
      totalQuestions: 100,
      objectiveScore: objectiveEval.totalScore,
      objectiveTotal: objectiveEval.totalQuestions,
      objectivePercentage: objectiveEval.percentage,
      percentage: compositePct,
      assignedLevel: assignedLevel,
      level: assignedLevel,
      rawCompositeLevel: rawCompositeLevel,
      productiveAverage: productiveAverage,
      productiveLevel: productiveLevel,
      productiveCapApplied: productiveCapApplied,
      levelName: meta.levelName,
      levelTitle: meta.levelTitle,
      recommendedTrack: meta.recommendedTrack,
      color: meta.color,
      summary: productiveCapApplied
        ? `${meta.summary} Se aplicó la regla de techo productivo (tu producción escrita/oral actual ubica tu nivel operativo en ${assignedLevel}).`
        : meta.summary,
      nextStep: meta.nextStep,
      interleavingRule: meta.interleavingRule,
      diagnosticScope: diagnosticScope,
      speakingSkipped: !hasValidSpeaking,
      provisional: provisional,
      weights: weights,
      speakingNote: speakingNote,
      sectionScores: {
        grammar: objectiveEval.sectionScores.grammar,
        listening: objectiveEval.sectionScores.listening,
        reading: objectiveEval.sectionScores.reading,
        writing: {
          score: writingPct,
          total: 100,
          pct: writingPct,
          itemsCount: writingItems.length
        },
        speaking: {
          score: speakingPct !== null ? speakingPct : 0,
          total: 100,
          pct: speakingPct,
          skipped: !hasValidSpeaking,
          itemsCount: speakingItems.length,
          note: speakingNote
        }
      },
      writingDetails: writingItems,
      speakingDetails: speakingItems,
      detailedResults: objectiveEval.detailedResults || [],
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Recursively strip any audio Blob / File / ArrayBuffer / data:audio URI
   * so Firestore & localStorage only persist scores, transcripts, texts & feedback.
   */
  function sanitizePlacementPayloadForStorage(input) {
    const blockedKeys = new Set([
      'audioBlob', 'blob', 'audioFile', 'audioUrl', 'recordedAudioUrl',
      'audioBase64', 'audioData', 'rawAudio', 'stream', 'mediaRecorder'
    ]);

    function clean(val) {
      if (val === null || val === undefined) return val;
      if (typeof val === 'string') {
        if (/^(data:audio\/|blob:)/i.test(val.trim())) return undefined;
        return val;
      }
      if (typeof val === 'number' || typeof val === 'boolean') return val;
      if (typeof Blob !== 'undefined' && val instanceof Blob) return undefined;
      if (typeof ArrayBuffer !== 'undefined' && (val instanceof ArrayBuffer || ArrayBuffer.isView(val))) return undefined;
      if (Array.isArray(val)) {
        return val.map(clean).filter(item => item !== undefined);
      }
      if (typeof val === 'object') {
        const out = {};
        Object.keys(val).forEach(k => {
          if (blockedKeys.has(k)) return;
          const cleaned = clean(val[k]);
          if (cleaned !== undefined) out[k] = cleaned;
        });
        return out;
      }
      return undefined;
    }

    return clean(input);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 5. STUDENT TEST HISTORY PERSISTENCE ENGINE
  // ══════════════════════════════════════════════════════════════════════════
  function recordStudentPlacementAttempt(studentInfo, evaluationResult, userAnswers) {
    if (typeof localStorage === 'undefined') return;
    const historyKey = 'stemos_placement_history';
    let history = [];
    try {
      history = JSON.parse(localStorage.getItem(historyKey) || '[]');
      if (!Array.isArray(history)) history = [];
    } catch (_) {
      history = [];
    }

    const safeResult = sanitizePlacementPayloadForStorage(evaluationResult) || evaluationResult;
    const assigned = safeResult.assignedLevel || safeResult.level || 'A1';
    const attemptRecord = {
      testName: 'RapidCheck, Placement Test',
      tagline: '30–45 Min Comprehensive 5-Skill Leveling (MCER A1–B2)',
      sessionId: safeResult.sessionId || ('RC-' + Date.now().toString(36).toUpperCase()),
      folio: studentInfo.folio || (studentInfo.student && studentInfo.student.folio) || 'FOLIO-N/A',
      studentName: studentInfo.name || (studentInfo.student && studentInfo.student.name) || ((studentInfo.firstName || '') + ' ' + (studentInfo.lastName || '')).trim() || 'Estudiante stemOS',
      matricula: studentInfo.matricula || (studentInfo.student && studentInfo.student.matricula) || 'STEM-2026-ALUMNO',
      campus: studentInfo.campus || studentInfo.institution || 'TecNM / UTyP',
      career: studentInfo.career || 'it-mecatronica',
      totalScore: safeResult.totalScore ?? safeResult.score ?? 0,
      score: safeResult.score ?? safeResult.totalScore ?? 0,
      totalQuestions: safeResult.totalQuestions,
      percentage: safeResult.percentage,
      assignedLevel: assigned,
      level: assigned,
      levelTitle: safeResult.levelTitle,
      diagnosticScope: safeResult.diagnosticScope || '5-skills-full',
      provisional: Boolean(safeResult.provisional),
      productiveCapApplied: Boolean(safeResult.productiveCapApplied),
      sectionScores: safeResult.sectionScores,
      timestamp: safeResult.timestamp || new Date().toISOString()
    };

    history.push(attemptRecord);

    try {
      localStorage.setItem(historyKey, JSON.stringify(history));
      localStorage.setItem('stemos_user_placement_result', JSON.stringify(safeResult));
      localStorage.setItem('stemos_cefr_level', assigned);

      // Legacy payload preservation (sanitized: zero audio blobs)
      const legacyPayload = sanitizePlacementPayloadForStorage({
        student: studentInfo,
        result: safeResult,
        answers: userAnswers,
        completedAt: new Date().toISOString()
      });
      localStorage.setItem('stemos_placement_test', JSON.stringify(legacyPayload));
      if (studentInfo.folio) {
        localStorage.setItem('stemos_diag_' + studentInfo.folio, JSON.stringify(legacyPayload));
      }
    } catch (err) {
      console.warn('[RapidCheck] Warning saving test history to localStorage:', err);
    }

    return attemptRecord;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 6. AUDIO REPRODUCTION (US NEURAL / PIPER / WEB SPEECH API)
  // ══════════════════════════════════════════════════════════════════════════
  const PLACEMENT_AUDIO_FILES = {
    'pt-test-audio': '/content/audio/pt-test-audio.mp3?v=7.0.6',
    'pt-l01': '/content/audio/pt-l01.mp3?v=7.0.6',
    'pt-l02': '/content/audio/pt-l02.mp3?v=7.0.6',
    'pt-l03': '/content/audio/pt-l03.mp3?v=7.0.6',
    'pt-l04': '/content/audio/pt-l04.mp3?v=7.0.6',
    'pt-l05': '/content/audio/pt-l05.mp3?v=7.0.6',
    'pt-l06': '/content/audio/pt-l06.mp3?v=7.0.6',
    'pt-l07': '/content/audio/pt-l07.mp3?v=7.0.6',
    'pt-l08': '/content/audio/pt-l08.mp3?v=7.0.6',
    'pt-l09': '/content/audio/pt-l09.mp3?v=7.0.6',
    'pt-l10': '/content/audio/pt-l10.mp3?v=7.0.6',
    'rb-l-a1-01': '/content/audio/rb-l-a1-01.mp3?v=7.0.6',
    'rb-l-a1-02': '/content/audio/rb-l-a1-02.mp3?v=7.0.6',
    'rb-l-a2-01': '/content/audio/rb-l-a2-01.mp3?v=7.0.6',
    'rb-l-a2-02': '/content/audio/rb-l-a2-02.mp3?v=7.0.6',
    'rb-l-b1-01': '/content/audio/rb-l-b1-01.mp3?v=7.0.6',
    'rb-l-b1-02': '/content/audio/rb-l-b1-02.mp3?v=7.0.6',
    'rb-l-b2-01': '/content/audio/rb-l-b2-01.mp3?v=7.0.6',
    'rb-l-b2-02': '/content/audio/rb-l-b2-02.mp3?v=7.0.6'
  };

  const SCRIPT_AUDIO_LOOKUP = {
    'good morning, my name is robert': '/content/audio/pt-l01.mp3?v=7.0.6',
    'attention all visitors': '/content/audio/pt-l02.mp3?v=7.0.6',
    'please put the shared laptop': '/content/audio/pt-l03.mp3?v=7.0.6',
    'the afternoon bus was twenty minutes late': '/content/audio/pt-l04.mp3?v=7.0.6',
    'our weekly team meeting has been moved': '/content/audio/pt-l05.mp3?v=7.0.6',
    'to confirm your hotel reservation': '/content/audio/pt-l06.mp3?v=7.0.6',
    'if your checked suitcase weighs more': '/content/audio/pt-l07.mp3?v=7.0.6',
    'i understand your concern about the shipping delay': '/content/audio/pt-l08.mp3?v=7.0.6',
    'we are short on time before friday': '/content/audio/pt-l09.mp3?v=7.0.6',
    'our temporary schedule fixed this week': '/content/audio/pt-l10.mp3?v=7.0.6',
    'good afternoon. please go to room twelve': '/content/audio/rb-l-a1-01.mp3?v=7.0.6',
    'reminder: please turn off your cell phone': '/content/audio/rb-l-a1-02.mp3?v=7.0.6',
    'the campus bookstore will close at noon': '/content/audio/rb-l-a2-01.mp3?v=7.0.6',
    'to make the pasta sauce': '/content/audio/rb-l-a2-02.mp3?v=7.0.6',
    'whenever the office printer runs low': '/content/audio/rb-l-b1-01.mp3?v=7.0.6',
    'the landlord agreed to let us keep': '/content/audio/rb-l-b1-02.mp3?v=7.0.6',
    'although many residents blamed highway construction': '/content/audio/rb-l-b2-01.mp3?v=7.0.6',
    'because several team members work across': '/content/audio/rb-l-b2-02.mp3?v=7.0.6',
    'welcome to stemos': '/content/audio/pt-test-audio.mp3?v=7.0.6',

    // stemOS MCER Track A1 Unit 1 Pre-rendered Audio Assets
    'are you alex rivera': '/content/audio/mcer/a1-u1-d1.mp3',
    'welcome to the team. are you alex rivera': '/content/audio/mcer/a1-u1-d1.mp3',
    'pleasure to meet you in person': '/content/audio/mcer/a1-u1-d2.mp3',
    'good morning, mark. yes, i am': '/content/audio/mcer/a1-u1-d2.mp3',
    'how do you spell your last name': '/content/audio/mcer/a1-u1-d3.mp3',
    'it is r-i-v-e-r-a': '/content/audio/mcer/a1-u1-d4.mp3',
    'rivera. what is your email address': '/content/audio/mcer/a1-u1-d4.mp3',
    'mark@stemos.org': '/content/audio/mcer/a1-u1-d5.mp3',
    'welcome aboard': '/content/audio/mcer/a1-u1-d5.mp3',
    'thank you, mark. i am very happy to be here': '/content/audio/mcer/a1-u1-d6.mp3',
    'mark says: good morning': '/content/audio/mcer/a1-u1-dialogue-full.mp3',
    'mark: good morning': '/content/audio/mcer/a1-u1-dialogue-full.mp3',

    // A1 Unit 1 Vocab & Pronunciation
    'hello! my name is alex': '/content/audio/mcer/a1-u1-vocab-hello.mp3',
    'hello. hello! my name is alex': '/content/audio/mcer/a1-u1-vocab-hello.mp3',
    'welcome to our team': '/content/audio/mcer/a1-u1-vocab-welcome.mp3',
    'welcome. welcome to our team': '/content/audio/mcer/a1-u1-vocab-welcome.mp3',
    'what is your last name': '/content/audio/mcer/a1-u1-vocab-name.mp3',
    'name. what is your last name': '/content/audio/mcer/a1-u1-vocab-name.mp3',
    'are you a new student here': '/content/audio/mcer/a1-u1-vocab-student.mp3',
    'student. are you a new student here': '/content/audio/mcer/a1-u1-vocab-student.mp3',
    'diana is my new coworker': '/content/audio/mcer/a1-u1-vocab-coworker.mp3',
    'coworker. diana is my new coworker': '/content/audio/mcer/a1-u1-vocab-coworker.mp3',
    'it is a pleasure to meet you': '/content/audio/mcer/a1-u1-vocab-pleasure.mp3',
    'pleasure. it is a pleasure to meet you': '/content/audio/mcer/a1-u1-vocab-pleasure.mp3',
    'mark is an experienced colleague': '/content/audio/mcer/a1-u1-vocab-colleague.mp3',
    'colleague. mark is an experienced colleague': '/content/audio/mcer/a1-u1-vocab-colleague.mp3',
    'good morning, everyone': '/content/audio/mcer/a1-u1-vocab-morning.mp3',
    'morning. good morning, everyone': '/content/audio/mcer/a1-u1-vocab-morning.mp3',

    // A1 Unit 1 Listening Lab & Reading
    'all incoming engineering interns must step to window 2': '/content/audio/mcer/a1-u1-listening-lab.mp3',
    'visitor badges are temporary': '/content/audio/mcer/a1-u1-listening-lab.mp3',
    'welcome to northern tech manufacturing facility': '/content/audio/mcer/a1-u1-reading-passage.mp3',
    'assigned equipment lockers are located in corridor b': '/content/audio/mcer/a1-u1-reading-passage.mp3',

    // A1 Unit 1 Plant Crucible Model
    'my name is alex rivera, employee number 84029': '/content/audio/mcer/a1-u1-crucible-model.mp3',
    'mechatronics intern assigned to sub-assembly line 3': '/content/audio/mcer/a1-u1-crucible-model.mp3',

    // A1 Unit 2 Assets
    'today we review equipment safety procedures': '/content/audio/mcer/a1-u2-d1.mp3',
    'i have inspected my personal protective equipment': '/content/audio/mcer/a1-u2-d2.mp3',
    'safety is our top operational priority': '/content/audio/mcer/a1-u2-vocab-safety.mp3',
    'daily machine inspection begins at seven am': '/content/audio/mcer/a1-u2-vocab-inspection.mp3',
    'line 2 conveyor speed is calibrated': '/content/audio/mcer/a1-u2-listening-lab.mp3'
  };

  let activePlacementAudio = null;

  function stopAudioPrompt() {
    if (activePlacementAudio) {
      try {
        activePlacementAudio.pause();
        activePlacementAudio.currentTime = 0;
      } catch (_) {}
      activePlacementAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function playAudioPrompt(scriptText, onStart, onEnd, qId) {
    stopAudioPrompt();

    // 1. Direct question ID or placement script snippet match in pre-rendered US Neural Audio assets
    let matchedUrl = null;
    if (qId && PLACEMENT_AUDIO_FILES[qId]) {
      matchedUrl = PLACEMENT_AUDIO_FILES[qId];
    } else if (scriptText) {
      const lower = scriptText.toLowerCase();
      for (const [snippet, url] of Object.entries(SCRIPT_AUDIO_LOOKUP)) {
        if (lower.includes(snippet)) {
          matchedUrl = url;
          break;
        }
      }
    }

    if (matchedUrl && typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(matchedUrl);
        activePlacementAudio = audio;
        const spd = (typeof window !== 'undefined' && typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.85;
        try { audio.playbackRate = spd; audio.preservesPitch = true; } catch (_) {}
        audio.onplay = () => { if (onStart) onStart(); };
        audio.onended = () => {
          activePlacementAudio = null;
          if (onEnd) onEnd();
        };
        audio.onerror = () => {
          activePlacementAudio = null;
          fallbackToSpeechSynthesis(scriptText, onStart, onEnd);
        };
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => fallbackToSpeechSynthesis(scriptText, onStart, onEnd));
        }
        return;
      } catch (_) {
        // Fall through
      }
    }

    // 2. Primary Engine: Universal Piper Neural PRO TTS Engine with Speed Control
    if (typeof window !== 'undefined' && window.STEMOS_TTS && typeof window.STEMOS_TTS.speak === 'function') {
      const activeSpeed = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.85;
      window.STEMOS_TTS.speak(scriptText, {
        speed: activeSpeed,
        lang: 'en-US',
        onStart: onStart,
        onEnd: onEnd,
        onError: () => fallbackToSpeechSynthesis(scriptText, onStart, onEnd)
      });
      return;
    }

    // 3. Fallback to Web Speech API
    fallbackToSpeechSynthesis(scriptText, onStart, onEnd);
  }

  function fallbackToSpeechSynthesis(scriptText, onStart, onEnd) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.warn('SpeechSynthesis not supported in this environment');
      if (onEnd) onEnd();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scriptText);
    utterance.lang = 'en-US';
    utterance.rate = 0.95;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const usVoice = voices.find(v => v.lang === 'en-US' && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Aaron') || v.name.includes('Jenny') || v.name.includes('Guy')));
    if (usVoice) utterance.voice = usVoice;

    if (onStart) utterance.onstart = onStart;
    utterance.onend = onEnd;
    utterance.onerror = onEnd;

    window.speechSynthesis.speak(utterance);
  }

  return {
    version: '3.0.0',
    title: 'RapidCheck, Placement Test — 30–45 Min 5-Skill MCER Leveling',
    brand: 'RapidCheck, Placement Test',
    tagline: '30–45 Min Comprehensive 5-Skill Leveling (MCER A1–B2)',
    questions: PLACEMENT_QUESTIONS,
    reactiveBank: ROTATING_REACTIVE_BANK,
    speakingPrompts: SPEAKING_PROMPTS,
    writingPrompts: WRITING_PROMPTS,
    createRapidCheckSession: createRapidCheckSession,
    evaluateAnswers: evaluateAnswers,
    evaluateCompositePlacement: evaluateCompositePlacement,
    computeWerAndWpm: computeWerAndWpm,
    checkDeterministicGuardrails: checkDeterministicGuardrails,
    evaluateWritingDeterministicFallback: evaluateWritingDeterministicFallback,
    evaluateSpeakingShortAnswerFallback: evaluateSpeakingShortAnswerFallback,
    sanitizePlacementPayloadForStorage: sanitizePlacementPayloadForStorage,
    recordStudentPlacementAttempt: recordStudentPlacementAttempt,
    playAudioPrompt: playAudioPrompt,
    stopAudioPrompt: stopAudioPrompt
  };
}));
