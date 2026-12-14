const ROUND_META = {
  1: { key: 'numerical', label: 'Round 1 - Numerical' },
  2: { key: 'verbal', label: 'Round 2 - Verbal' },
  3: { key: 'logical', label: 'Round 3 - Logical' },
  4: { key: 'reasoning', label: 'Round 4 - Reasoning' }
};

const ALL_QUESTIONS = [
  // ================= ROUND 1: NUMERICAL (20 QUESTIONS) =================
  {
    round: 1,
    order: 1,
    q: 'A shirt marked at ₹1,200 is sold at a 15% discount. What is the selling price?',
    a: '₹980',
    b: '₹1,020',
    c: '₹1,050',
    d: '₹1,080',
    correct: 'B'
  },
  {
    round: 1,
    order: 2,
    q: 'What is 35% of 400?',
    a: '120',
    b: '135',
    c: '140',
    d: '150',
    correct: 'C'
  },
  {
    round: 1,
    order: 3,
    q: 'A shopkeeper buys an item for ₹800 and sells it for ₹1,000. What is the profit percentage?',
    a: '20%',
    b: '22.5%',
    c: '25%',
    d: '30%',
    correct: 'C'
  },
  {
    round: 1,
    order: 4,
    q: 'Find the simple interest on ₹5,000 at 8% per annum for 3 years.',
    a: '₹1,000',
    b: '₹1,200',
    c: '₹1,250',
    d: '₹1,400',
    correct: 'B'
  },
  {
    round: 1,
    order: 5,
    q: 'What is the compound interest on ₹10,000 at 10% per annum for 2 years, compounded annually?',
    a: '₹2,000',
    b: '₹2,050',
    c: '₹2,100',
    d: '₹2,200',
    correct: 'C'
  },
  {
    round: 1,
    order: 6,
    q: 'The ratio of boys to girls in a class is 5:3. If there are 40 students in total, how many girls are there?',
    a: '12',
    b: '15',
    c: '20',
    d: '25',
    correct: 'B'
  },
  {
    round: 1,
    order: 7,
    q: 'The average of five numbers is 24. If one number is excluded, the average becomes 22. What is the excluded number?',
    a: '28',
    b: '30',
    c: '32',
    d: '34',
    correct: 'C'
  },
  {
    round: 1,
    order: 8,
    q: 'A can complete a piece of work in 12 days and B can complete it in 15 days. How many days will they take working together?',
    a: '6 2/3 days',
    b: '7 days',
    c: '7 1/2 days',
    d: '8 days',
    correct: 'A'
  },
  {
    round: 1,
    order: 9,
    q: 'A train 180 meters long is running at 54 km/h. How long will it take to cross a stationary pole?',
    a: '10 seconds',
    b: '12 seconds',
    c: '15 seconds',
    d: '18 seconds',
    correct: 'B'
  },
  {
    round: 1,
    order: 10,
    q: 'Two pipes A and B can fill a tank in 20 minutes and 30 minutes respectively. If both pipes are opened together, how long will it take to fill the tank?',
    a: '10 minutes',
    b: '12 minutes',
    c: '15 minutes',
    d: '16 minutes',
    correct: 'B'
  },
  {
    round: 1,
    order: 11,
    q: 'If the cost price of 12 pens is equal to the selling price of 10 pens, what is the profit percentage?',
    a: '16.67%',
    b: '18%',
    c: '20%',
    d: '25%',
    correct: 'C'
  },
  {
    round: 1,
    order: 12,
    q: 'A car travels 150 km in 2.5 hours. What is its average speed?',
    a: '50 km/h',
    b: '55 km/h',
    c: '60 km/h',
    d: '65 km/h',
    correct: 'C'
  },
  {
    round: 1,
    order: 13,
    q: 'The present ages of Anil and Sunil are in the ratio 4:5. After 6 years, the ratio becomes 5:6. What is Anil\'s present age?',
    a: '20 years',
    b: '24 years',
    c: '28 years',
    d: '30 years',
    correct: 'B'
  },
  {
    round: 1,
    order: 14,
    q: 'A fair six-sided die is rolled once. What is the probability of getting an even number greater than 2?',
    a: '1/6',
    b: '1/3',
    c: '1/2',
    d: '2/3',
    correct: 'B'
  },
  {
    round: 1,
    order: 15,
    q: 'In how many different ways can the letters of the word "TEAM" be arranged?',
    a: '12',
    b: '16',
    c: '24',
    d: '36',
    correct: 'C'
  },
  {
    round: 1,
    order: 16,
    q: 'If 15% of a number is 45, what is 40% of that number?',
    a: '100',
    b: '110',
    c: '120',
    d: '135',
    correct: 'C'
  },
  {
    round: 1,
    order: 17,
    q: 'What is the least common multiple (LCM) of 12, 18, and 24?',
    a: '36',
    b: '48',
    c: '72',
    d: '96',
    correct: 'C'
  },
  {
    round: 1,
    order: 18,
    q: 'A boat\'s speed in still water is 14 km/h and the speed of the stream is 2 km/h. How long will it take to travel 48 km downstream?',
    a: '2.5 hours',
    b: '3 hours',
    c: '3.5 hours',
    d: '4 hours',
    correct: 'B'
  },
  {
    round: 1,
    order: 19,
    q: 'A mixture of 40 liters contains milk and water in the ratio 3:1. How much water must be added to make the ratio 3:2?',
    a: '5 liters',
    b: '8 liters',
    c: '10 liters',
    d: '12 liters',
    correct: 'C'
  },
  {
    round: 1,
    order: 20,
    q: 'If x + y = 14 and x - y = 4, what is the value of x × y?',
    a: '36',
    b: '42',
    c: '45',
    d: '48',
    correct: 'C'
  },

  // ================= ROUND 2: VERBAL (20 QUESTIONS) =================
  {
    round: 2,
    order: 1,
    q: 'Choose the word closest in meaning (synonym) to "METICULOUS":',
    a: 'Careless',
    b: 'Thorough',
    c: 'Hasty',
    d: 'Indifferent',
    correct: 'B'
  },
  {
    round: 2,
    order: 2,
    q: 'Choose the word opposite in meaning (antonym) to "TRANSIENT":',
    a: 'Temporary',
    b: 'Brief',
    c: 'Permanent',
    d: 'Fleeting',
    correct: 'C'
  },
  {
    round: 2,
    order: 3,
    q: 'Choose the correctly spelled word:',
    a: 'Accomodate',
    b: 'Acommodate',
    c: 'Accommodate',
    d: 'Accommadate',
    correct: 'C'
  },
  {
    round: 2,
    order: 4,
    q: 'Fill in the blank: "Neither the manager nor the employees _____ present at the meeting."',
    a: 'was',
    b: 'were',
    c: 'is',
    d: 'has been',
    correct: 'B'
  },
  {
    round: 2,
    order: 5,
    q: 'What does the idiom "to bite the bullet" mean?',
    a: 'To start an argument',
    b: 'To face a difficult situation bravely',
    c: 'To give up quickly',
    d: 'To speak carelessly',
    correct: 'B'
  },
  {
    round: 2,
    order: 6,
    q: 'One-word substitution for "A person who speaks many languages":',
    a: 'Polyglot',
    b: 'Philanthropist',
    c: 'Polymath',
    d: 'Optimist',
    correct: 'A'
  },
  {
    round: 2,
    order: 7,
    q: 'Complete the analogy: "Architect : Building :: Sculptor : ?"',
    a: 'Museum',
    b: 'Chisel',
    c: 'Statue',
    d: 'Clay',
    correct: 'C'
  },
  {
    round: 2,
    order: 8,
    q: 'Identify the grammatically correct sentence:',
    a: 'She don\'t like coffee.',
    b: 'Each of the students have a book.',
    c: 'He is senior to me by two years.',
    d: 'I am looking forward to meet you.',
    correct: 'C'
  },
  {
    round: 2,
    order: 9,
    q: 'Choose the synonym of "PRAGMATIC":',
    a: 'Idealistic',
    b: 'Practical',
    c: 'Emotional',
    d: 'Rigid',
    correct: 'B'
  },
  {
    round: 2,
    order: 10,
    q: 'Choose the antonym of "AMBIGUOUS":',
    a: 'Vague',
    b: 'Unclear',
    c: 'Explicit',
    d: 'Doubtful',
    correct: 'C'
  },
  {
    round: 2,
    order: 11,
    q: 'Fill in the blank: "The project was delayed _____ unforeseen technical issues."',
    a: 'because',
    b: 'due to',
    c: 'despite of',
    d: 'although',
    correct: 'B'
  },
  {
    round: 2,
    order: 12,
    q: 'Convert to passive voice: "The team completed the report on time."',
    a: 'The report is completed by the team on time.',
    b: 'The report was completed by the team on time.',
    c: 'The report has been completed by the team on time.',
    d: 'The report had completed by the team on time.',
    correct: 'B'
  },
  {
    round: 2,
    order: 13,
    q: 'One-word substitution for "Something that cannot be corrected or reformed":',
    a: 'Incorrigible',
    b: 'Infallible',
    c: 'Inevitable',
    d: 'Invisible',
    correct: 'A'
  },
  {
    round: 2,
    order: 14,
    q: 'What does the idiom "once in a blue moon" mean?',
    a: 'Every month',
    b: 'Very rarely',
    c: 'Unexpectedly fast',
    d: 'At midnight',
    correct: 'B'
  },
  {
    round: 2,
    order: 15,
    q: 'Choose the correct preposition: "She is proficient _____ data analysis."',
    a: 'at',
    b: 'on',
    c: 'in',
    d: 'for',
    correct: 'C'
  },
  {
    round: 2,
    order: 16,
    q: 'Choose the synonym of "ELOQUENT":',
    a: 'Hesitant',
    b: 'Articulate',
    c: 'Silent',
    d: 'Blunt',
    correct: 'B'
  },
  {
    round: 2,
    order: 17,
    q: 'Choose the antonym of "DILIGENT":',
    a: 'Hardworking',
    b: 'Careful',
    c: 'Negligent',
    d: 'Persistent',
    correct: 'C'
  },
  {
    round: 2,
    order: 18,
    q: 'Fill in the blank: "Scarcely had the train left the station _____ it began to rain."',
    a: 'than',
    b: 'when',
    c: 'then',
    d: 'while',
    correct: 'B'
  },
  {
    round: 2,
    order: 19,
    q: 'Convert to indirect speech: He said, "I am working on the design today."',
    a: 'He said that he is working on the design today.',
    b: 'He said that he was working on the design that day.',
    c: 'He said that he worked on the design yesterday.',
    d: 'He told that he was working on the design today.',
    correct: 'B'
  },
  {
    round: 2,
    order: 20,
    q: 'Read the passage: "Remote work has enabled companies to access global talent while reducing office overhead, though it requires intentional communication to sustain team cohesion." What does the passage highlight as essential for remote teams?',
    a: 'Larger office spaces',
    b: 'Lower salaries',
    c: 'Intentional communication',
    d: 'Longer working hours',
    correct: 'C'
  },

  // ================= ROUND 3: LOGICAL (20 QUESTIONS) =================
  {
    round: 3,
    order: 1,
    q: 'Find the next number in the series: 3, 7, 15, 31, 63, ?',
    a: '95',
    b: '115',
    c: '127',
    d: '131',
    correct: 'C'
  },
  {
    round: 3,
    order: 2,
    q: 'Find the next number in the series: 2, 6, 12, 20, 30, ?',
    a: '38',
    b: '40',
    c: '42',
    d: '44',
    correct: 'C'
  },
  {
    round: 3,
    order: 3,
    q: 'Find the missing term in the series: AZ, CX, EV, GT, ?',
    a: 'HQ',
    b: 'IR',
    c: 'JS',
    d: 'KQ',
    correct: 'B'
  },
  {
    round: 3,
    order: 4,
    q: 'In a certain code, "SMART" is written as "TNBSU". How is "LOGIC" written in that code?',
    a: 'MPHJD',
    b: 'MPHIC',
    c: 'NPHJD',
    d: 'MPJHD',
    correct: 'A'
  },
  {
    round: 3,
    order: 5,
    q: 'A is B\'s sister. C is B\'s mother. D is C\'s father. How is A related to D?',
    a: 'Grandmother',
    b: 'Daughter',
    c: 'Granddaughter',
    d: 'Aunt',
    correct: 'C'
  },
  {
    round: 3,
    order: 6,
    q: 'Rahul walks 10 km North, then turns right and walks 6 km, then turns right again and walks 10 km. How far and in which direction is he from the starting point?',
    a: '6 km West',
    b: '6 km East',
    c: '10 km East',
    d: '16 km North',
    correct: 'B'
  },
  {
    round: 3,
    order: 7,
    q: 'Find the odd one out:',
    a: 'Triangle',
    b: 'Square',
    c: 'Circle',
    d: 'Cube',
    correct: 'D'
  },
  {
    round: 3,
    order: 8,
    q: 'In a row of 30 students facing North, Rohan is 12th from the left end. What is his position from the right end?',
    a: '18th',
    b: '19th',
    c: '20th',
    d: '21st',
    correct: 'B'
  },
  {
    round: 3,
    order: 9,
    q: 'If "TABLE" is coded as 20-1-2-12-5, how is "CHAIR" coded?',
    a: '3-8-1-9-18',
    b: '3-7-1-9-18',
    c: '4-8-1-9-17',
    d: '3-8-2-9-18',
    correct: 'A'
  },
  {
    round: 3,
    order: 10,
    q: 'Five friends P, Q, R, S, and T sit in a line facing North. P is at the extreme left end and T is at the extreme right end. Q is to the immediate left of R, and S is between R and T. Who sits in the exact middle?',
    a: 'Q',
    b: 'R',
    c: 'S',
    d: 'T',
    correct: 'B'
  },
  {
    round: 3,
    order: 11,
    q: 'If January 1 of a non-leap year falls on a Monday, what day of the week will January 1 of the next year be?',
    a: 'Monday',
    b: 'Tuesday',
    c: 'Wednesday',
    d: 'Sunday',
    correct: 'B'
  },
  {
    round: 3,
    order: 12,
    q: 'At 3:00 PM, what is the smaller angle between the hour hand and the minute hand of a clock?',
    a: '60°',
    b: '75°',
    c: '90°',
    d: '120°',
    correct: 'C'
  },
  {
    round: 3,
    order: 13,
    q: 'Find the wrong number in the series: 5, 10, 20, 40, 85, 160',
    a: '20',
    b: '40',
    c: '85',
    d: '160',
    correct: 'C'
  },
  {
    round: 3,
    order: 14,
    q: 'If "+" means "×", "-" means "+", "×" means "÷", and "÷" means "-", what is the value of: 12 × 3 + 4 - 2?',
    a: '14',
    b: '16',
    c: '18',
    d: '20',
    correct: 'C'
  },
  {
    round: 3,
    order: 15,
    q: 'In a family of six (A, B, C, D, E, F): B is the son of C, but C is not the mother of B. A and C are a married couple. E is the brother of C. D is the daughter of A. F is the brother of B. How many male members are in the family?',
    a: '2',
    b: '3',
    c: '4',
    d: '5',
    correct: 'C'
  },
  {
    round: 3,
    order: 16,
    q: 'Arrange in a meaningful logical sequence: 1. Diagnosis  2. Recovery  3. Illness  4. Treatment  5. Doctor',
    a: '3, 5, 1, 4, 2',
    b: '3, 1, 5, 4, 2',
    c: '5, 3, 1, 4, 2',
    d: '3, 5, 4, 1, 2',
    correct: 'A'
  },
  {
    round: 3,
    order: 17,
    q: 'A clock is set right at 8:00 AM. It gains 5 minutes every hour. What time will it show when the true time is 2:00 PM the same day?',
    a: '2:15 PM',
    b: '2:25 PM',
    c: '2:30 PM',
    d: '2:35 PM',
    correct: 'C'
  },
  {
    round: 3,
    order: 18,
    q: 'If "WATER" is called "FOOD", "FOOD" is called "TREE", "TREE" is called "SKY", and "SKY" is called "WALL", on which of the following does a fruit grow?',
    a: 'FOOD',
    b: 'TREE',
    c: 'SKY',
    d: 'WALL',
    correct: 'C'
  },
  {
    round: 3,
    order: 19,
    q: 'Find the missing number in the sequence: 4, 9, 16, 25, 36, ?',
    a: '42',
    b: '48',
    c: '49',
    d: '64',
    correct: 'C'
  },
  {
    round: 3,
    order: 20,
    q: 'If South-East becomes North, North-East becomes West, and so on (rotating 135° counter-clockwise), what will West become?',
    a: 'North-East',
    b: 'South-East',
    c: 'South-West',
    d: 'North-West',
    correct: 'B'
  },

  // ================= ROUND 4: REASONING (20 QUESTIONS) =================
  {
    round: 4,
    order: 1,
    q: 'Statements: All laptops are devices. Some devices are expensive. Conclusions: I. All laptops are expensive. II. Some devices are laptops.',
    a: 'Only Conclusion I follows',
    b: 'Only Conclusion II follows',
    c: 'Both I and II follow',
    d: 'Neither I nor II follows',
    correct: 'B'
  },
  {
    round: 4,
    order: 2,
    q: 'Statements: All pens are books. All books are papers. Conclusions: I. All pens are papers. II. Some papers are pens.',
    a: 'Only Conclusion I follows',
    b: 'Only Conclusion II follows',
    c: 'Both I and II follow',
    d: 'Neither I nor II follows',
    correct: 'C'
  },
  {
    round: 4,
    order: 3,
    q: 'Statement: "Please switch off your mobile phones before entering the examination hall." Assumptions: I. Mobile phones may disturb or compromise the exam process. II. Candidates may carry mobile phones to the venue.',
    a: 'Only Assumption I is implicit',
    b: 'Only Assumption II is implicit',
    c: 'Both I and II are implicit',
    d: 'Neither I nor II is implicit',
    correct: 'C'
  },
  {
    round: 4,
    order: 4,
    q: 'Statement I: Heavy rainfall flooded several low-lying streets in the city yesterday. Statement II: Municipal teams deployed water pumps across affected neighborhoods today.',
    a: 'I is the cause and II is its effect',
    b: 'II is the cause and I is its effect',
    c: 'Both I and II are independent causes',
    d: 'Both are effects of independent causes',
    correct: 'A'
  },
  {
    round: 4,
    order: 5,
    q: 'Question: Should coding be introduced in high schools? Argument I: Yes, computational thinking builds problem-solving skills useful across modern careers. Argument II: No, computers should be banned from classrooms entirely.',
    a: 'Only Argument I is strong',
    b: 'Only Argument II is strong',
    c: 'Both I and II are strong',
    d: 'Neither I nor II is strong',
    correct: 'A'
  },
  {
    round: 4,
    order: 6,
    q: 'Data Sufficiency — How many sisters does Akash (a boy) have? Statement I: Akash\'s mother has three daughters. Statement II: Akash has one brother.',
    a: 'Statement I alone is sufficient',
    b: 'Statement II alone is sufficient',
    c: 'Both I and II together are needed',
    d: 'Neither I nor II is sufficient',
    correct: 'A'
  },
  {
    round: 4,
    order: 7,
    q: 'Data Sufficiency — What is the value of X? Statement I: X + Y = 20. Statement II: X - Y = 6.',
    a: 'Statement I alone is sufficient',
    b: 'Statement II alone is sufficient',
    c: 'Both I and II together are sufficient',
    d: 'Even together they are not sufficient',
    correct: 'C'
  },
  {
    round: 4,
    order: 8,
    q: 'Which Venn diagram best represents the relationship among "Doctors, Surgeons, Human Beings"?',
    a: 'Three completely separate circles',
    b: 'Two overlapping circles inside one larger circle',
    c: 'Three concentric circles (Surgeons inside Doctors inside Human Beings)',
    d: 'Three mutually intersecting circles',
    correct: 'C'
  },
  {
    round: 4,
    order: 9,
    q: 'In a group of 50 people, 30 speak English, 25 speak Hindi, and 10 speak both. How many speak neither English nor Hindi?',
    a: '5',
    b: '10',
    c: '15',
    d: '20',
    correct: 'A'
  },
  {
    round: 4,
    order: 10,
    q: 'A prize is in one of four boxes: Red, Blue, Green, or Yellow. Clues: (1) The prize is not in Red. (2) If the prize is in Blue, then Green is locked. (3) Green is not locked. (4) The prize is not in Yellow. Which box has the prize?',
    a: 'Red',
    b: 'Blue',
    c: 'Green',
    d: 'Yellow',
    correct: 'C'
  },
  {
    round: 4,
    order: 11,
    q: 'If the statement "All managers are leaders" is TRUE, which of the following MUST also be true?',
    a: 'All leaders are managers',
    b: 'Some leaders are managers',
    c: 'No leader is a manager',
    d: 'Some managers are not leaders',
    correct: 'B'
  },
  {
    round: 4,
    order: 12,
    q: 'A company observed a 30% drop in signups immediately after replacing its 2-step form with a 10-step form. What is the most reasonable conclusion?',
    a: 'Users no longer need the company\'s product',
    b: 'The longer 10-step form likely created friction for users',
    c: 'Website servers were offline all month',
    d: 'Marketing emails caused the drop',
    correct: 'B'
  },
  {
    round: 4,
    order: 13,
    q: 'Four candidates A, B, C, and D scored different marks. A scored more than B, C scored less than D, and B scored more than D. Who scored the highest?',
    a: 'A',
    b: 'B',
    c: 'C',
    d: 'D',
    correct: 'A'
  },
  {
    round: 4,
    order: 14,
    q: 'Assertion (A): Regular exercise improves cardiovascular health. Reason (R): Physical activity strengthens the heart muscle and improves blood circulation.',
    a: 'Both A and R are true, and R is the correct explanation of A',
    b: 'Both A and R are true, but R is not the correct explanation of A',
    c: 'A is true, but R is false',
    d: 'A is false, but R is true',
    correct: 'A'
  },
  {
    round: 4,
    order: 15,
    q: 'A farmer has 17 sheep. All but 9 run away. How many sheep are left with the farmer?',
    a: '8',
    b: '9',
    c: '17',
    d: '0',
    correct: 'B'
  },
  {
    round: 4,
    order: 16,
    q: 'A cube painted red on all six faces is cut into 27 smaller equal cubes (3×3×3). How many smaller cubes have NO face painted?',
    a: '0',
    b: '1',
    c: '6',
    d: '8',
    correct: 'B'
  },
  {
    round: 4,
    order: 17,
    q: 'Statements: No fruit is a vegetable. Some vegetables are green. Conclusions: I. Some green things are not fruits. II. No green thing is a fruit.',
    a: 'Only Conclusion I follows',
    b: 'Only Conclusion II follows',
    c: 'Both I and II follow',
    d: 'Neither I nor II follows',
    correct: 'A'
  },
  {
    round: 4,
    order: 18,
    q: 'Situation: The IT team reports a sudden spike in phishing emails targeting employees. Courses of Action: I. Conduct an immediate security briefing and enforce two-factor authentication. II. Shut down the company\'s email server permanently.',
    a: 'Only I follows',
    b: 'Only II follows',
    c: 'Both I and II follow',
    d: 'Neither follows',
    correct: 'A'
  },
  {
    round: 4,
    order: 19,
    q: 'Find the missing number in the pattern: Row 1: (2, 3, 6) | Row 2: (4, 5, 20) | Row 3: (6, 7, ?)',
    a: '36',
    b: '40',
    c: '42',
    d: '48',
    correct: 'C'
  },
  {
    round: 4,
    order: 20,
    q: 'Five tasks T1, T2, T3, T4, and T5 are scheduled 1st to 5th: T5 is 1st, T1 is 5th, T3 is immediately before T1, and T2 is immediately after T4. Which task is scheduled 3rd?',
    a: 'T1',
    b: 'T2',
    c: 'T3',
    d: 'T4',
    correct: 'B'
  }
];

const SEED_QUESTIONS = ALL_QUESTIONS.filter((item) => item.order <= 10);

/**
 * Seed the 40 default questions (10 per round) if empty,
 * and trim any existing database >10 per round cleanly.
 * @param {object} db
 */
async function seedQuestionsIfEmpty(db) {
  const row = await db.queryOne('SELECT COUNT(*) AS cnt FROM questions');
  if (row && Number(row.cnt) > 0) {
    await db.execute('DELETE FROM questions WHERE question_order > 10');
    return 0;
  }

  const now = new Date().toISOString();
  const sql = `
    INSERT INTO questions (
      round_number, round_key, round_label, question_order,
      question_text, option_a, option_b, option_c, option_d,
      correct_option, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  await db.withTransaction(async (tx) => {
    for (const item of SEED_QUESTIONS) {
      const meta = ROUND_META[item.round];
      await tx.execute(sql, [
        item.round,
        meta.key,
        meta.label,
        item.order,
        item.q,
        item.a,
        item.b,
        item.c,
        item.d,
        item.correct,
        now
      ]);
    }
  });

  return SEED_QUESTIONS.length;
}

module.exports = { ROUND_META, SEED_QUESTIONS, seedQuestionsIfEmpty };
