// Every admin-managed content type. Forms are generated from the API's own request schemas
// (OpenAPI), so this file only says where a type lives, how to list it and what refers to what.

export type AdminModule =
  | 'dashboard' | 'users' | 'roles' | 'audit' | 'media' | 'sources' | 'regions' | 'translations' | 'notifications'
  | 'upasona' | 'pranayam' | 'ashtanga' | 'scripture' | 'daily_content' | 'library' | 'panjika' | 'audio'
  | 'sanskrit' | 'quiz' | 'chatbot' | 'names' | 'kids' | 'temples' | 'pandits' | 'donations' | 'membership' | 'payments' | 'funds' | 'messaging' | 'tenants' | 'events' | 'forum' | 'videos' | 'settings';

export type AdminAction = 'read' | 'write' | 'review' | 'publish' | 'delete';

export interface Resource {
  /** API path under /admin, also the console URL under /c. */
  path: string;
  title: string;
  singular: string;
  module: AdminModule;
  /** List columns (row keys); localized values show English, else Bangla. */
  columns: string[];
  /** Field → resource path for reference pickers (beyond the shared ones). */
  refs?: Record<string, string>;
  /** Short hint shown under the page title. */
  hint?: string;
}

/** Reference fields that mean the same thing everywhere. */
export const SHARED_REFS: Record<string, string> = {
  sourceId: 'sources',
  regionId: 'regions',
  regionIds: 'regions',
  textIds: 'scripture/texts',
  sessionId: 'upasona/sessions',
  textId: 'scripture/texts',
  chapterId: 'scripture/chapters',
  verseId: 'scripture/verses',
  planId: 'scripture/plans',
  courseId: 'sanskrit/courses',
  unitId: 'sanskrit/units',
  lessonId: 'sanskrit/lessons',
  testId: 'sanskrit/tests',
  albumId: 'audio/albums',
  templeId: 'temples',
  festivalId: 'panjika/festivals',
  campaignId: 'donations/campaigns',
  eventId: 'events',
  tierIds: 'membership/tiers',
  tierId: 'membership/tiers',
  roleId: 'membership/roles',
};

const r = (path: string, title: string, singular: string, module: AdminModule, columns: string[], extra: Partial<Resource> = {}): Resource => ({
  path,
  title,
  singular,
  module,
  columns,
  ...extra,
});

