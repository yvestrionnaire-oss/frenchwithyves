import { useState } from "react";
import { BookOpen, Clock, Star, Target, Users } from "lucide-react";

/* Shared building blocks used by both the public Landing page and the
   authenticated About page. Single source of truth for stats, profile tabs,
   reviews, etc. — edit copy here once. */

export function StatCard({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="fw-card p-5">
      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-primary">{icon}</div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-secondaryText">{label}</div>
    </div>
  );
}

export function StepCard({ n, title, icon, children }: { n: string; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="fw-card p-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-xl font-bold text-primary">{n}</div>
        <div className="text-primary">{icon}</div>
      </div>
      <h3 className="font-bold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-secondaryText">{children}</p>
    </div>
  );
}

export function StatsGrid() {
  return (
    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
      <StatCard icon={<BookOpen className="h-5 w-5" />} value="9,648" label="Lessons taught" />
      <StatCard icon={<Star className="h-5 w-5" />} value="5.0 / 5.0" label="Average rating" />
      <StatCard icon={<Target className="h-5 w-5" />} value="10+ years" label="Teaching experience" />
      <StatCard icon={<Users className="h-5 w-5" />} value="544" label="Students taught" />
      <StatCard icon={<Clock className="h-5 w-5" />} value="23 hrs" label="Avg. per student" />
    </div>
  );
}

function AboutPanel() {
  return (
    <>
      <p className="leading-relaxed text-secondaryText">
        Bonjour, I'm Yves, a French tutor from France and a DAEFLE certified teacher from the Alliance Française. I have been teaching French for more than nine years and offer classes adapted to your needs: conversation, vocabulary, grammar, pronunciation, exam preparation, business French, or long-term fluency. My approach is interactive and practical, with real-life communication from the start so students can quickly feel the use of the language.
      </p>
      <p className="mt-4 leading-relaxed text-secondaryText">
        In class, we focus on useful communication, clear corrections, and steady confidence. I adapt each lesson to your objective, whether you need natural conversation, stronger grammar, better pronunciation, preparation for DELF/TCF/TEF, or French for travel and work.
      </p>
    </>
  );
}

function SpecialtiesPanel() {
  const groups: [string, string[]][] = [
    ["Levels", ["Beginner", "Upper Beginner", "Intermediate", "Upper Intermediate", "Advanced", "Upper Advanced"]],
    ["Ages", ["All ages welcome", "Children", "Teenagers", "Adults", "Seniors"]],
    ["Language skills", ["Accent Reduction", "Grammar Development", "Listening Comprehension", "Phonetics", "Reading Comprehension", "Speaking Practice", "Vocabulary Development", "Writing Correction"]],
    ["Student Goals", ["DALF", "DELF", "Business French", "Interview Preparation", "Travel French", "Weekly guided learning"]],
  ];
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
      {groups.map(([g, items]) => (
        <div key={g}>
          <h4 className="mb-3 font-bold">{g}</h4>
          <div className="flex flex-wrap gap-2">
            {items.map((x) => <span className="pill" key={x}>{x}</span>)}
          </div>
        </div>
      ))}
    </div>
  );
}

function SharedNotesPanel() {
  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary md:h-16 md:w-16">
        <BookOpen className="h-6 w-6 md:h-8 md:w-8" />
      </div>
      <div>
        <h3 className="text-xl font-bold">A live Google Doc we both write in</h3>
        <p className="mt-3 leading-relaxed text-secondaryText">
          For every class I share a <strong>Google Doc</strong> that works as an interactive notepad — both of us can type in it during the lesson: vocabulary, corrections, grammar examples, homework. After class, I export the notes as a <strong>PDF</strong> and send it to you by email so you always have a clean record of what we covered.
        </p>
      </div>
    </div>
  );
}

