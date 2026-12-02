import {UILanguage} from '../types/editor';

export interface UIStrings {
  navEditor: string;
  navStyling: string;
  navGuide: string;
  navSample: string;
  exportVideo: string;
  uploadVideo: string;
  replaceVideo: string;
  trySample: string;
  dropHeadline: string;
  dropSubtext: string;
  supportedFormats: string;
  previewEdited: string;
  previewSource: string;
  sourceDuration: string;
  editedDuration: string;
  splitHere: string;
  setIn: string;
  setOut: string;
  addClip: string;
  segmentsTitle: string;
  noSegments: string;
  quickPresets: string;
  presetNormal: string;
  presetSlow: string;
  presetRepeat2x: string;
  presetSlowRepeat: string;
  presetListeningOnly: string;
  presetListenReveal: string;
  trimRange: string;
  startLabel: string;
  endLabel: string;
  useCurrent: string;
  playbackSpeed: string;
  repeatCount: string;
  slowOnRepeat: string;
  subtitleRule: string;
  subShow: string;
  subHide: string;
  subHideThenShow: string;
  subShowThenHide: string;
  thaiScriptLabel: string;
  thaiScriptPlaceholder: string;
  romanLabel: string;
  romanPlaceholder: string;
  meaningLabel: string;
  meaningPlaceholder: string;
  duplicate: string;
  deleteClip: string;
  moveUp: string;
  moveDown: string;
  playClip: string;
  listeningCue: string;
  slowCue: string;
  repeatCue: string;
  stylingTitle: string;
  stylingSubtitle: string;
  aspectRatioLabel: string;
  positionLabel: string;
  styleLabel: string;
  sizeLabel: string;
  visibleLinesLabel: string;
  showCueLabel: string;
  tiktokPresetBtn: string;
  tiktokSafeHint: string;
  posBottom: string;
  posCenterLow: string;
  posTop: string;
  exportTitle: string;
  exportSubtitle: string;
  startExport: string;
  downloadSrt: string;
  cancel: string;
  close: string;
  exportDone: string;
  downloadAgain: string;
  guideTitle: string;
  guideIntro: string;
  guideSteps: Array<{title: string; body: string}>;
  autoSubtitleVideo: string;
  transcribingVideo: string;
  transcribeClip: string;
  translateThai: string;
  translating: string;
  noSpeechDetected: string;
  uploadForVoiceHint: string;
  aiEditTitle: string;
  aiEditWordBreakdown: string;
  aiEditPlaceholder: string;
  aiEditRun: string;
  aiEditing: string;
  undoAiEdit: string;
  providerOpenRouter: string;
  providerGemini: string;
  providerMissing: string;
}