export const RESOURCES: Resource[] = [
  r('upasona/sessions', 'Upasona sessions', 'session', 'upasona', ['title', 'slot', 'durationSeconds', 'status', 'updatedAt']),
  r('upasona/schedules', 'Schedule entries', 'schedule entry', 'upasona', ['date', 'slot', 'time', 'regionId', 'sessionId', 'updatedAt'], { hint: 'Use the schedule manager for month views, CSV import and copy-forward.' }),
  r('upasona/alarm-tones', 'Alarm tones', 'alarm tone', 'upasona', ['name', 'durationSeconds', 'sortOrder', 'status', 'updatedAt'], {
    hint: 'People pick one of the published tones for their upasona alarm. Keep each under 30 seconds (the phone repeats it). WAV plays on both Android and iPhone; MP3 and M4A ring only on Android (iPhones fall back to their own sound).',
  }),
  r('upasona/benefit-cards', 'Benefit cards', 'benefit card', 'upasona', ['title', 'reference', 'weight', 'status', 'updatedAt']),
  r('upasona/nudge-templates', 'Nudge templates', 'nudge template', 'upasona', ['kind', 'slot', 'title', 'status', 'updatedAt']),
  r('pranayam/types', 'Pranayam types', 'pranayam type', 'pranayam', ['name', 'technique', 'warningLevel', 'sortOrder', 'status', 'updatedAt']),
  r('ashtanga/limbs', 'Ashtanga limbs', 'limb', 'ashtanga', ['name', 'limb', 'sortOrder', 'status', 'updatedAt']),
  r('ashtanga/items', 'Yama and niyama items', 'item', 'ashtanga', ['name', 'limb', 'key', 'sortOrder', 'status']),
  r('ashtanga/prompts', 'Reflection prompts', 'prompt', 'ashtanga', ['text', 'limb', 'status', 'updatedAt']),

  r('scripture/texts', 'Texts', 'text', 'scripture', ['title', 'kind', 'tradition', 'sortOrder', 'status']),
  r('scripture/chapters', 'Chapters', 'chapter', 'scripture', ['textId', 'number', 'title', 'updatedAt']),
  r('scripture/verses', 'Verses', 'verse', 'scripture', ['textId', 'chapter', 'number', 'translation', 'status']),
  r('scripture/commentaries', 'Commentaries', 'commentary', 'scripture', ['verseId', 'author', 'tradition', 'status']),
  r('scripture/plans', 'Reading plans', 'reading plan', 'scripture', ['title', 'days', 'isCustom', 'status', 'updatedAt']),
  r('daily/mantras', 'Daily mantras', 'mantra', 'daily_content', ['title', 'slot', 'sanskrit', 'scheduledDate', 'status'], {
    hint: 'Slot "morning" is the mantra of the day (home screen and the morning push); "night" is the bedtime (shayan) mantra pushed at night. Give each a title and its meaning (ortho).',
  }),
  r('conduct/items', 'Daily tracker items', 'tracker item', 'daily_content', ['name', 'key', 'groupName', 'timeOfDay', 'sortOrder', 'active'], {
    hint: 'The columns of the daily conduct tracker (dainik jibonachoron) people tick each day. Keep the key fixed once in use; switch an item off instead of deleting it.',
  }),
  r('daily/motivation', 'Motivational content', 'item', 'daily_content', ['kind', 'body', 'author', 'scheduledDate', 'status']),
  r('library/categories', 'Library categories', 'category', 'library', ['name', 'slug', 'sortOrder']),
  r('library/books', 'Books', 'book', 'library', ['title', 'author', 'language', 'license', 'status'], { refs: { categoryId: 'library/categories' } }),
  r('sanskrit/courses', 'Courses', 'course', 'sanskrit', ['title', 'subject', 'level', 'sortOrder', 'status'], { hint: 'Subject "hindi" puts a course under Hindi lessons in the app; "sanskrit" under Sanskrit.' }),
  r('sanskrit/units', 'Units', 'unit', 'sanskrit', ['courseId', 'title', 'position']),
  r('sanskrit/lessons', 'Lessons', 'lesson', 'sanskrit', ['title', 'unitId', 'position', 'xp', 'status']),
  r('sanskrit/exercises', 'Exercises', 'exercise', 'sanskrit', ['type', 'prompt', 'lessonId', 'testId', 'position']),
  r('sanskrit/tests', 'Level tests', 'test', 'sanskrit', ['title', 'level', 'passingScore', 'certificate', 'status']),
  r('sanskrit/words', 'Word of the day', 'word', 'sanskrit', ['devanagari', 'transliteration', 'meaning', 'scheduledDate', 'status']),

  r('panjika/festivals', 'Festivals', 'festival', 'panjika', ['name', 'kind', 'tradition', 'status']),
  r('panjika/festival-dates', 'Festival dates', 'festival date', 'panjika', ['festivalId', 'regionId', 'date', 'endDate']),
  r('audio/albums', 'Albums', 'album', 'audio', ['title', 'artist', 'tradition', 'status']),
  r('audio/tracks', 'Tracks', 'track', 'audio', ['title', 'artist', 'albumId', 'durationSeconds', 'status']),
  r('videos', 'Videos', 'video', 'videos', ['title', 'category', 'provider', 'durationSeconds', 'status', 'updatedAt'], {
    hint: 'Upload a file (provider "upload" with a video key) or link a YouTube, Vimeo or direct HTTPS video URL. Category "sadhay class" lists a video under the sadhay class recordings.',
  }),

  r('quiz/categories', 'Quiz categories', 'category', 'quiz', ['name', 'slug', 'sortOrder']),
  r('quiz/questions', 'Question bank', 'question', 'quiz', ['question', 'difficulty', 'type', 'categoryId', 'status'], { refs: { categoryId: 'quiz/categories' } }),
  r('quiz/quizzes', 'Quizzes', 'quiz', 'quiz', ['title', 'kind', 'scheduledDate', 'questionCount', 'status'], { refs: { categoryId: 'quiz/categories', questionIds: 'quiz/questions' } }),
  r('badges', 'Badges', 'badge', 'quiz', ['name', 'slug', 'rule', 'status']),
  r('names', 'Baby names', 'name', 'names', ['latin', 'bengali', 'gender', 'origin', 'meaning', 'status']),
  r('kids/stories', 'Kids stories', 'story', 'kids', ['title', 'ageMin', 'ageMax', 'readingMinutes', 'status']),

  r('chatbot/sites', 'Approved sites', 'site', 'chatbot', ['name', 'baseUrl', 'enabled', 'recrawlDays', 'lastCrawledAt'], { hint: 'Only these sites are crawled, and only where their robots.txt allows it.' }),
  r('chatbot/blocklist', 'Topic blocklist', 'blocklist entry', 'chatbot', ['pattern', 'kind', 'reason', 'enabled']),

  r('temples', 'Temples', 'temple', 'temples', ['name', 'city', 'country', 'verified', 'status']),
  r('pandits', 'Pandits', 'pandit', 'pandits', ['name', 'city', 'country', 'verified', 'acceptingBookings', 'status']),
  r('donations/campaigns', 'Donation campaigns', 'campaign', 'donations', ['title', 'beneficiary', 'currency', 'goalAmount', 'status']),
  r('donations/appeals', 'Donation appeals', 'appeal', 'donations', ['title', 'audience', 'status', 'scheduledAt', 'sentAt', 'recipients'], {
    hint: 'Ask for donations with the context (why, for what, by when). Saved appeals are sent as a push notification to everyone, all members, or chosen membership types.',
  }),
  r('membership/tiers', 'Membership types', 'membership type', 'membership', ['name', 'code', 'monthlyFee', 'uniformFee', 'openForApplication', 'active', 'sortOrder'], {
    hint: 'Kinds of membership: Sangothonik, Onushari, Sodosso... Monthly fee is in paisa: 20000 = ৳200. "Uniform fee" = everyone of the type pays this fee (changing it changes all their dues from this month); off = the fee is set per member when you add them. Turn off "open for application" for types the committee gives.',
  }),
  r('membership/roles', 'Member roles', 'member role', 'membership', ['name', 'code', 'active', 'sortOrder'], { hint: 'Positions members hold (president, secretary, treasurer, volunteer...). Assign them on a member’s page.' }),
  r('messaging/templates', 'Message templates', 'message template', 'messaging', ['name', 'channel', 'body', 'active', 'sortOrder'], {
    hint: 'Saved texts for SMS and WhatsApp. Placeholders: {name}, {memberNo}, {owed}, {months}, {org}.',
  }),
  r('events', 'Events', 'event', 'events', ['title', 'kind', 'startsAt', 'recurrence', 'regionId', 'cancelledAt', 'status'], {
    hint: 'Sadhay: set the time, place and division (region); everyone in that division gets a push the day before and 1 hour before. Weekly or monthly repeats it. Onusthan: add the timeline, poster and contribution, then open the event to invite people, confirm contributions and post updates.',
  }),
  r('forum/categories', 'Forum categories', 'category', 'forum', ['name', 'slug', 'locked', 'sortOrder']),
  r('forum/moderation-terms', 'Moderation terms', 'term', 'forum', ['pattern', 'kind', 'category', 'action', 'enabled']),

  r('notifications/campaigns', 'Notification campaigns', 'campaign', 'notifications', ['name', 'category', 'status', 'scheduledAt', 'sentAt']),
  r('sources', 'Sources', 'source', 'sources', ['name', 'license', 'tradition', 'url']),
  r('regions', 'Regions', 'region', 'regions', ['name', 'code', 'country', 'timezone', 'isDefault', 'active']),
];