function ResumePanel() {
  const sections = [
    { title: "Education", items: [
      ["2016–2017", "DAEFLE — Diplôme d'Aptitude à l'Enseignement du Français Langue Étrangère", "Alliance Française, Barcelona"],
      ["2009–2012", "M.Sc. in International Business Management", "Philipps Universität Marburg"],
      ["2009–2010", "Master's Degree in Business Administration", "INSEEC Business School, Paris"],
    ] },
    { title: "Teaching Experience", items: [
      ["2017–Present", "French Language Teacher", "Verbling · Online"],
      ["2017–2018", "English Language Teacher", "Helping Overcome Obstacles Peru"],
      ["2016–2017", "Assistant French & English Language Teacher", "EOI de Cornellà de Llobregat"],
      ["2016–2017", "French Language Teacher", "BCN Languages · Barcelona"],
    ] },
    { title: "Languages", items: [
      ["Native", "French", "Mother tongue"],
      ["C2", "English", "Fluent professional proficiency"],
      ["C1", "Spanish", "Fluent professional proficiency"],
      ["B1", "German", "Intermediate"],
      ["A1", "Mandarin", "Beginner"],
    ] },
  ];
  return (
    <div className="grid gap-6">
      {sections.map((section) => (
        <section key={section.title} className="rounded-lg border border-border bg-card">
          <h4 className="border-b border-border px-5 py-4 text-lg font-bold">{section.title}</h4>
          <div className="divide-y divide-border">
            {section.items.map(([date, title, place]) => (
              <div key={`${date}-${title}`} className="grid gap-2 px-5 py-4 md:grid-cols-[140px_1fr]">
                <div className="text-sm font-bold text-primary">{date}</div>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-1 text-sm text-secondaryText">{place}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export const REVIEWS_LONG: [string, string][] = [
  ["Stephi · 141 lessons", "Patient and helpful all the time"],
  ["Sungmi Kary · 147 lessons", "he was indeed perfect teacher for me!"],
  ["Ewa · 131 lessons", "This teacher knows how to teach and how to make progress every single class. Thank you, Yves!"],
  ["Shelley · 102 lessons", "I appreciate Yves for tailoring my homework to the areas I need to work on most. It is specific to me and that helps me learn."],
  ["Marie · 68 lessons", "It is always a pleasure tralking to Yves. He is always very patient and corrects my mistakes in real time which I totally appreciate."],
  ["Atthawoot · 45 lessons", "I really had a great time with Yves in class. He pushed but not being pushy"],
  ["Atthawoot · 44 lessons", "Yves is a true Grammar guru"],
  ["Atthawoot · 42 lessons", "Yves always try to enage me in conversation so that I could practice speaking French - which I really appreciate. He is a very motivational tutor."],
  ["Atthawoot · 35 lessons", "Yves has been my go-to French tutor for many years. He's been keeping up with his quality. After so many years, he remains the best tutor I've ever had. Thank you Yves."],
  ["Curt · 36 lessons", "Yves is a very capable teacher and does a great job training multiple skills during the same lesson (speaking, listening, reading, etc.). Yves is a congenial guy and great to talk with, I look forward to more lessons with him. Thanks!"],
  ["Jude · 36 lessons", "Je prends des cours de français avec Yves depuis dix mois. C’est un super prof ! Il est professionnel, sympa et flexible. Nos séances sont très variées, selon ce dont j’ai besoin ou ce que je veux revoir. On fait des exercices de compréhension, on travaille certains points de grammaire, et on discute des articles et de ce qui se passe dans nos vies. Il corrige mes erreurs, mais sans trop m’interrompre. Merci Yves !"],
  ["Adam · 35 lessons", "What a fantastic initial lesson. Yves very quickly established my level and pitched the lesson just right. Lots of correction, which I really need. I'm looking forward to my next lesson."],
  ["Benjamin · 32 lessons", "I've been taking lessons with Yves for months now and I look forward to our lessons every time! He is kind, patient, flexible, and always incorporates a (much needed) grammar lesson into our conversations."],
  ["Nicola · 28 lessons", "Yves is an excellent teacher for beginner and intermediate French students. He is very patient and very passionate about making sure you understand grammar and correct pronunciation."],
  ["Sara · 27 lessons", "Great first lesson! I was nervous at the beginning because I haven't spoken French for almost 20 years but Yves has prepared a very good and useful lesson."],
  ["Nikolay · 26 lessons", "I first met Yves in late July 2024, and now, by the end of December, I can confidently say that I am more than happy to be guided by such a dedicated professional. The lessons are very well-structured and cover conversation, writing, reading, and listening practices tailored to my travel and everyday life needs. My recent visit to France confirmed that my skills have grown to a much more comfortable level, and by now I started to enjoy reading online news in French with greater ease, thanks to refreshing grammar sessions. Yves always creates opportunities for \"small talks\" that help expand vocabulary; he is readily available to answer any questions. I highly recommend Yves to anyone who seeks a balanced, self-paced & didactically organized course."],
  ["Leea · 25 lessons", "Yves is an awesome teacher. He is punctual, prepared, and patient! Merci!!!!!!!!!"],
  ["Evelyn · 25 lessons", "He is amenable to trying whatever approach helps me."],
  ["Leea · 24 lessons", "Yves provided a phenomenal class! He is knowledgeable and skilled at teaching while being patient and pleasant. I learned a lot and had fun!!!!"],
  ["Mohammed · 24 lessons", "i studied french for a year in a school then stopped and i felt like i lost alot of it so i decided to have lessons with Yves. i had i think 20 lessons so far with Yves and i can easily say that i am so happy with the results! i can communicate fast, i can read and i can write. i can safely say that now i watch french youtube videos and understand about 65% of the dialogues which i did not expect. thank you Yves for all your efforts and i hope to continue this journey until fluency"],
  ["Ewa · 122 lessons", "I'am happy from my first lesson. Very good explanation and many tips. Thank you Yves."],
  ["Greg · 21 lessons", "Making progress - very happy"],
  ["George · 20 lessons", "Excellent teacher! Really listens and uses excellent teaching methods and materials. I finally feel like I am making progress with Yves, every lesson and his homework are super helpful."],
  ["Daniel · 18 lessons", "I had over 30 lessons with Yves over a 3 months period and I'm going to carry on as he was an amazing teacher! Yves is sensitive to my specific learning needs and had a range of really helpful teaching techniques which helped me to progress very quickly. My use of grammar and confidence in conversation improved a lot. Yves is a lovely, friendly person and lessons with him are great fun and interesting, as well as being extremely effective. I am very grateful and thoroughly recommending Yves"],
  ["Evelyn · 15 lessons", "C'était super!! Yves est gentil! Il m'aide beacoup!"],
  ["Marie · 13 lessons", "My vocabulary increases with each lesson."],
  ["Anne · 12 lessons", "Excellent, excellent, excellent - choose Yves as your French teacher"],
  ["Ethan · 12 lessons", "good structure for intermediate learners."],
  ["Мар'яна · 12 lessons", "Yves is always in a good mood and it's helping me to keep going)))"],
  ["Martha · 11 lessons", "Merci Beaucoup!!"],
  ["Luz · 11 lessons", "I really enjoyed having classes with Yves. I recommend him, absolutely!"],
  ["Shelley · 11 lessons", "I appreciate Yves' patience in helping me learn French."],
  ["Matt · 10 lessons", "Ives is a great teacher and emphasizes conversation. He engages with you and makes you work to get out of your comfort zone!"],
  ["Samantha · 10 lessons", "This teacher is the best I have ever worked with. I have never worked with a teacher who can adapt and plan a lesson not only suitable for me, but also full of engaging content. I am most impressed at his skills in organizing and anticipating unpredictable aspects of learning, such as conversation and possible linguistic difficulties. Even when I did not understand a word, Yves was kind and patient enough to repeat or rephrase meaning. If a student seeks a very competent teacher who is capable of rendering learning fun and personalized, Yves is a perfect choice."],
  ["Becky · 10 lessons", "I'm really enjoying my lessons with Yves. Getting ready for a trip to France, and he's helping me brush up on my French! Merci!"],
  ["Rae · 9 lessons", "Great teacher! Highly recommend!"],
  ["Мар'яна · 9 lessons", "Lessons with Yves are always interesting and enthusiastic. He can explain you the rules and small differences between them very well. 👍"],
  ["Erica · 9 lessons", "I have really enjoyed my French lessons so far. The tutor is excellent: patient, encouraging, and always makes the lessons engaging and easy to follow. I am learning so much each week and feel much more confident with my French. I would highly recommend these lessons to anyone wanting to improve their language skills!"],
  ["Mohammed · 8 lessons", "Amazing classes as usual ! thank Yves"],
  ["MELINA · 7 lessons", "Yves is a great teacher. He is very kind and patient and structures class so that you get practice in speaking, writing and listening."],
  ["banafsheh · 7 lessons", "He is a good teacher. My daughter enjoys to learn French language with him. Thanks for being patient."],
  ["chrisandra · 6 lessons", "Professor is more than knowledgeable in this field. Excellent command of French and English. Highly recommended."],
  ["Ethan · 6 lessons", "Yves structures every lesson very well to cover all aspects of speaking, comprehension, writing, etc and work on your weak points without stress. I felt that I make small progresses with each lesson. Thanks a lot!"],
  ["Helen · 5 lessons", "My son loves his class. He finds the class very helpful and fun at the same time."],
  ["Monica · 4 lessons", "Yves is a great teacher. He's very patient and kind."],
  ["Joe · 4 lessons", "Yves is very patient with me. Yeves est tres patient avec moi."],
  ["Christopher · 4 lessons", "Great lesson! Learning a lot!"],
  ["Drysdale · 4 lessons", "Une leçon fabuleuse, comme toujours. Yves a la patience d’un saint!"],
  ["Christopher · 3 lessons", "Excellent class. Fantastic teacher!"],
  ["Nabila · 3 lessons", "I really appreciate that Yves made the effort to find out about what I need and tailor the class accordingly"],
  ["Andrew · 3 lessons", "I am a beginner in French and Yves has been fantastic. Had 3 lessons already and looking forward to more. He is patient, friendly and my initial nerves have vanished. Would highly recommend Yves to you."],
  ["Мар'яна · 3 lessons", "The teacher charges you with good energy and positive mood. He is a good motivator. The lesson with him is easy going))))"],
  ["Geoffrey · 3 lessons", "Yves is a patient and friendly tutor. I take longer to absorb information so I am glad that he is able to slow down for my speed. Merci beaucoup et à la prochaine!"],
  ["Tobias · 3 lessons", "Great as always. A trickly lesson for me but Yves was very patient and always helped me when I forgot a word or phrase."],
  ["Nia · 3 lessons", "fun fun and fun"],
  ["Kerri · 2 lessons", "Organised, professional and encouraging! Well structured class with good pace and approach - awesome!"],
  ["I. Vera · 2 lessons", "¡Siempre geniales las clases con Yves!"],
  ["paulmshepherd · 2 lessons", "I'm really happy to be on track in my preparation for my B2 DELF exam with Yves"],
  ["Ethan · 2 lessons", "productive lesson with a mix of conversation, comprehension and grammar. Well planned and I learn a lot. Thanks."],
  ["Rachel · 2 lessons", "Yves is a good teacher! Comfortable and qualified!"],
  ["Annalisa · 2 lessons", "La leçon est amusante et intéressante, Yves est un professeur attentif, il vous corrige pendant que vous parlez et donne d'excellents points, je suis très heureuse d'avoir commencé ce parcours d'apprentissage du français avec lui!"],
  ["Tobias · 2 lessons", "Fantastic as always! We're gradually developing a good system for me to learn and build my vocabulary."],
  ["Nia · 2 lessons", "i love it. i recommend him to all students"],
  ["Marie · 2 lessons", "Yves is easy to talk to and presents interesting topics."],
  ["Мар'яна · 2 lessons", "The teacher is very open and flexible. It was a pleasure to talk and to do exercises online. Hope for more interesting lessons soon."],
  ["Drysdale · 2 lessons", "Another great lesson. He is amiable, cordial, organised, professional and an expert in his field. Highly recommended"],
  ["Lewis · 2 lessons", "I am really enjoying my lessons with Yves. After 4 lessons I can already notice an improvement in my confidence, vocabulary, and more."],
  ["pauline · 2 lessons", "Just right"],
  ["Heather · 1 lesson", "Excellent! I am so happy because Yves got me speaking French during the first lesson and gave me that confidence to want to continue. I can't wait for my next class!"],
  ["Jamie · 1 lesson", "Yves was very patient and helped my confidence greatly. Will be scheduling many sessions with him. Merci beaucoup!"],
  ["gerry · 1 lesson", "j'aime bien son patience et il corrige mes fautes"],
  ["Kathy · 1 lesson", "Excellent 1st class with Yves, he was well prepared for the lesson and really positive and easy to talk with. I look forward to future lessons. Thank you! :)"],
  ["Mohamed · 1 lesson", "Good listener with patience to give time for learner to think out sentences. I am pleased to work with Yves and I will book further hours."],
  ["Solamon · 1 lesson", "Yves has been very kind, patient, and practical so far!"],
  ["Christopher · 1 lesson", "Great lesson. Great teacher."],
  ["Drysdale · 1 lesson", "Great lesson. Very organised and prepared. A really professional, very kind, patient and informed teacher. He explains grammar well and he gently corrected my one million mistakes while keeping me motivated. Great teacher all round."],
  ["Mohammed · 3 lessons", "i had booked with 3 teachers on different platforms but none actually understood my needs and requirements like Yves. totally recommended for anyone who wants to grasp the french language. thank you Yves"],
  ["Natalia · 1 lesson", "Great teacher! Fun, effective class :)"],
];

/**
 * One review per student. REVIEWS_LONG lists every review, so the same student
 * (e.g. "Atthawoot · 45 lessons", "Atthawoot · 44 lessons") appears several
 * times; this keeps only the first occurrence of each person — their highest
 * lesson count, since the list runs most-to-fewest — so no student repeats on
 * the page. The name before " · " is the key, case-insensitive.
 */
export const REVIEWS_UNIQUE: [string, string][] = (() => {
  const seen = new Set<string>();
  const out: [string, string][] = [];
  for (const entry of REVIEWS_LONG) {
    const key = entry[0].split("·")[0].trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out;
})();

function ReviewsPanel() {
  const [visible, setVisible] = useState(9);
  const shown = REVIEWS_LONG.slice(0, visible);
  const hasMore = visible < REVIEWS_LONG.length;
  return (
    <>
      <div className="mb-5 flex items-center gap-3">
        <span className="pill bg-secondary text-primary">5.0</span>
        <p className="text-sm text-secondaryText">Based on {REVIEWS_LONG.length}+ reviews from long-term students</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {shown.map(([name, q], i) => (
          <div className="fw-card-flat p-4" key={`${name}-${i}`}>
            <strong>{name}</strong>
            <p className="my-2 text-primary" aria-label="5 out of 5 stars">★★★★★</p>
            <p className="text-sm text-secondaryText">"{q}"</p>
          </div>
        ))}
      </div>
      {hasMore && (
        <div className="mt-6 flex justify-center">
          <button
            onClick={() => setVisible((v) => v + 9)}
            className="rounded-lg border border-primary bg-secondary px-6 py-3 text-sm font-bold text-primary transition hover:bg-primary hover:text-primary-foreground"
          >
            Load more reviews
          </button>
        </div>
      )}
    </>
  );
}

export function ProfileTabs() {
  const [tab, setTab] = useState<"About" | "Specialties" | "Shared notes" | "Resume" | "Reviews">("About");
  return (
    <div className="fw-card overflow-hidden">
      <div className="flex overflow-auto border-b border-border" role="tablist">
        {(["About", "Specialties", "Shared notes", "Resume", "Reviews"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-6 py-4 text-sm font-bold transition ${
              tab === t ? "border-b-2 border-primary text-primary" : "text-secondaryText hover:text-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="p-6">
        {tab === "About" && <AboutPanel />}
        {tab === "Specialties" && <SpecialtiesPanel />}
        {tab === "Shared notes" && <SharedNotesPanel />}
        {tab === "Resume" && <ResumePanel />}
        {tab === "Reviews" && <ReviewsPanel />}
      </div>
    </div>
  );
}
