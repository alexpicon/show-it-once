/** The one place that turns a reason into words a person can hear. Raw Chrome or exception text never reaches the user. */
export const PAGE_DID_NOT_LOAD = "The page didn't load. Check the internet, then try again.";
export const TAB_CLOSED = 'The tab was closed.';
export const WENT_WRONG = 'Something went wrong on the page.';

// our own sentences: the checks, the engine and the worker already speak plainly
const OURS = /^(I can't |I could not |I have no |I am |This step |This job |A job is |An earlier step |Open a website|Give the job|Nothing is |No steps |Stopped\.|The page still |.+ didn't finish\b)/;
const LOAD = /error page|ERR_[A-Z_]+|net::|failed to load|did not finish loading|didn't load|Frame with ID/i;
const TAB = /\bNo tab with id\b|tab was closed|Tabs cannot be edited|Receiving end does not exist|Could not establish connection|The message port closed|Cannot access .*tab|tab .*(closed|removed)/i;

export function plainReason(raw: unknown): string {
  const text = (raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '').trim();
  if (text === '') return WENT_WRONG;
  if (text === PAGE_DID_NOT_LOAD || text === TAB_CLOSED || text === WENT_WRONG) return text;
  if (LOAD.test(text)) return PAGE_DID_NOT_LOAD;
  if (TAB.test(text)) return TAB_CLOSED;
  return OURS.test(text) ? text : WENT_WRONG;
}

/** Plain words for the user; the raw text only goes to the console. */
export function plainLogged(raw: unknown): string {
  const text = raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '';
  const plain = plainReason(raw);
  if (plain !== text) console.warn('[Show It Once] raw reason:', text || raw);
  return plain;
}