export const TRANSLATIONS: Record<UILanguage, UIStrings> = {
  my: {
    navEditor: 'တည်းဖြတ်ရန်',
    navStyling: 'စာတန်းပုံစံ',
    navGuide: 'အသုံးပြုနည်း',
    navSample: 'နမူနာဖွင့်ရန်',
    exportVideo: 'Video ထုတ်ယူမည်',
    uploadVideo: 'Video တင်မည်',
    replaceVideo: 'Video ပြောင်းမည်',
    trySample: 'နမူနာ Lesson စမ်းကြည့်မည်',
    dropHeadline: 'ထိုင်းစာသင် Video ဖိုင်ကို ဤနေရာသို့ ဆွဲထည့်ပါ',
    dropSubtext:
      'MP4, MOV, WebM ဖိုင်များကို တင်ပြီး အနှေးပြုလုပ်ခြင်း၊ ၂ ခါပြန်ပြခြင်းနှင့် စာတန်းအဖွင့်/အပိတ်များကို အလွယ်တကူ ပြင်ဆင်နိုင်ပါသည်။',
    supportedFormats: 'MP4 · MOV · WebM · Browser ထဲတွင်သာ လုပ်ဆောင်သည်',
    previewEdited: 'ပြင်ပြီးသား ကြည့်မည်',
    previewSource: 'မူရင်း Video ကြည့်မည်',
    sourceDuration: 'မူရင်း',
    editedDuration: 'ပြင်ပြီး',
    splitHere: 'ဤနေရာမှ ဖြတ်မည်',
    setIn: 'အစမှတ်',
    setOut: 'အဆုံးမှတ်',
    addClip: 'အပိုင်းသစ်ထည့်',
    segmentsTitle: 'သင်ခန်းစာ အပိုင်းများ',
    noSegments: 'အပိုင်းများ မရှိသေးပါ။ Video မှ အပိုင်းသစ် ထည့်ပါ။',
    quickPresets: 'အမြန်ပုံစံ ရွေးရန်',
    presetNormal: 'ပုံမှန် (1x)',
    presetSlow: 'အနှေး (0.7x)',
    presetRepeat2x: '၂ ခါ ပြန်ပြ',
    presetSlowRepeat: '၁x ပြီး ၀.၇x နှေး',
    presetListeningOnly: 'စာမပါ (Listening)',
    presetListenReveal: 'စာမပါ → စာပြ',
    trimRange: 'အချိန်အပိုင်းအခြား',
    startLabel: 'အစ',
    endLabel: 'အဆုံး',
    useCurrent: 'လက်ရှိအချိန်ယူ',
    playbackSpeed: 'အမြန်နှုန်း',
    repeatCount: 'ပြန်ပြမည့်အကြိမ်',
    slowOnRepeat: 'ဒုတိယအကြိမ်တွင် 0.7x နှေးမည်',
    subtitleRule: 'စာတန်းပြသမှု',
    subShow: 'စာတန်းပြမည်',
    subHide: 'စာတန်းပိတ် (Listening)',
    subHideThenShow: 'ပထမအကြိမ် စာမပါ → နောက်စာပြ',
    subShowThenHide: 'ပထမအကြိမ် စာပြ → နောက်စာမပါ',
    thaiScriptLabel: 'ထိုင်းစာ (ထည့်လိုမှသာ)',
    thaiScriptPlaceholder: 'ဥပမာ - สวัสดีครับ',
    romanLabel: 'မြန်မာလို ထိုင်းအသံထွက်',
    romanPlaceholder: 'ဥပမာ - စ-ဝပ်-ဒီ ခရပ်',
    meaningLabel: 'မြန်မာအဓိပ္ပာယ်',
    meaningPlaceholder: 'ဥပမာ - မင်္ဂလာပါ ခင်ဗျာ',
    duplicate: 'ပွားမည်',
    deleteClip: 'ဖျက်မည်',
    moveUp: 'အပေါ်သို့',
    moveDown: 'အောက်သို့',
    playClip: 'ဤအပိုင်းဖွင့်',
    listeningCue: 'Listening Only',
    slowCue: 'Slow',
    repeatCue: 'Repeat',
    stylingTitle: 'စာတန်းနှင့် မျက်နှာပြင် အချိုး',
    stylingSubtitle: 'TikTok, Reels, YouTube အတွက် မျက်နှာပြင်အချိုးနှင့် စာတန်းပုံစံကို ချိန်ညှိပါ။',
    aspectRatioLabel: 'Video အချိုး',
    positionLabel: 'စာတန်းနေရာ',
    styleLabel: 'စာတန်းဒီဇိုင်း',
    sizeLabel: 'စာလုံးအရွယ်',
    visibleLinesLabel: 'ပြသမည့် စာကြောင်းများ',
    showCueLabel: 'Slow / Listening အညွှန်းလေး ပြမည်',
    tiktokPresetBtn: 'TikTok 9:16 အလိုအလျောက်ချိန်',
    tiktokSafeHint:
      'TikTok အောက်ခြေစာသားနှင့် ညာဘက်ခလုတ်များ မဖုံးစေရန် Safe Zone အတွင်း ချိန်ညှိပေးထားပါသည်။',
    posBottom: 'အောက်ခြေ',
    posCenterLow: 'Safe Zone (အလယ်အောက်)',
    posTop: 'အပေါ်',
    exportTitle: 'ပြင်ဆင်ပြီး Video ထုတ်ယူရန်',
    exportSubtitle: 'အနှေး၊ ပြန်ကျော့နှင့် စာတန်းများ ပါဝင်သော Video ဖိုင်အဖြစ် ထုတ်ယူပါမည်။',
    startExport: 'Video စတင်ထုတ်မည်',
    downloadSrt: 'SRT စာတန်းဖိုင် ယူမည်',
    cancel: 'မလုပ်တော့ပါ',
    close: 'ပိတ်မည်',
    exportDone: 'Video ထုတ်ယူခြင်း ပြီးဆုံးပါပြီ။',
    downloadAgain: 'ထပ်မံ Download လုပ်မည်',
    guideTitle: 'ထိုင်းစာသင် Video ပြုလုပ်နည်း (အဆင့် ၄ ဆင့်)',
    guideIntro: 'သင်ပြောထားသော ထိုင်းစကားပြော Video ကို မိနစ်ပိုင်းအတွင်း သင်ခန်းစာ Video အဖြစ် ပြောင်းလဲနည်း။',
    guideSteps: [
      {
        title: '၁။ ထိုင်းလို ပြောထားသော Video ကို တင်ပါ',
        body: 'သင့်ဖုန်း သို့မဟုတ် ကွန်ပျူတာမှ MP4/MOV/WebM ဖိုင်ကို ဆွဲထည့်ပါ။ Browser ထဲတွင်ပင် တိုက်ရိုက် အလုပ်လုပ်ပါသည်။',
      },
      {
        title: '၂။ စကားသံမှ စာတန်း အလိုအလျောက်ထိုးပါ (သို့) ဖြတ်ပိုင်းပါ',
        body: '"Video မှ စာတန်းထုတ်" ကိုနှိပ်လျှင် ထိုင်းစာ၊ ထိုင်းအသံထွက်နှင့် မြန်မာအဓိပ္ပာယ်တို့ကို အလိုအလျောက် အပိုင်းလိုက် ခွဲပေးပါမည်။',
      },
      {
        title: '၃။ အနှေး၊ ၂ ခါပြန်ပြ နှင့် Listening ပုံစံ ရွေးပါ',
        body: 'အပိုင်းတစ်ခုချင်းစီတွင် "အနှေး (0.7x)"၊ "၂ ခါ ပြန်ပြ"၊ "စာမပါ → စာပြ" စသည့် ခလုတ်များကို တစ်ချက်နှိပ်ရုံဖြင့် ပြောင်းနိုင်ပါသည်။',
      },
      {
        title: '၄။ Video ဖိုင်အဖြစ် ထုတ်ယူပါ',
        body: 'ညာဘက်အပေါ်ရှိ "Video ထုတ်ယူမည်" ကို နှိပ်ပြီး စာတန်းနှင့် အသံအနှေးများ ပါဝင်သော Video ကို Download ရယူပါ။',
      },
    ],
    autoSubtitleVideo: 'Video မှ စာတန်းအလိုအလျောက်ထုတ်မည်',
    transcribingVideo: 'Video ထဲမှ ထိုင်းစကားကို စာတန်းနှင့် အဓိပ္ပာယ် ဖော်နေသည်...',
    transcribeClip: 'ဤအပိုင်း စာတန်းဖော်မည်',
    translateThai: 'အသံထွက်နှင့် မြန်မာအဓိပ္ပာယ် ဖော်မည်',
    translating: 'ဖော်နေသည်...',
    noSpeechDetected: 'Video ထဲတွင် ထိုင်းစကားသံ မတွေ့ရှိပါ။',
    uploadForVoiceHint: 'ကိုယ်ပိုင် Video ဖိုင်တင်မှသာ အသံမှ အလိုအလျောက် စာတန်းထိုးနိုင်ပါမည်။',
    aiEditTitle: 'AI ဖြင့် သင်ခန်းစာ Edit လုပ်မည်',
    aiEditWordBreakdown: 'Template အတိုင်း Edit မည် (1x စာမပါ → 0.6x စာမပါ → 0.3x စာပြ)',
    aiEditPlaceholder: 'ဥပမာ - ခက်တဲ့စကားလုံးတွေကို 0.3x အရမ်းနှေးပြပေး၊ ရိုးရှင်းတဲ့စကားတွေကို တစ်ခေါက်တည်းပြ...',
    aiEditRun: 'AI ဖြင့် Edit မည်',
    aiEditing: 'စကားစုတစ်ခုချင်းစီကို 1x (စာမပါ) → 0.6x (စာမပါ) → 0.3x (အသံထွက်နှင့် အဓိပ္ပာယ်) အဖြစ် Edit နေသည်...',
    undoAiEdit: 'နောက်ပြန်ဆုတ်မည်',
    providerOpenRouter: 'OpenRouter ချိတ်ဆက်ထားသည်',
    providerGemini: 'Gemini ချိတ်ဆက်ထားသည်',
    providerMissing: 'AI သုံးရန် Settings > Secrets တွင် OPENROUTER_API_KEY ထည့်ပါ။',
  },
  en: {
    navEditor: 'Timeline Studio',
    navStyling: 'Subtitle Style',
    navGuide: 'Quick Guide',
    navSample: 'Load Sample',
    exportVideo: 'Export Video',
    uploadVideo: 'Upload Video',
    replaceVideo: 'Change Video',
    trySample: 'Try Sample Lesson',
    dropHeadline: 'Drop your Thai teaching video here',
    dropSubtext:
      'Upload an MP4, MOV, or WebM recording. Slow down tricky phrases, repeat clips twice, and toggle listening-only passes without subtitles.',
    supportedFormats: 'MP4 · MOV · WebM · Processed locally in browser',
    previewEdited: 'Edited Lesson',
    previewSource: 'Source Video',
    sourceDuration: 'Source',
    editedDuration: 'Edited',
    splitHere: 'Split Here',
    setIn: 'Set In',
    setOut: 'Set Out',
    addClip: 'Add Clip',
    segmentsTitle: 'Lesson Segments',
    noSegments: 'No segments yet. Add a clip or split your video.',
    quickPresets: 'One-Click Teaching Presets',
    presetNormal: 'Normal (1x)',
    presetSlow: 'Slow (0.7x)',
    presetRepeat2x: 'Repeat 2x',
    presetSlowRepeat: '1x then 0.7x Slow',
    presetListeningOnly: 'Listening Only',
    presetListenReveal: 'Listen → Reveal',
    trimRange: 'Clip Timing',
    startLabel: 'Start',
    endLabel: 'End',
    useCurrent: 'Use Playhead',
    playbackSpeed: 'Speed',
    repeatCount: 'Repeat',
    slowOnRepeat: 'Slow down to 0.7x on repeat',
    subtitleRule: 'Subtitle Visibility',
    subShow: 'Show Subtitles',
    subHide: 'Hide (Listening Only)',
    subHideThenShow: '1st Listening → 2nd Subtitles',
    subShowThenHide: '1st Subtitles → 2nd Listening',
    thaiScriptLabel: 'Thai Script (Optional)',
    thaiScriptPlaceholder: 'e.g. สวัสดีครับ',
    romanLabel: 'Thai Pronunciation (in Burmese)',
    romanPlaceholder: 'e.g. စ-ဝပ်-ဒီ ခရပ်',
    meaningLabel: 'Burmese Meaning',
    meaningPlaceholder: 'e.g. မင်္ဂလာပါ ခင်ဗျာ',
    duplicate: 'Duplicate',
    deleteClip: 'Delete',
    moveUp: 'Move Up',
    moveDown: 'Move Down',
    playClip: 'Play Segment',
    listeningCue: 'Listening Only',
    slowCue: 'Slow',
    repeatCue: 'Repeat',
    stylingTitle: 'Subtitle & Frame Settings',
    stylingSubtitle: 'Adjust video aspect ratio and subtitle appearance for YouTube, TikTok, or Reels.',
    aspectRatioLabel: 'Frame Aspect Ratio',
    positionLabel: 'Subtitle Position',
    styleLabel: 'Subtitle Style',
    sizeLabel: 'Text Size',
    visibleLinesLabel: 'Visible Subtitle Lines',
    showCueLabel: 'Show subtle Slow / Listening cue badge',
    tiktokPresetBtn: 'TikTok 9:16 Safe Preset',
    tiktokSafeHint:
      'Subtitles are framed inside the TikTok safe zone so bottom captions and right-side icons never cover text.',
    posBottom: 'Bottom',
    posCenterLow: 'Safe Zone (Mid-Low)',
    posTop: 'Top',
    exportTitle: 'Export Edited Lesson',
    exportSubtitle: 'Renders your edited sequence with slowed audio, repeats, and burned-in subtitles.',
    startExport: 'Start Rendering Video',
    downloadSrt: 'Download .SRT Subtitles',
    cancel: 'Cancel',
    close: 'Close',
    exportDone: 'Your edited lesson video is ready.',
    downloadAgain: 'Download Video Again',
    guideTitle: 'How to Edit a Thai Lesson in 4 Steps',
    guideIntro: 'Turn any raw spoken Thai recording into a structured teaching video in minutes.',
    guideSteps: [
      {
        title: '1. Upload your Thai video',
        body: 'Drop any MP4, MOV, or WebM video from your phone or computer. Everything stays private in your browser.',
      },
      {
        title: '2. Auto-subtitle or split phrases',
        body: 'Click "Auto-Subtitle Video" to detect Thai speech and generate Thai script, pronunciation, and Burmese meaning automatically.',
      },
      {
        title: '3. Apply teaching presets',
        body: 'Make tricky words 0.7x slow, repeat them 2x, or select "Listen → Reveal" so learners hear Thai before seeing text.',
      },
      {
        title: '4. Export your finished video',
        body: 'Click "Export Video" in the top bar to render and download the final video with audio and burned-in subtitles.',
      },
    ],
    autoSubtitleVideo: 'Auto-Subtitle Video',
    transcribingVideo: 'Listening to Thai speech and generating pronunciation + Burmese meaning...',
    transcribeClip: 'Transcribe Clip',
    translateThai: 'Get Pronunciation & Burmese',
    translating: 'Generating...',
    noSpeechDetected: 'No clear Thai speech detected in this video.',
    uploadForVoiceHint: 'Upload a video file first to transcribe spoken audio automatically.',
    aiEditTitle: 'AI Lesson Editor',
    aiEditWordBreakdown: 'Apply Phrase Template (1x Listen → 0.6x Listen → 0.3x Reveal)',
    aiEditPlaceholder: 'e.g. Play original first, then 0.6x slow, then 0.3x very slow...',
    aiEditRun: 'Apply AI Edit',
    aiEditing: 'Building 1x Listen → 0.6x Listen → 0.3x Reveal for each phrase...',
    undoAiEdit: 'Undo Edit',
    providerOpenRouter: 'OpenRouter connected',
    providerGemini: 'Gemini connected',
    providerMissing: 'Add OPENROUTER_API_KEY in Settings > Secrets to enable AI.',
  },
};
