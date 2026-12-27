/**
 * What changed in each version of the phone app, newest first. It ships inside the app, so
 * "What's new" works without internet. A test fails when the app's version has no notes here.
 */
export type Notes = {
  version: string;
  items: [title: string, text: string][];
  /** The same notes in Egyptian Arabic, shown when the phone is set to Arabic. */
  itemsAr?: [title: string, text: string][];
};

export const NOTES: Notes[] = [
  {
    version: '1.0.46',
    items: [
      ['The microphone stops spinning when it cannot open', 'When the phone\u2019s recognizer keeps failing, Atrees waits longer between tries and then stops, telling you to tap the core instead of reopening the mic every 300 ms forever.'],
      ['The voice no longer freezes the screen', 'The neural sentence is prepared in the background, so the page stays smooth while it starts.'],
    ],
    itemsAr: [
      ['المايك مبقى يلف على الفاضي', 'لو المايك مش قادر يفتح، بيستنى أطول كل مرة وبعدين بيوقف ويقولك دوس على الدايرة تاني، بدل ما يفضل يعيد المحاولة كل ٣٠٠ مللي.'],
      ['الصوت مبقى يعلّق الشاشة', 'الجملة العصبية بقت بتتجهز في الخلفية، فالصفحة تفضل سلسة وهي بتبدأ.'],
    ],
  },
  {
    version: '1.0.45',
    items: [
      ['Hands-free really listens on Android now', 'The microphone opens by itself on the phone and waits for \u00ab\u0639\u062a\u0631\u064a\u0633\u00bb instead of needing a tap first.'],
      ['The mic no longer gives up on a busy phone', 'When another app holds the microphone, Atrees waits and tries again instead of looping or failing silently, and it says so when it really cannot hear.'],
      ['The voice does not go silent', 'When the neural voice cannot play, the phone\u2019s own voice says the same sentence instead of nothing.'],
    ],
    itemsAr: [
      ['\u0627\u0644\u0627\u0633\u062a\u0645\u0627\u0639 \u0627\u0644\u062d\u0631 \u0628\u0642\u0649 \u0634\u063a\u0627\u0644 \u0641\u0639\u0644\u064b\u0627 \u0639\u0644\u0649 \u0623\u0646\u062f\u0631\u0648\u064a\u062f', '\u0627\u0644\u0645\u0627\u064a\u0643 \u0628\u064a\u0641\u062a\u062d \u0644\u0648\u062d\u062f\u0647 \u0648\u0628\u064a\u0633\u062a\u0646\u0649 \u00ab\u0639\u062a\u0631\u064a\u0633\u00bb \u0645\u0646 \u063a\u064a\u0631 \u0645\u0627 \u062a\u062f\u0648\u0633.'],
      ['\u0648\u0627\u0644\u0645\u0627\u064a\u0643 \u0645\u0628\u0642\u0649 \u064a\u0633\u062a\u0633\u0644\u0645\u0634 \u0644\u0648 \u062a\u0637\u0628\u064a\u0642 \u062a\u0627\u0646\u064a \u0634\u063a\u0627\u0644 \u0639\u0644\u064a\u0647', '\u0628\u064a\u0633\u062a\u0646\u0649 \u0648\u064a\u062c\u0631\u0628 \u062a\u0627\u0646\u064a\u060c \u0648\u0644\u0648 \u0645\u0634 \u0642\u0627\u062f\u0631 \u0628\u064a\u0642\u0648\u0644 \u0627\u0644\u0633\u0628\u0628 \u0628\u0627\u0644\u0639\u0631\u0628\u064a.'],
      ['\u0648\u0627\u0644\u0635\u0648\u062a \u0645\u0628\u0642\u0649 \u064a\u0633\u0643\u062a', '\u0644\u0648 \u0627\u0644\u0635\u0648\u062a \u0627\u0644\u0639\u0635\u0628\u064a \u0645\u0634\u062a\u063a\u0644\u0634\u060c \u0635\u0648\u062a \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u0628\u064a\u0642\u0648\u0644 \u0646\u0641\u0633 \u0627\u0644\u062c\u0645\u0644\u0629 \u0628\u062f\u0644 \u0645\u0627 \u062a\u0633\u0643\u062a.'],
    ],
  },
  {
    version: '1.0.44',
    items: [
      ['Two more things that need no key', '\u00ab\u0631\u0648\u062d \u0639\u0644\u0649 \u0627\u0644\u0645\u062d\u0637\u0629\u00bb / \u00ab\u0648\u062f\u064a\u0646\u064a \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0644\u00bb opens the map on the place. \u00ab\u0627\u0628\u0639\u062a \u0631\u0633\u0627\u0644\u0629 \u0644\u0623\u062d\u0645\u062f \u0639\u0644\u0649 \u0627\u0644\u0648\u0627\u062a\u0633\u0627\u0628\u00bb opens his chat, ready to type - nothing is written or sent for you.'],
      ['And they say the truth when they cannot', 'No WhatsApp, no number saved, two contacts with the same name: each one says which, in Arabic.'],
    ],
    itemsAr: [
      ['حاجتين جداد من غير مفتاح', '«روح على المحطة» و«وديني على المول» بيفتحوا الخريطة على المكان. و«ابعت رسالة لأحمد على الواتساب» بيفتح محادثته جاهزة للكتابة - مفيش حاجة بتتكتب أو بتتبعت بدونك.'],
      ['وبتقول الحقيقة لما ماتقدرش', 'مفيش واتساب، ولا رقم محفوظ، ولا اتنين بنفس الاسم: كل واحدة بتقول السبب بالعربي.'],
    ],
  },
  {
    version: '1.0.43',
    items: [
      ['The model\u2019s screen tells you the truth about it', 'It says whether the file is on the phone and how big it is, whether it failed the last time and why, and has a \u00ab\u062c\u0631\u0651\u0628\u0647 \u062f\u0644\u0648\u0642\u062a\u00bb button that asks it one small thing - so a model that is downloaded but cannot run on this phone says so instead of looking ready.'],
      ['And it says what Gemma can and cannot do', 'Gemma answers in the chat, but it does not drive other apps. With no key, a screen request now says that plainly and lists what the phone does alone, instead of \u00abno AI\u00bb.'],
    ],
    itemsAr: [
      ['\u0634\u0627\u0634\u0629 \u0627\u0644\u0645\u0648\u062f\u064a\u0644 \u0628\u0642\u062a \u062a\u0642\u0648\u0644 \u0627\u0644\u062d\u0642\u064a\u0642\u0629 \u0639\u0646\u0647', '\u0628\u062a\u0642\u0648\u0644 \u0627\u0644\u0645\u0644\u0641 \u0645\u0648\u062c\u0648\u062f \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u0648\u0643\u0627\u0645 \u062c\u064a\u062c\u0627\u060c \u0648\u0644\u0648 \u0641\u0634\u0644 \u0622\u062e\u0631 \u0645\u0631\u0629 \u0648\u0644\u064a\u0647\u060c \u0648\u0641\u064a\u0647 \u0632\u0631\u0627\u0631 \u00ab\u062c\u0631\u0651\u0628\u0647 \u062f\u0644\u0648\u0642\u062a\u00bb \u0628\u064a\u0633\u0623\u0644\u0647 \u062d\u0627\u062c\u0629 \u0635\u063a\u064a\u0631\u0629 - \u0641\u0627\u0644\u0645\u0648\u062f\u064a\u0644 \u0627\u0644\u0644\u064a \u0645\u062a\u062d\u0645\u0651\u0644 \u0648\u0645\u0634 \u0628\u064a\u0634\u062a\u063a\u0644 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u062f\u0647 \u0628\u064a\u0642\u0648\u0644 \u0643\u062f\u0647 \u0628\u062f\u0644 \u0645\u0627 \u064a\u0628\u0627\u0646 \u062c\u0627\u0647\u0632.'],
      ['\u0648\u0628\u062a\u0642\u0648\u0644 Gemma \u0628\u064a\u0639\u0645\u0644 \u0625\u064a\u0647 \u0648\u0645\u0628\u064a\u0639\u0645\u0644\u0634 \u0625\u064a\u0647', 'Gemma \u0628\u064a\u0631\u062f \u0641\u064a \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629\u060c \u0628\u0633 \u0645\u0634 \u0628\u064a\u062f\u064a\u0631 \u062a\u0637\u0628\u064a\u0642\u0627\u062a \u062a\u0627\u0646\u064a\u0629. \u0648\u0645\u0646 \u063a\u064a\u0631 \u0645\u0641\u062a\u0627\u062d\u060c \u0637\u0644\u0628 \u0627\u0644\u0634\u0627\u0634\u0629 \u0628\u0642\u0649 \u064a\u0642\u0648\u0644 \u0643\u062f\u0647 \u0628\u0635\u0631\u0627\u062d\u0629 \u0648\u064a\u0639\u062f\u0651\u062f \u0627\u0644\u0644\u064a \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u0628\u064a\u0639\u0645\u0644\u0647 \u0644\u0648\u062d\u062f\u0647\u060c \u0628\u062f\u0644 \u00ab\u0645\u0641\u064a\u0634 \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064a\u00bb.'],
    ],
  },
  {
    version: '1.0.42',
    items: [
      ['A search works with no key at all', '\u00ab\u0627\u0628\u062d\u062b \u0639\u0646 \u0642\u0646\u0627\u0629 \u0641\u064a \u0627\u0644\u064a\u0648\u062a\u064a\u0648\u0628\u00bb went to an AI that was not there and came back as a failure. It is a local command now: YouTube opens on the search itself, and the same for Google and Play.'],
      ['The screenshot is not sent to an AI either', 'It only needs the control service, never a model. The ways you actually say it - \u00ab\u062e\u062f \u0627\u0633\u0643\u0631\u064a\u0646 \u0634\u0648\u062a\u00bb, \u00ab\u0647\u0627\u062a\u0644\u064a \u0635\u0648\u0631\u0629 \u0645\u0646 \u0627\u0644\u0634\u0627\u0634\u0629\u00bb - were not all matched, so the request fell through to the AI and failed with it.'],
      ['When no brain is available it says what to do', 'It names the three ways out - add a free key, download the on-device model, or ask for something the phone does alone - instead of a dead end.'],
    ],
    itemsAr: [
      ['البحث بقى يشتغل من غير مفتاح خالص', '«ابحث عن قناة في اليوتيوب» كان بيروح لذكاء اصطناعي مش موجود ويرجع بفشل. دلوقت أمر محلي: يوتيوب بيفتح على البحث نفسه، ونفس الكلام لجوجل ومتجر بلاي.'],
      ['السكرين شوت كمان مبيروحش لذكاء اصطناعي', 'محتاج خدمة التحكم بس، ومش محتاج موديل خالص. الطرق اللي بتقولها بها - «خد اسكرين شوت»، «هاتلي صورة من الشاشة» - ماكانتش كلها متطابقة، فالطلب كان بيروح للذكاء ويفشل معاه.'],
      ['لما مفيش عقل متاح بيقول تعمل إيه', 'بيقول التلات حلول: ضيف مفتاح مجاني، ولا نزّل الموديل اللي على الموبايل، ولا اطلب حاجة الموبايل يعملها لوحده.'],
    ],
  },
  {
    version: '1.0.41',
    items: [
      ['The reason reaches you even when it arrives wrapped', 'The message about the control service compared the phone\'s answer letter for letter, so a wrapped answer fell through to the same generic sentence. It is matched loosely now, and the raw reason is named when it is one we do not know.'],
    ],
    itemsAr: [
      ['السبب بيوصلك حتى لو جاء ملفوف', 'رسالة التحكم كانت بتقارن رد الموبايل حرف بحرف، فلو جاء ملفوف بتتحول لنفس الجملة العامة. دلوقت بتتقارن مرنة، ولو السبب مش معروف بتقوله زي ما هو.'],
    ],
  },
  {
    version: '1.0.40',
    items: [
      ['The control service says which half is wrong', 'When the app could not work inside other apps it always said "make sure Atrees is on in accessibility settings", even when it was on. Now it tells the two apart: never switched on, or switched on and Android has not bound it yet after an update - which is fixed by turning it off and on once.'],
      ['And it says when the real reason is a missing key', 'If the step needs an AI and no key is available, it says that instead of blaming the control service.'],
    ],
    itemsAr: [
      ['التحكم بقى يقول النص الناقص فين', 'لما ماكانش بيقدر يشتغل جوّه التطبيقات، كان دايمًا بيقول «اتأكد إن عتريس شغّال في إعدادات الوصول» حتى لو كان شغّال. دلوقت بيفرّق: ماتشغّالش خالص، ولا شغّال وأندرويد لسه ماربطهوش بعد التحديث - ودي تتحل بإنك تقفله وتشغّله مرة.'],
      ['وبيقول لما السبب الحقيقي مفتاح مش موجود', 'لو الخطوة محتاجة ذكاء اصطناعي ومفيش مفتاح متاح، بيقول كده بدل ما يلوم التحكم.'],
    ],
  },
  {
    version: '1.0.39',
    items: [
      ['The crash report actually arrives', 'The page asked for the last crash through a command the app never declared, so Android refused it silently and the report never appeared. It is declared now, so the next time it closes by itself you get the reason in the chat.'],
      ['«نفّذ الأمر» says the truth when Termux refuses', 'It used to say the command was on its way even when Termux never took it. Now it names the reason: Termux not installed, the permission not granted, or «Allow external apps» switched off - each with the one thing that fixes it.'],
      ['«شغّل أغنية» says what really happened', 'It used to say the song was playing even when all it did was open a search. Now it says it is playing only when something is actually playing; otherwise it says it opened it for you and you tap.'],
      ['The volume reports the real level', '«علّي الصوت» and «وطّي الصوت» said it was done without checking. Now they say where the volume actually is, so a change the phone refused is never reported as done.'],
    ],
    itemsAr: [
      ['تقرير إن التطبيق قفل بقى يوصل فعلاً', 'الواجهة كانت بتطلب آخر انهيار بأمر مش مسجّل عند أندرويد، فأندرويد كان بيرفضه بصمت والتقرير عمره ما ظهر. دلوقت مسجّل، فأول مرة يقفل لوحده هتعرف السبب في المحادثة.'],
      ['«نفّذ الأمر» بقى يقول الحقيقة لما Termux يرفض', 'كان بيقول إن الأمر شغّال حتى لو Termux ماخدهوش خالص. دلوقت بيقول السبب: Termux مش متثبت، ولا الإذن مش مدّى، ولا «Allow external apps» مقفول - ومع كل واحد الحاجة اللي تظبطه.'],
      ['«شغّل أغنية» بقى يقول اللي حصل فعلاً', 'كان بيقول إن الأغنية شغّالة حتى لو كل اللي عمله إنه فتح بحث. دلوقت بيقول بتشتغل لما يبقى فيه حاجة شغّالة فعلاً، وغير كده بيقول إنه فتحهالك وانت تدوس.'],
      ['الصوت بقى يقول المستوى الحقيقي', '«علّي الصوت» و«وطّي الصوت» كانوا بيقولوا إنه اتعمل من غير ما يتأكدوا. دلوقت بيقولوا الصوت واقف فين بالظبط، فمفيش تغيير الموبايل رفضه وبيتقال إنه حصل.'],
    ],
  },
  {
    version: '1.0.38',
    items: [
      ['«خد سكرين شوت» بقت تشتغل بجد', 'The control service was never given the screenshot capability Android requires, so every attempt failed. It has it now, and the picture lands in your pictures under Atrees.'],
      ['«اقفل التطبيق» بقى يقفله فعلاً', 'Android 14 and newer refuse to let one app kill another, so the old way quietly did nothing and still said it closed it. Now the app is backed out of its screens until it is gone, and if it will not leave it says so instead of claiming it closed.'],
      ['الرد بقى عربي حتى لو الموبايل إنجليزي', 'Answers that come from the phone itself - a name from contacts, closing an app, opening one it is not sure of - used to arrive in English on a phone set to English. They are Arabic now.'],
    ],
    itemsAr: [
      ['«خد سكرين شوت» بقت تشتغل بجد', 'خدمة التحكم ما كانتش معطية صلاحية التصوير اللي أندرويد بيطلبها، فكل محاولة كانت بتفشل. دلوقت بقيت موجودة، والصورة بتنزل في صورك جوّة مجلد عتريس.'],
      ['«اقفل التطبيق» بقى يقفله فعلاً', 'أندرويد ١٤ وما بعده مش بيسمح لتطبيق يقتل تطبيق تاني، فالطريقة القديمة كانت بتعمل حاجة ولا حاجة وبرضو بتقول إنها قفلته. دلوقت بيطلع من شاشاته لحد ما يختفي، ولو مارضيش يخرج بيقول كده بدل ما يدّعي.'],
      ['الرد بقى عربي حتى لو الموبايل إنجليزي', 'الردود اللي بتجي من الموبايل نفسه - اسم من جهات الاتصال، قفل تطبيق، فتح تطبيق مش متأكد منه - كانت بتوصل بالإنجليزي لو الموبايل إنجليزي. دلوقت عربي.'],
    ],
  },
  {
    version: '1.0.37',
    items: [
      ['A long, rambling sentence still lands', 'The way you actually talk - «يعني أنا كنت بقول لو سمحت افتح النت وشغل الكشاف» - used to fall apart, because the whole sentence had to be one order. Now each part of it is understood on its own, and every order inside it is done, in the order you said them. The filler at the front («يعني»، «طيب»، «بص»، «كنت بقول») is ignored rather than tripping it up.'],
      ['And a sentence that is only a sentence stays with the AI', 'It only treats a part of what you said as an order when that part opens with a verb, so «قلت له إن الجو حر» is answered as a thought, not turned into a switch.'],
    ],
    itemsAr: [
      ['الجملة الطويلة بقت توصل', 'طريقتك في الكلام - «يعني أنا كنت بقول لو سمحت افتح النت وشغل الكشاف» - كانت بتتلخبط، لأن الجملة كلها لازم تكون أمر واحد. دلوقتي كل جزء فيها بيتفهم لوحده، وكل أمر جواها بيتنفذ بالترتيب اللي قلته. والحشو اللي في الأول («يعني»، «طيب»، «بص»، «كنت بقول») بيتشال بدل ما يوقفها.'],
      ['والجملة اللي هي جملة بس بتفضل للذكاء الاصطناعي', 'بيعامل الجزء على إنه أمر بس لما يبدأ بفعل، فـ«قلت له إن الجو حر» بيترد عليها ككلام، مش بيتحول لمفتاح.'],
    ],
  },
  {
    version: '1.0.36',
    items: [
      ['«خد سكرين شوت» works', 'The control service takes the picture and it lands in your pictures, in a folder called Atrees, so it is in the gallery where a screenshot belongs.'],
      ['«اقفل التطبيق يوتيوب» works', 'It goes to the home screen first, then closes the app, because Android does not let one app stop another that is in front of you. If no app has that name it says so instead of guessing.'],
      ['When the control service is off, it says how to turn it on', 'Both of these answer with the one thing that fixes it - the switch in the card at the top - rather than failing quietly.'],
    ],
    itemsAr: [
      ['«خد سكرين شوت» بقت شغالة', 'خدمة التحكم بتاخد الصورة وبتنزل في صورك، في فولدر اسمه Atrees، يعني في المعرض زي أي سكرين شوت.'],
      ['«اقفل التطبيق يوتيوب» بقت شغالة', 'بيروح للشاشة الرئيسية الأول وبعدها يقفل التطبيق، لأن أندرويد مش بيسمح لتطبيق يقفل تطبيق تاني قدامك. ولو مفيش تطبيق بالاسم ده بيقولك، مش بيخمّن.'],
      ['ولو خدمة التحكم مقفولة، بيقولك إزاي تشغّلها', 'الاتنين بيردوا بالحاجة الوحيدة اللي تحل المشكلة - المفتاح اللي في الكارت اللي فوق - بدل ما يفشلوا في صمت.'],
    ],
  },
  {
    version: '1.0.35',
    items: [
      ['Updates are small even when you installed by hand', 'The patch needs the file you are running to build the new one from, and the app was only keeping files it downloaded itself - so every update so far fell back to the whole download. It now takes the file from the system, which knows exactly what is installed, so a build you installed yourself gets the small update too.'],
    ],
    itemsAr: [
      ['التحديث بقى صغير حتى لو إنت اللي ثبّت النسخة بإيدك', 'الباتش محتاج الملف اللي إنت شغّال عليه عشان يبني منه الجديد، والتطبيق كان بيحتفظ بس بالملفات اللي حمّلها بنفسه - فأي تحديث لحد دلوقتي كان بيرجع للملف كله. بقى بياخد الملف من النظام نفسه، اللي عارف بالظبط اللي متثبت، فالنسخة اللي إنت ثبّتها بإيدك بتاخد التحديث الصغير هي كمان.'],
    ],
  },
  {
    version: '1.0.34',
    items: [
      ['One opening, not two', 'The hooded figure was still Android\'s launch window behind the app, so two pictures showed at once. The launch window is the app\'s own near-black ground now and the hooded art is deleted from the app entirely, not just unused. What opens is the orb and «عتريس»، once.'],
    ],
    itemsAr: [
      ['بداية واحدة، مش اتنين', 'الصورة القديمة كانت لسه خلفية شاشة البداية بتاعة أندرويد ورا التطبيق، فكانوا صورتين بيظهروا مع بعض. خلفية شاشة البداية بقت لون التطبيق الغامق نفسه، والصورة القديمة اتشالت من التطبيق خلاص، مش سايبة مكانها. اللي بيفتح بقى الكورة و«عتريس»، مرة واحدة.'],
    ],
  },
  {
    version: '1.0.33',
    items: [
      ['«اتصل بماما» works, not just a number', 'Say a name and it finds that person in your contacts and opens the dialer with their number. If two people share the name it says who it found and asks for the rest; if nobody does, it says so. It never guesses, and it only asks for contacts permission the first time you use a name.'],
    ],
    itemsAr: [
      ['«اتصل بماما» بقت شغالة، مش رقم بس', 'قول اسم وهو بيدوّر عليه في جهات الاتصال ويفتح الاتصال برقمه. لو فيه اتنين بنفس الاسم يقولك لقى مين ويطلب باقي الاسم؛ ولو مفيش حد يقولك. وعمره ما بيخمّن، وبيطلب إذن جهات الاتصال أول مرة بس وإنت بتقول اسم.'],
    ],
  },
  {
    version: '1.0.32',
    items: [
      ['An update is a few megabytes now, not forty', 'The app keeps the file it was installed from, and the release carries a patch that turns that file into the new one. What used to be forty megabytes is around six. The patch has to reproduce the published file exactly: the app checks its fingerprint before installing, and Android refuses anything not signed with the same key, so a patch that goes wrong cannot install. If anything at all goes wrong, the whole file is downloaded instead, and nothing is said about it.'],
    ],
    itemsAr: [
      ['التحديث بقى كام ميجا بدل أربعين', 'التطبيق بيحتفظ بالملف اللي اتعمل تثبيته منه، وكل نسخة جديدة معاها باتش بيحوّل الملف ده للنسخة الجديدة. اللي كان أربعين ميجا بقى حوالي ستة. والباتش لازم يطلع نفس الملف المنشور بالظبط: التطبيق بيتأكد من بصمته قبل التثبيت، وأندرويد بيرفض أي حاجة مش متوقعة بنفس المفتاح، فباتش غلط مستحيل يتثبت. ولو أي حاجة غلطت، الملف كله بيتحمّل بداله، ومفيش حاجة بتتقال.'],
    ],
  },
  {
    version: '1.0.31',
    items: [
      ['A lighter download', 'The app carries its own engine as a compiled library, and that library was shipping with the names of every function inside it and without the compiler being asked to make it small. It is stripped and built small now, so every update is lighter on your connection. Nothing about how the app works has changed.'],
      ['What is still big, and why', 'The rest of the size is the brain that runs on the phone: Gemma and the library that drives it, about half the download. That is the price of an assistant that answers with no internet and no key.'],
    ],
    itemsAr: [
      ['التحميل بقى أخف', 'التطبيق شايل محركه جواه على شكل مكتبة مترجمة، والمكتبة دي كانت بتنزل ومعاها أسماء كل دالة جواها ومن غير ما نطلب من المترجم يصغّرها. بقت متشالة الأسماء ومترجمة صغيرة، فكل تحديث بقى أخف على النت. مفيش حاجة في طريقة شغل التطبيق اتغيرت.'],
      ['اللي لسه كبير، وليه', 'باقي الحجم هو المخ اللي بيشتغل على الموبايل: Gemma والمكتبة اللي بتشغّله، حوالي نص التحميل. ده تمن مساعد بيرد من غير نت ومن غير مفتاح.'],
    ],
  },
  {
    version: '1.0.30',
    items: [
      ['The app moves faster, and looks the same', 'The grain over every screen was a live noise filter the phone redrew constantly; it is a baked tile now, same colour, same strength. The turning rings step a degree at a time instead of repainting sixty times a second, which at their speed you cannot see. The biggest blurred panel lost a blur that showed nothing, because on the phone it sits over a flat background. The dock and the input bar keep their frosted glass.'],
      ['A tap answers at once', 'Every control now reacts the instant your finger lands, in CSS, before the next screen has to be ready.'],
      ['Settings stops rebuilding the conversation', 'Opening Settings used to re-render every message on the page behind it. The transcript is drawn on its own now, so it is left alone.'],
      ['The numbers page counts what you feel when you move', 'Two new lines: how long after a tap until the screen you asked for is on screen, and the longest frame while that change is happening.'],
    ],
    itemsAr: [
      ['التطبيق بقى أسرع، وشكله زي ما هو', 'الحبيبات اللي كانت على كل شاشة كانت فلتر ضوضاء حيّ الموبايل بيعيد رسمه طول الوقت؛ بقت مربع جاهز بنفس اللون ونفس القوة. والحلقات اللي بتلف بقت بتلف درجة درجة بدل ما تعيد رسم الشاشة ستين مرة في الثانية، وده مش باين من سرعتها. وأكبر لوحة فيها ضبابية خدت الضبابية اللي مكانت بتبيّن حاجة، لأنها على الموبايل قاعدة على خلفية سادة. الشريط اللي تحت وخانة الكتابة لسه فيهم الضبابية.'],
      ['الضغطة بقت بترد على طول', 'كل زرار بقى بيتحرك في نفس لحظة ما صباعك يلمسه، في الستايل نفسه، قبل ما الشاشة اللي بعديه تكون جاهزة.'],
      ['الإعدادات بطلت تعيد بناء المحادثة', 'فتح الإعدادات كان بيعيد رسم كل رسالة في الصفحة اللي وراها. المحادثة بقت بترسم لوحدها، فبقت بتتساب في حالها.'],
      ['صفحة الأرقام بقت بتعد اللي إنت حاسسه وإنت بتتحرك', 'سطرين جداد: بعد الضغط قد إيه لحد ما الشاشة اللي طلبتها تظهر، وأطول فريم وإنت بتتنقل.'],
    ],
  },
  {
    version: '1.0.29',
    items: [
      ['Every wait now has a name', 'The numbers page says what you actually feel: how long after you stop talking until the first letter appears, how long until the first sound, and how long the whole reply took - each on its own line, with the unit written out.'],
      ['It stops waiting for a brain that went quiet', 'A free AI that accepted the question and then said nothing held the answer for twenty seconds before the next one took over. Now it gets six seconds, then the next brain answers.'],
      ['The camera no longer costs the turn', 'Before answering, the app waited up to ten seconds for a camera frame. It waits six hundred milliseconds now, and answers without the picture if the camera is slow.'],
      ['It speaks sooner, and stops listening sooner', 'If no sentence has finished seven hundred milliseconds after the first words, the words so far are spoken instead of held back. And it decides you finished talking after half a second of silence instead of seven tenths.'],
    ],
    itemsAr: [
      ['كل استنى بقى ليه اسم', 'صفحة الأرقام بقت تقول اللي إنت حاسسه بالظبط: بعد ما تسكت قد إيه لحد أول حرف يظهر، وقد إيه لحد أول صوت، والدورة كلها خدت قد إيه - كل واحدة في سطر لوحدها والوحدة مكتوبة.'],
      ['بطل يستنى مخ سكت', 'أي ذكاء مجاني كان بياخد السؤال وبعدين يسكت، كان بيمسك الرد عشرين ثانية قبل ما اللي بعده يشتغل. بقى ست ثواني وبعدها المخ اللي بعده يرد.'],
      ['الكاميرا بطلت تاخد وقت الدورة', 'قبل ما يرد كان بيستنى صورة من الكاميرا لحد عشر ثواني. بقى بيستنى ستمية مللي ثانية، ويرد من غير الصورة لو الكاميرا اتأخرت.'],
      ['بيتكلم أسرع، وبيسكت عنك أسرع', 'لو مفيش جملة كاملة خلصت بعد سبعمية مللي ثانية من أول كلام، بيتكلم باللي موجود بدل ما يستنى. وبقى يعرف إنك خلصت كلامك بعد نص ثانية سكوت بدل سبعة من عشرة.'],
    ],
  },
  {
    version: '1.0.27',
    items: [
      ['Your phone in numbers has its own page', 'It is a row of its own in About now, not a line inside the developer card. It opens to four lines with the unit written out: how long the app takes to open, how long after you stop talking until it answers, the frame rate, and how many frames were slow out of how many - in Arabic numerals like the rest of the app.'],
      ['The reply is drawn twelve times a second, not a hundred', 'Every word of a streaming answer used to redraw the whole screen. The line is now refreshed at most twelve times a second and once more when the answer ends, so the text arrives just as quickly but the phone stops working on it.'],
      ['And the lists stop growing', 'The activity list on the PC keeps the newest two hundred instead of everything since it opened.'],
    ],
    itemsAr: [
      ['موبايلك بالأرقام بقى ليه صفحة لوحده', 'بقى سطر في القائمة في «عن التطبيق»، مش سطر جوه كارت المطوّر. بيفتح على أربع سطور بالوحدة مكتوبة: التطبيق بيفتح في قد إيه، وبيفضل قد إيه بعد ما تسكت لحد ما يرد، والفريمات في الثانية، وكام فريم كان بطيء من كام - بالأرقام العربي زي باقي التطبيق.'],
      ['الرد بيترسم اتناشر مرة في الثانية مش مية', 'كل كلمة كانت بتعيد رسم الشاشة كلها. السطر بقى بيتحدث اتناشر مرة في الثانية على الأكتر ومرة كمان لما الرد يخلص، فالكلام بيوصل بنفس السرعة والموبايل بيبطّل يشتغل عليه.'],
      ['والقوايم بطلت تكبر', 'قايمة النشاط على الحاسوب بتحتفظ بأحدث ميتين بدل كل حاجة من أول ما فتح.'],
    ],
  },
  {
    version: '1.0.26',
    items: [
      ['The launch screen fits the phone', 'It was drawn for a 1080-wide screen and Android does not scale that file, so on a 720-wide phone its sides were cut off. It is drawn at 720 now, which fits every screen this app runs on.'],
    ],
    itemsAr: [
      ['شاشة البداية بقت على قد الموبايل', 'كانت متعمولة على شاشة عرضها 1080 وأندرويد مش بيكبّر الملف ده، فعلى موبايل عرضه 720 كانت الأطراف بتتقص. بقت متعمولة على 720، وده بيدخل في كل شاشة التطبيق بيشتغل عليها.'],
    ],
  },
  {
    version: '1.0.25',
    items: [
      ['A limit never stops the answer', 'Every free AI is tried in turn, and when they are all spent the model on the phone answers instead. A reply that dies halfway is carried on by the next one, so it is never left cut in half.'],
      ['More works with no key at all', 'Do Not Disturb, airplane mode and battery saver now open their Android panels in Arabic, on the phone, with no internet and no AI. When nothing local matches and there is no key, it says what still works without one and how to turn on the offline brain.'],
      ['The app has its own face', 'The hooded figure is gone from every icon size, the round icon, the themed-icon layer, the favicon and the logo: the mark is the red orb the app already shows. Opening it shows the orb and «عتريس» instead of a black screen.'],
      ['Your phone, in numbers', 'About now shows what this phone actually does: how long it takes to open, how long until it starts answering after you finish talking, and the frame rate while the orb runs - so a slow phone can be fixed by what it says rather than by guessing.'],
      ['The orb is the status, and it is lighter', 'The strip that said «بيفكر» is gone: the orb comes up while Atrees listens, thinks or speaks and goes after twenty quiet seconds, with no row in Settings to switch. It also draws less: no drawing at all when it is not on screen, thirty frames a second at rest, and a smaller buffer on a low-memory phone.'],
    ],
    itemsAr: [
      ['الحد مبيوقفش الرد', 'كل مزود مجاني بيتجرب بالترتيب، ولما يخلصوا كلهم الموديل اللي على الموبايل بيرد. والرد اللي يتقطع في نصه بيكمله اللي بعده، فمبيتسابش نص رد.'],
      ['حاجات أكتر بتشتغل من غير مفتاح', 'عدم الإزعاج ووضع الطيران وتوفير البطارية بقوا بيفتحوا شاشة أندرويد بتاعتهم بالعربي، على الموبايل، من غير نت ومن غير ذكاء اصطناعي. ولما مفيش أمر محلي ومفيش مفتاح، بيقولك إيه اللي شغال من غيره وإزاي تشغّل المخ اللي على الموبايل.'],
      ['التطبيق بقى ليه شكله', 'الشكل اللي كان بيلبس قلنسوة اتشال من كل مقاسات الأيقونة، والأيقونة المستديرة، وطبقة الثيم، والفافيكون، واللوجو: العلامة بقت هي الكورة الحمرا اللي التطبيق بيوريها. ولما تفتحه بتشوف الكورة و«عتريس» بدل شاشة سودة.'],
      ['موبايلك بالأرقام', 'في «عن التطبيق» بقى بيبان اللي الموبايل بيعمله فعلًا: بيفتح في قد إيه، وبيفضل قد إيه بعد ما تسكت لحد ما يبدأ يرد، والفريمات في الثانية والكورة شغالة - عشان البطأ يتصلح باللي الأرقام بتقوله مش بالتخمين.'],
      ['الكورة بقت هي الحالة، وأخف', 'الشريط اللي كان بيقول «بيفكر» اتشال: الكورة بتظهر وهو بيسمع أو بيفكر أو بيرد، وبتختفي بعد عشرين ثانية هادية، ومفيش سطر في الإعدادات يشغّلها. وبترسم أقل: مفيش رسم خالص لما متكونش على الشاشة، وتلاتين فريم في الثانية وهي ساكنة، ومساحة أصغر على موبايل ذاكرته قليلة.'],
    ],
  },
  {
    version: '1.0.24',
    items: [
      ['The orb is the status now', 'The strip that said «بيفكر» is gone. The orb itself comes up while Atrees is listening, thinking or speaking, in the app and over your other apps in Pilot, and goes away after twenty quiet seconds.'],
      ['Nothing to switch on', 'The orb row in Settings is gone with it: there is no setting because there is nothing to set.'],
      ['Lighter on the phone', 'The orb draws thirty frames a second while it only breathes or thinks instead of sixty, stops drawing completely when it is not on screen, and on a low-memory phone it is drawn into a smaller buffer and scaled up, which is invisible on a glowing cloud and a quarter of the work.'],
    ],
    itemsAr: [
      ['الكورة بقت هي الحالة', 'الشريط اللي كان بيقول «بيفكر» اتشال. الكورة نفسها بتظهر وانت بتتكلم أو وهو بيفكر أو بيرد، جوه التطبيق وفوق تطبيقاتك في البايلوت، وبتختفي بعد عشرين ثانية هادية.'],
      ['مفيش حاجة تتشغّل', 'وسطر الكورة في الإعدادات اتشال معاه: مفيش إعداد لأنه مفيش حاجة تتظبط.'],
      ['وأخف على الموبايل', 'الكورة بترسم تلاتين فريم في الثانية وهي بتتنفس أو بتفكر بدل ستين، وبتوقف الرسم خالص لما متكونش على الشاشة، وعلى موبايل ذاكرته قليلة بتترسم في مساحة أصغر وتتكبر، وده مش باين على سحابة متوهجة وبيوفر تلات أرباع الشغل.'],
    ],
  },
  {
    version: '1.0.23',
    items: [
      ['The app has its own face now', 'The hooded figure is gone from every size of the launcher icon, the round icon, the themed-icon layer, the favicon and the app logo. The mark is the red orb the app already shows: the same palette, on its near-black ground.'],
      ['And a launch screen that belongs to it', 'Opening the app shows the orb and «عتريس» on that same ground, instead of a black screen.'],
    ],
    itemsAr: [
      ['التطبيق بقى ليه شكله', 'الشكل اللي كان بيلبس قلنسوة اتشال من كل مقاسات الأيقونة، والأيقونة المستديرة، وطبقة الأيقونات المتناسقة مع الثيم، والفافيكون، ولوجو التطبيق. العلامة بقت هي الكورة الحمرا اللي التطبيق بيوريها: نفس الألوان، على أرضه القريبة من السواد.'],
      ['وشاشة بداية من نفس العلامة', 'لما تفتح التطبيق بتشوف الكورة و«عتريس» على نفس الأرض، بدل شاشة سودة.'],
    ],
  },
  {
    version: '1.0.22',
    items: [
      ['More of what you say works with no key at all', 'Do Not Disturb, airplane mode and battery saver now open their Android panels like Wi-Fi and Bluetooth already do, in Arabic, on the phone, with no internet and no AI.'],
      ['And it tells you what it can do without one', 'When nothing local matches and there is no key and no Gemma, it says in Arabic what still works without a key, and how to turn on the offline brain, instead of opening a setup sheet over you.'],
    ],
    itemsAr: [
      ['حاجات أكتر بتشتغل من غير أي مفتاح', 'عدم الإزعاج ووضع الطيران وتوفير البطارية بقوا بيفتحوا شاشة أندرويد بتاعتهم زي الواي فاي والبلوتوث، بالعربي، على الموبايل، من غير نت ومن غير أي ذكاء اصطناعي.'],
      ['وبيقولك بيعمل إيه من غير مفتاح', 'لما مفيش أمر محلي يطابق ومفيش مفتاح ولا Gemma، بيقولك بالعربي إيه اللي لسه شغال من غير مفتاح، وإزاي تشغّل المخ اللي على الموبايل، بدل ما يفتحلك شاشة إعداد فوق الكلام.'],
    ],
  },
  {
    version: '1.0.21',
    items: [
      ['A limit never stops the answer', 'Every free AI he has is tried in turn, and the moment one runs out of quota, refuses the key or drops the connection, the next one answers instead. No dialog, no "the limit is gone".'],
      ['And the phone answers when they all run out', 'When every cloud option is spent, the model on the phone answers instead, and one quiet line says so once so a change in how it sounds has a reason.'],
      ['A reply is never cut in half', 'If a provider dies in the middle of an answer, the next one carries on from the same sentence instead of leaving half a reply on the screen.'],
      ['Another free key joins the end', 'Paste a key for another provider and it is added at the end of the chain, behind the ones already working.'],
    ],
    itemsAr: [
      ['الحد مبيوقفش الرد', 'كل مزود مجاني عندك بيتجرب بالترتيب، وأول ما واحد يخلص حده أو يرفض المفتاح أو يقطع الاتصال، اللي بعده بيرد مكانه. مفيش نافذة ومفيش «الحد خلص».'],
      ['ولو كلهم خلصوا، الموبايل بيرد', 'لما كل الخيارات السحابية تخلص، الموديل اللي على الموبايل بيرد، وسطر واحد هادي بيقولك مرة واحدة عشان تعرف ليه الصوت أو الأسلوب اتغير.'],
      ['والرد مبيتقطعش نصه', 'لو مزود قطع الرد في نصه، اللي بعده بيكمل من نفس الجملة بدل ما تسيب نص رد على الشاشة.'],
      ['وأي مفتاح مجاني جديد بينضم لآخر الطابور', 'الصق مفتاح لمزود تاني، بيتضاف في آخر السلسلة، ورا اللي شغالين.'],
    ],
  },
  {
    version: '1.0.20',
    items: [
      ['Arabic commands work the same as English ones', 'In Pilot, «افتح لي اليوتيوب» and «شغل تيرمكس» now take the same local road as "open youtube": the app opens with no AI in the middle, matched against the names actually installed on the phone.'],
      ['The floating orb page responds', 'Every call that page makes was being refused by the app itself, so every tap did nothing. The orb, the Termux bridge, the site check and the command runner are all allowed again, and every tap now answers in Arabic instead of staying silent.'],
      ['A failure says what actually went wrong', 'No key at all, no network, the provider refusing the key, the free limit used up, or the provider erroring: each one is its own Arabic sentence that says what to do next, instead of one English line that blamed the AIs for everything.'],
    ],
    itemsAr: [
      ['الأوامر العربي بقت زي الإنجليزي', 'في البايلوت، «افتح لي اليوتيوب» و«شغل تيرمكس» بقوا ماشيين في نفس الطريق المحلي بتاع "open youtube": التطبيق بيفتح من غير أي ذكاء اصطناعي في النص، والاسم بيتطابق مع التطبيقات المتثبتة فعلاً على الموبايل.'],
      ['صفحة الكورة العائمة بقت بتستجيب', 'كل نداء كانت الصفحة دي بتعمله كان مرفوض من التطبيق نفسه، فضغط أي حاجة كان بيطلع ولا كأنه حصل. الكورة وجسر Termux وفحص الموقع ومنفّذ الأوامر كلهم مسموحين تاني، وكل ضغطة بقت بترد بالعربي بدل ما تسكت.'],
      ['والفشل بيقول السبب الحقيقي', 'مفيش مفتاح خالص، ولا النت واصل، ولا المزود رافض المفتاح، ولا الحد المجاني خلص، ولا المزود رد بخطأ: كل واحدة بقت جملة عربي لوحدها بتقولك تعمل إيه، بدل سطر إنجليزي واحد يلوم الـAI على كل حاجة.'],
    ],
  },
  {
    version: '1.0.19',
    items: [
      ['A man does the talking, everywhere', 'The automatic voice is a man\'s on every path. The Egyptian neural voice speaks as Shakir, and when the phone\'s own voice has to speak instead it picks a man\'s Arabic voice. If the phone has no Arabic man\'s voice at all, it says so once in Arabic and speaks lower instead of quietly sounding like a woman.'],
      ['Long answers keep the same voice', 'An answer too long for the neural voice used to drop to the phone\'s voice; it now comes in pieces through the neural voice, so the voice does not change halfway through a reply.'],
    ],
    itemsAr: [
      ['صوت راجل في كل حاجة', 'الصوت التلقائي بقى صوت راجل على كل الطرق: الصوت المصري الطبيعي بيتكلم بصوت Shakir، ولما صوت الموبايل هو اللي يتكلم بيختار صوت عربي راجل. ولو الموبايل مفيهوش صوت عربي راجل خالص، بيقولك كده بالعربي مرة واحدة وبيتكلم بصوت أعمق بدل ما يطلع بصوت ست من غير ما يقولك.'],
      ['الردود الطويلة بنفس الصوت', 'الرد الطويل اللي كان بيتحول لصوت الموبايل بقى بيتقسم ويتقال بالصوت المصري الطبيعي، فالصوت مبيتغيرش في نص الرد.'],
    ],
  },
  {
    version: '1.0.18',
    items: [
      ['It goes into Termux and runs it in front of you', 'Say «نفّذ الأمر ...» and Atrees hands it to Termux in a new session and brings Termux to the front, so you watch the command run and see its own output - not a summary of it. Say «النتيجة» when you are back and it reads what the command printed, with the exit code.'],
      ['No page in between', 'There is no terminal page to open and nothing to set up per command: you say it, it runs, you watch it, and the answer comes back in Arabic.'],
    ],
    itemsAr: [
      ['بيدخل Termux وينفّذ الأمر قدامك', 'قول «نفّذ الأمر ...» وعتريس يسلمه لـ Termux في جلسة جديدة ويفتح Termux قدامك، فانت اللي تشوف الأمر بيتنفّذ وتشوف نتيجته هو نفسه - مش ملخص منها. ولما ترجع قول «النتيجة» يقرا لك اللي الأمر طبعه، مع كود الخروج.'],
      ['مفيش صفحة في النص', 'مفيش صفحة طرفية تفتحها ولا حاجة تظبطها لكل أمر: تقول، يتنفّذ، تشوفه، والرد يرجعلك بالمصري.'],
    ],
  },
  {
    version: '1.0.17',
    items: [
      ['Everything that was English is Arabic now, and says عتريس', 'The Pilot banner that used to say "Android isn\'t showing me your screen ... switch Ultron Pilot off and on again" is Arabic and says عتريس, and so is every other message on that path.'],
      ['It comes back by itself after an update', 'Android drops the accessibility binding on every app update. The app now notices that the switch is on but the screen is not reaching it, says so in Arabic, and gives one button that opens the right settings page - instead of asking you to hunt for it.'],
      ['The floating orb turns on when you allow it', 'Coming back from Android\'s "appear on top" screen, the orb switches itself on instead of leaving the switch off until you find it again.'],
      ['Fewer screens in Settings', 'The terminal page, the security-tools page and the site page are gone. What they did lives in the assistant now: say the command and it runs, say «افحص موقعي» and it checks your site - no page to visit.'],
    ],
    itemsAr: [
      ['كل حاجة كانت إنجليزي بقت عربي، وبتقول عتريس', 'شريط Pilot اللي كان بيقول "Android isn\'t showing me your screen ... switch Ultron Pilot off and on again" بقى بالعربي وبيقول عتريس، وكل رسالة تانية على الطريق ده كمان.'],
      ['بيرجع لوحده بعد التحديث', 'أندرويد بيفصل صلاحية الوصول مع كل تحديث للتطبيق. التطبيق بقى يحس إن المفتاح شغال بس الشاشة مش واصلة، ويقولك بالعربي، ويديك زرار واحد يفتح صفحة الإعدادات الصح - بدل ما تدور عليها.'],
      ['الكورة العائمة بتشتغل لما تسمح لها', 'لما ترجع من صفحة «الظهور فوق التطبيقات»، الكورة بتشتغل لوحدها بدل ما المفتاح يفضل مقفول لحد ما تلاقيه تاني.'],
      ['شاشات أقل في الإعدادات', 'صفحة الطرفية وصفحة أدوات الأمان وصفحة موقعي اتشالوا. اللي كانوا بيعملوه بقى جوه عتريس نفسه: قول الأمر وبيتنفّذ، وقول «افحص موقعي» ويفحصه - من غير صفحة تروحها.'],
    ],
  },
  {
    version: '1.0.16',
    items: [
      ['It opens the app you meant, whatever you call it', 'The name you say is now compared with the labels actually installed on the phone, read aloud in Arabic: «اوبر» finds Uber, «ديليفرو» finds Deliveroo, «تليجرام» finds Telegram - without a list entry for every app. When it is not sure, it opens the closest and tells you which one, so one word corrects it.'],
      ['It follows the way you actually talk', 'Long, run-on Egyptian sentences with the fillers in them - «يا عتريس كده بصلي على الواتساب لو فيه حاجة جديدة» - are understood as the request inside them, not as a puzzle. «كده» و«بص» و«يعني» و«بقى» and their friends are treated as noise around the command, not part of it.'],
    ],
    itemsAr: [
      ['بيفتح التطبيق اللي تقصده، مهما سميته', 'الاسم اللي بتقوله بقى بيتقارن بأسماء التطبيقات المتثبتة على الموبايل، مقروءة بالعربي: «اوبر» بيلاقي Uber، و«ديليفرو» بيلاقي Deliveroo، و«تليجرام» بيلاقي Telegram - من غير لستة لكل تطبيق. ولو مش متأكد، بيفتح الأقرب ويقولك فتح إيه، فكلمة واحدة تصلّحه.'],
      ['بيفهم طريقتك في الكلام', 'الجمل الطويلة الموصولة بحشو مصري - «يا عتريس كده بصلي على الواتساب لو فيه حاجة جديدة» - بيفهم الطلب اللي جواها، مش بيعتبرها لغز. «كده» و«بص» و«يعني» و«بقى» وأصحابهم حشو حوالين الأمر، مش جزء منه.'],
    ],
  },
  {
    version: '1.0.15',
    items: [
      ['Your command by voice, run at once', 'Say «نفّذ الأمر ...» and the command after it runs in Termux immediately, exactly as transcribed, and the answer comes back with the real output and the exit code. The log keeps the line that was heard next to the line that ran, so a misheard word is visible afterwards.'],
      ['It stops taking no for an answer', 'When a cloud model refuses an ordinary question - knowledge, code, an explanation - the app asks it once more, plainly, and gives you the real answer instead of the apology.'],
      ['The terminal tells you why it is quiet', 'If nothing comes back in eight seconds it says the likely reason: the storage step in Termux is not done yet.'],
    ],
    itemsAr: [
      ['أمرك بصوتك، وبيتنفّذ على طول', 'قول «نفّذ الأمر ...» والأمر اللي بعده بيتنفّذ في Termux على طول زي ما اتسمع بالظبط، والرد بيرجع بالمخرجات الحقيقية وكود الخروج. والسجل بيحفظ السطر اللي اتسمع جنب السطر اللي اشتغل، فأي كلمة اتسمعت غلط تبان بعدين.'],
      ['بطّل يقبل الرفض', 'لما موديل سحابي يرفض سؤال عادي - معرفة أو كود أو شرح - التطبيق بيسأله تاني بصراحة، وبيديك الإجابة الحقيقية بدل الاعتذار.'],
      ['الطرفية بتقولك ليه ساكتة', 'لو مفيش حاجة رجعت في تمانية ثواني، بيقولك السبب المتوقع: خطوة التخزين في Termux لسه مش متعملة.'],
    ],
  },
  {
    version: '1.0.14',
    items: [
      ['الكورة بقت خلايا عصبية زي اللي جوه التطبيق', 'The orb that floats over your other apps is now the app\'s own neural orb, drawn on the phone: the red dust cloud, the web of neurons firing, the same colours and the same motion. It breathes when idle, swells with your voice while you talk, folds into sheets while it thinks, and moves with every reply.'],
      ['Termux: شغل حقيقي على الموبايل', 'A new screen walks you through it in two steps: install Termux from F-Droid, paste one line that lets Atrees hand it commands, then try it. Without root this is the honest ceiling - Termux runs the command, Atrees only asks.'],
      ['الطرفية: أمرك زي ما هو', 'A page for the terminal: type any command, it runs in Termux as typed, and the real output and exit code come back and stay in a log. Missing tool? It names the package and the install line, and installs only when you tap. Say «نفّذ الأمر ...» and it runs from a sentence too.'],
      ['Security tools on your own domains', 'nmap, nikto, nuclei, ffuf, sqlmap, the https certificate and the response headers - run from Termux against the domains you add and declare yours. No tool touches anything else, and every command is logged.'],
      ['افحص موقعي', 'Give it your site\'s address and it reads it the way a visitor\'s phone meets it: does it open, is it on https, how fast, does it have a title, does it fit a phone screen, are the images described, and are its own pages answering. It answers with what needs work, in your dialect.'],
    ],
    itemsAr: [
      ['الكورة بقت خلايا عصبية زي اللي جوه التطبيق', 'الكورة اللي بتفضل فوق تطبيقاتك بقت هي كورَة التطبيق نفسها، مرسومة على الموبايل: سحابة الغبار الحمرا، وشبكة الخلايا اللي بتنوّر، نفس الألوان ونفس الحركة. بتتنفس وهي هادية، وبتكبر مع صوتك وانت بتتكلم، وبتتطبق شرايط وهي بتفكر، وبتتحرك مع كل رد.'],
      ['Termux: شغل حقيقي على الموبايل', 'شاشة جديدة بتمشيك على خطوتين: نزّل Termux من F-Droid، والصق سطر واحد بيخلي عتريس يبعتله أوامر، وبعدين جرّب. من غير روت ده آخر حدودنا - Termux بينفّذ، وعتريس بيطلب بس.'],
      ['الطرفية: أمرك زي ما هو', 'صفحة للطرفية: اكتب أي أمر، بيتنفّذ في Termux زي ما كتبته، والنتيجة وكود الخروج بيرجعوا ويفضلوا في سجل. أداة ناقصة؟ بيقولك اسم الحزمة وسطر التثبيت، ومبينزّلهاش غير لما تدوس. وقول «نفّذ الأمر ...» بيتنفّذ من كلامك كمان.'],
      ['أدوات أمان على دوميناتك', 'nmap وnikto وnuclei وffuf وsqlmap وشهادة https والهيدرز - تشتغل من Termux على الدومينات اللي تضيفها بنفسك وتقول إنها ملكك. مفيش أداة بتلمس أي حاجة تانية، وكل أمر بيتسجل.'],
      ['افحص موقعي', 'إدّيه عنوان موقعك، وهيقراه زي ما موبايل الزائر بيشوفه: بيفتح ولا لأ، على https ولا لأ، سرعته، فيه عنوان للصفحة ولا لأ، بيظبط عرضه على الموبايل ولا لأ، الصور موصوفة ولا لأ، وصفحاته بترد ولا لأ. وبيقولك اللي محتاج شغل بالمصري.'],
    ],
  },
  {
    version: '1.0.13',
    items: [
      ['A small orb that stays with you', 'Turn it on in Settings and a 64dp red orb sits over your other apps: idle, listening, thinking and speaking, and it moves with your voice while you talk. Drag it where you like, tap it to come back to Atrees, hold it to close it. It hides itself after three quiet minutes.'],
      ['It asks for nothing it does not need', 'With Pilot on, the orb draws on Pilot\'s own window, so it needs no permission at all. With Pilot off it uses Android\'s "appear on top" switch, which only you can turn on, and the small notification Android requires for it.'],
      ['It never listens by itself', 'The orb is a face, not an ear. It only changes when you talk to it, and it starts nothing on its own.'],
    ],
    itemsAr: [
      ['كورة صغيرة تفضل معاك', 'شغّلها من الإعدادات، وتلاقي كورة حمرا 64 على شاشتك فوق أي تطبيق: هادية، بتسمع، بتفكر، وبتتكلم - وبتتحرك مع صوتك وانت بتتكلم. اسحبها مكان ما تحب، دوس عليها ترجع لعتريس، وامسكها شوية تقفلها. وبتختفي لوحدها بعد تلات دقايق هادية.'],
      ['مش بتطلب صلاحية زيادة', 'لو Pilot شغال، الكورة بترسم على نافذة Pilot نفسها، يعني مش محتاجة أي صلاحية. ولو Pilot مقفول، بتستخدم مفتاح «الظهور فوق التطبيقات» بتاع أندرويد، اللي انت بس اللي بتفتحه، والإشعار الصغير اللي أندرويد بيفرضه.'],
      ['عمرها ما بتسمع لوحدها', 'الكورة وش، مش ودن. بتتغير بس لما تكلمها، ومبتعملش أي حاجة من نفسها.'],
    ],
  },
  {
    version: '1.0.12',
    items: [
      ['It opens the apps you actually have', 'Say the Arabic name - واتساب، تيك توك، فيسبوك، انستجرام، تلجرام، يوتيوب، سناب، خرايط، كاميرا - and it opens it, even when the app is stored under a Latin name. One letter off still works.'],
      ['It stops saying “not installed”', 'If the app is on the phone it says so, even without a launcher icon. If it cannot find it, it names the three closest apps it can see instead of denying it exists.'],
      ['مواعيد الصلاة على شاشتك', 'The next prayer and the hijri date sit under the name, worked out on the phone with the Egyptian calculation - no internet, no key.'],
      ['اسأله عن الصلاة', '«مواعيد الصلاة» tells you the next one and how long is left; «صلاة الفجر كام» answers that one.'],
    ],
    itemsAr: [
      ['بيفتح التطبيقات اللي عندك فعلًا', 'قول الاسم بالمصري - واتساب، تيك توك، فيسبوك، انستجرام، تلجرام، يوتيوب، سناب، خرايط، كاميرا - وهيفتحه، حتى لو التطبيق متسجل باسم لاتيني. وحرف غلط واحد مش مشكلة.'],
      ['بطّل يقول «مش متثبت»', 'لو التطبيق على الموبايل بيقولك كده، حتى لو مفيش ليه أيقونة. ولو مش لاقيه، بيقولك أقرب تلات تطبيقات شايفها بدل ما ينكر.'],
      ['مواعيد الصلاة على شاشتك', 'الصلاة الجاية والتاريخ الهجري تحت الاسم، محسوبين على الموبايل بالحساب المصري - من غير نت ومن غير مفتاح.'],
      ['اسأله عن الصلاة', '«مواعيد الصلاة» يقولك الجاية امتى وفاضل قد إيه، و«صلاة الفجر كام» يجاوب على دي.'],
    ],
  },
  {
    version: '1.0.11',
    items: [
      ['It hears you without internet', 'When the network is gone it now asks Android for on-device recognition instead of failing at once. If the phone has no Arabic pack, it tells you exactly where to install it.'],
    ],
    itemsAr: [
      ['بيسمعك من غير نت', 'لو النت قطع، بقى يطلب من أندرويد إنه يسمع على الجهاز بدل ما يفشل على طول. ولو الموبايل مش فيه حزمة عربي، بيقولك تنزّلها منين بالظبط.'],
    ],
  },
  {
    version: '1.0.10',
    items: [
      ['It answers in Arabic', 'The instructions it gets are written in Arabic now, and a sentence the recogniser wrote in Latin letters is treated as a misheard Arabic sentence, not as English.'],
      ['It acts instead of asking you to repeat', 'It works out the most likely meaning and does it. «افتحلي الواي فاي»، «شغللي الكشاف»، «ممكن تشغل البلوتوث»، «شوريني التطبيقات» all act on the first try.'],
      ['It knows what you mean by the device', 'Say the device on its own - الواي فاي، البلوتوث، الصوت، السطوع، البطارية، النور - and it goes straight there instead of answering like a chat.'],
    ],
    itemsAr: [
      ['بقى يرد بالعربي', 'التعليمات اللي بياخدها بقت مكتوبة بالعربي، والجملة اللي تحويل الصوت بيكتبها بحروف لاتينية بقت بتتعامل كجملة مصرية اتسمعت غلط، مش كإنجليزي.'],
      ['بينفّذ بدل ما يقولك كرر', 'بيخمّن أقرب معنى وبيعملها. «افتحلي الواي فاي»، «شغللي الكشاف»، «ممكن تشغل البلوتوث»، «شوريني التطبيقات» كلهم بيشتغلوا من أول مرة.'],
      ['فاهم الجهاز اللي تقصده', 'قول الجهاز لوحده - الواي فاي، البلوتوث، الصوت، السطوع، البطارية، النور - ويروح على طول بدل ما يرد كلام.'],
    ],
  },
  {
    version: '1.0.9',
    items: [
      ['An icon that looks like the app', 'The hooded figure with its lit microphone is on the launcher now, and it stays clear at the smallest size your phone draws.'],
      ['An opening screen worth the wait', 'The same figure, then his name under the app name, readable in one glance, and it still clears in a second and a half.'],
    ],
    itemsAr: [
      ['أيقونة على قد التطبيق', 'الشبح بعينه الحمرا والمايك اللي قدامه بقى على الشاشة الرئيسية، ولسه واضح عند أصغر حجم بيرسمه الموبايل.'],
      ['شاشة بداية تستاهل', 'نفس الصورة، وتحتها اسمك واضح من أول نظرة، ولسه بتقفل في ثانية ونص.'],
    ],
  },
  {
    version: '1.0.8',
    items: [
      ['A voice that sounds Egyptian', 'Arabic is spoken by an Egyptian neural voice now instead of the phone reading it, and it is cached so a repeated sentence costs nothing.'],
      ['It hears you sooner', 'The sentence ends after less than a second of silence, and the recogniser expects the words you actually say: app names, الكشاف, البلوتوث, طنطا.'],
      ['The weather is real', '«الجو عامل إيه في طنطا» comes from a live forecast, in one Egyptian sentence.'],
      ['It sees your apps', 'Android was hiding the installed apps from it; opening any of them works now, including by the Arabic name.'],
      ['It answers «عتريس جاهز»', 'Saying only the wake word no longer goes to the model, so it cannot invent a reply or call itself anything else.'],
    ],
    itemsAr: [
      ['صوت مصري بجد', 'العربي بقى بيتنطق بصوت مصري طبيعي بدل صوت الموبايل، والجملة بتتخزن فلو اتكررت مبتكلفش حاجة.'],
      ['بيسمعك أسرع', 'الجملة بتخلص بعد أقل من ثانية سكوت، والبرنامج بقى متوقع الكلمات اللي بتقولها فعلًا: أسماء التطبيقات، الكشاف، البلوتوث، طنطا.'],
      ['الجو حقيقي', '«الجو عامل إيه في طنطا» بقى بيتجاب من توقعات حقيقية، في جملة مصرية واحدة.'],
      ['بيشوف تطبيقاتك', 'أندرويد كان مخبّي التطبيقات المثبتة عنه؛ فتح أي تطبيق بقى شغال، وكمان باسمه العربي.'],
      ['بيرد «عتريس جاهز»', 'لما تنادي عليه بس، مبقاش بيروح للموديل، فمش هيخترع رد ولا يسمّي نفسه حاجة تانية.'],
    ],
  },
  {
    version: '1.0.7',
    items: [
      ['It opens', 'The app closed the moment it opened on a phone: the plugins were still being registered under the old package name. Fixed.'],
      ['It says why it closed', 'If it ever closes by itself, the next open shows the reason and copies the report, so it can be sent on.'],
      ['The PC speaks Arabic too', 'Every window of the PC app reads in Egyptian Arabic, and the assistant answers in it from the first launch. English is one setting away.'],
      ['Changing the look by voice', '“Humanoid mode” and “orb mode” now work in Arabic as well.'],
      ['Fixed', 'The savings-sharing dialog and the data it sent to an outside server are gone, and the project links point at this repository.'],
    ],
    itemsAr: [
      ['التطبيق بقى يفتح', 'كان بيقفل أول ما يتفتح على الموبايل لأن البلوجنات كانت لسه بتتسجّل باسم الحزمة القديمة. اتصلح.'],
      ['بيقولك قفل ليه', 'لو قفل لوحده في أي وقت، أول ما تفتحه تاني بيقولك السبب وينسخ التقرير عشان تبعته.'],
      ['الحاسوب بقى بيتكلم عربي كمان', 'كل شاشات تطبيق الحاسوب بالمصري، والمساعد بيرد بالمصري من أول تشغيل. والإنجليزي اختيار واحد بعيد.'],
      ['تغيير الشكل بالصوت', '«وضع الإنسان الآلي» و«وضع الكورة» بقوا شغالين بالعربي كمان.'],
      ['اتصلح', 'شاشة مشاركة التوفير والبيانات اللي كانت بتروح لسيرفر بره اتشالت، وروابط المشروع بقت على ريبو عتريس.'],
    ],
  },
  {
    version: '1.0.6',
    items: [
      ['Updates from inside the app', 'Ultron tells you when a new version is out and installs it when you say so. Look yourself in Settings, About and help.'],
      ['New Settings', 'Every topic has its own page. Your AI keys are under AI and keys.'],
      ['The voice you choose', 'Male or female now also applies when Ultron speaks with your phone’s own voices.'],
      ['Your language', 'Ultron answers in the language you speak, English or Hindi.'],
      ['Your own look', 'The neural orb is the default. Choose another in Settings, Look and theme, or say “humanoid mode” and “orb mode”.'],
      ['A quicker Pilot', 'It opens the app you name at once and no longer waits for a busy AI at every step. It also swipes through video feeds and does every part of a longer request.'],
      ['Fixed', 'The humanoid no longer stays black on phones short of memory, and the chat never claims it took a picture or sent a message.'],
    ],
    itemsAr: [
      ['عتريس بقى يرد بصوته بالعربي', 'قبل كده كان بيكتب عربي ومش بينطق. دلوقتي بيقرا الرد بالعربي بصوته.'],
      ['الإعدادات كلها بالمصري', 'الذكاء الاصطناعي والمفاتيح، Gemma، ربط الحاسوب، الصوت واللغة، طريقة الكلام، الشكل، والمساعدة — كلها عربي.'],
      ['أوامر مصرية أكتر', 'إعدادات البلوتوث والشاشة والبطارية والتخزين والتطبيقات والموقع والإشعارات، و«صحيني ٧ الصبح»، و«فكرني بعد ساعة…»، و«شغل أغنية اسمها…».'],
      ['اسم جديد وحزمة جديدة', 'التطبيق اسمه عتريس، وحزمته com.atrees.phone، فمش هيتعارض مع أي نسخة تانية على نفس الهاتف.'],
      ['الواجهة من اليمين للشمال', 'الشاشات بتتقلب صح في العربي، وسهم الرجوع بيشاور صح.'],
      ['تحديثات من عندنا', 'التطبيق بيدوّر على النسخ الجديدة في ريبو عتريس نفسه، ويقولك الجديد بالعربي.'],
      ['مفيش دفع ولا مفاتيح داعمين', 'كل حاجة مجانية. لو حبيت تساعد، نجمة على GitHub وبس.'],
    ],
  },
  {
    version: '1.0.4',
    items: [
      ['Pilot works inside apps', 'It taps, scrolls and writes, and asks before it posts, sends, buys or deletes.'],
      ['Answers without your PC', 'Weather, news and web search.'],
      ['Memory', 'Say “Remember that I park on level 3”. Later ask “Where did I park?”'],
      ['Timers, alarms and reminders', 'They also work when your clock app only takes alarms.'],
    ],
  },
  {
    version: '1.0.3',
    items: [['Instant commands', 'Alarms, timers, music, volume, flashlight, calls and opening apps, without an AI key.']],
  },
  {
    version: '1.0.2',
    items: [
      ['Pilot', 'Tap the crosshair and say what to do. Ultron taps and types for you.'],
      ['Safer keys', 'Your AI keys are encrypted on the phone.'],
    ],
  },
  {
    version: '1.0.1',
    items: [['Ultron on your phone', 'Talk, type or show it something with the camera. On its own, or linked to your PC.']],
  },
];

const SEEN = 'ultron.notes.seen';

/** The notes to show once after an update. A first install has nothing to compare, so it gets none. */
export function unseenNotes(version: string): Notes | null {
  const mine = version.split('-')[0];
  if (!mine || localStorage.getItem(SEEN) === mine) return null;
  const usedBefore = localStorage.getItem(SEEN) || localStorage.getItem('ultron.setup') || localStorage.getItem('ultron.settings');
  const notes = NOTES.find((n) => n.version === mine);
  if (usedBefore && notes) return notes;
  notesSeen(mine);
  return null;
}
export const notesSeen = (version: string) => localStorage.setItem(SEEN, version.split('-')[0]);
