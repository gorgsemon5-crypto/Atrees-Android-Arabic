/**
 * "Stop talking." Said in any of the languages this app hears, with or without the
 * name before or after it. An Egyptian says بس or كفاية or استنى, and recognition
 * writes those in Arabic letters, so the Arabic words belong here as much as the
 * English ones.
 */
export const STOP_WORDS =
  /^\s*(ok(ay)?\s+)?((ultron|عتريس|يا عتريس)\s+)?(stop|wait|hold on|enough|shut up|quiet|ruko|bas|chup|بس|كفاية|كفايه|استنى|استني|قف|أوقف|اوقف|اسكت|بلاش|اهدى|أهدى)(?![\p{L}\p{N}])[\s.!,،]*(ultron|عتريس|يا عتريس|please)?[\s.!]*$/iu;

export const isStopWord = (said: string): boolean => STOP_WORDS.test(said);