export const resourceByPath = (path: string) => RESOURCES.find((x) => x.path === path);

export interface NavItem {
  label: string;
  href: string;
  module: AdminModule;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

const c = (path: string, label?: string): NavItem => {
  const res = resourceByPath(path)!;
  return { label: label ?? res.title, href: `/c/${path}`, module: res.module };
};

export const NAV: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', href: '/', module: 'dashboard' },
      { label: 'Review queue', href: '/review', module: 'dashboard' },
    ],
  },
  {
    label: 'Songothon',
    items: [
      { label: 'Member activity', href: '/songothon', module: 'membership' },
      { label: 'Members', href: '/membership', module: 'membership' },
      { label: 'Member tags', href: '/songothon/tags', module: 'membership' },
      { label: 'Committees', href: '/songothon/committees', module: 'membership' },
      { label: 'Purohits', href: '/songothon/purohits', module: 'membership' },
      { label: 'Dues payments', href: '/membership/payments', module: 'payments' },
      { label: 'Monthly dues sheet', href: '/membership/sheet', module: 'membership' },
      c('membership/tiers'),
      c('membership/roles'),
      { label: 'Membership and premium settings', href: '/membership/settings', module: 'settings' },
      c('events'),
      { label: 'Attendance', href: '/songothon/attendance', module: 'events' },
      { label: 'Donations', href: '/donations', module: 'payments' },
      { label: 'Donation accounts', href: '/donations/settings', module: 'settings' },
      c('donations/campaigns'),
      c('donations/appeals'),
      { label: 'Fund and costs', href: '/funds', module: 'funds' },
      { label: 'Cash book', href: '/funds/entries', module: 'funds' },
      { label: 'Programme accounts', href: '/funds/programs', module: 'funds' },
      { label: 'Charity collections', href: '/funds/campaigns', module: 'funds' },
      { label: 'Songothon and powered-by', href: '/sangathan', module: 'settings' },
      { label: 'Message people', href: '/messaging', module: 'messaging' },
      c('messaging/templates'),
      { label: 'Message log', href: '/messaging/log', module: 'messaging' },
    ],
  },
  {
    label: 'Daily practice',
    items: [
      { label: 'Schedule manager', href: '/upasona/schedule', module: 'upasona' },
      c('upasona/sessions'),
      c('upasona/alarm-tones'),
      c('upasona/benefit-cards'),
      c('upasona/nudge-templates'),
      c('pranayam/types'),
      c('ashtanga/limbs'),
      c('ashtanga/items'),
      c('ashtanga/prompts'),
    ],
  },
  {
    label: 'Study',
    items: [
      c('scripture/texts'),
      c('scripture/verses'),
      c('scripture/commentaries'),
      c('scripture/plans'),
      { label: 'Scripture import', href: '/scripture/import', module: 'scripture' },
      { label: 'Course builder', href: '/sanskrit/builder', module: 'sanskrit' },
      c('sanskrit/courses'),
      c('sanskrit/tests'),
      c('sanskrit/words'),
      { label: 'Daily queue', href: '/daily/queue', module: 'daily_content' },
      c('daily/mantras'),
      c('conduct/items'),
      c('daily/motivation'),
      c('library/books'),
      c('library/categories'),
    ],
  },
  {
    label: 'Calendar and media',
    items: [
      { label: 'Panjika days', href: '/panjika/days', module: 'panjika' },
      c('panjika/festivals'),
      c('panjika/festival-dates'),
      c('audio/albums'),
      c('audio/tracks'),
      c('videos'),
    ],
  },
  {
    label: 'Learning and family',
    items: [
      { label: 'Quiz schedule', href: '/quiz/schedule', module: 'quiz' },
      c('quiz/questions'),
      c('quiz/quizzes'),
      c('quiz/categories'),
      c('badges'),
      c('names'),
      c('kids/stories'),
    ],
  },
  {
    label: 'Assistant',
    items: [
      { label: 'Answer log', href: '/chatbot/log', module: 'chatbot' },
      { label: 'Indexed documents', href: '/chatbot/documents', module: 'chatbot' },
      { label: 'Try a question', href: '/chatbot/preview', module: 'chatbot' },
      c('chatbot/sites'),
      c('chatbot/blocklist'),
    ],
  },
  {
    label: 'Community',
    items: [
      c('temples'),
      { label: 'Temple submissions', href: '/temples/submissions', module: 'temples' },
      c('pandits'),
      { label: 'Pandit bookings', href: '/pandits/bookings', module: 'pandits' },
      { label: 'Pandit reviews', href: '/pandits/reviews', module: 'pandits' },
      { label: 'Forum queue', href: '/forum/queue', module: 'forum' },
      { label: 'Forum reports', href: '/forum/reports', module: 'forum' },
      { label: 'Forum bans', href: '/forum/bans', module: 'forum' },
      c('forum/categories'),
      c('forum/moderation-terms'),
    ],
  },
  {
    label: 'Organisations',
    items: [
      { label: 'Organisations', href: '/tenants', module: 'tenants' },
      { label: 'New organisation', href: '/tenants/new', module: 'tenants' },
    ],
  },
  {
    label: 'Platform',
    items: [
      c('notifications/campaigns'),
      { label: 'Delivery log', href: '/notifications/log', module: 'notifications' },
      { label: 'Users', href: '/users', module: 'users' },
      { label: 'Roles and permissions', href: '/roles', module: 'roles' },
      { label: 'Media library', href: '/media', module: 'media' },
      { label: 'Translations', href: '/translations', module: 'translations' },
      c('sources'),
      c('regions'),
      { label: 'Audit log', href: '/audit', module: 'audit' },
      { label: 'Settings', href: '/settings', module: 'settings' },
    ],
  },
];
