// Google with its date filter, through Apify.
import { google } from '../apify.mjs';
import { config } from '../lib.mjs';

// Single postings only, not company job lists.
const POSTING = /greenhouse\.io\/[^/]+\/jobs\/\d+|jobs\.(eu\.)?lever\.co\/[^/]+\/[\w-]{20,}|jobs\.ashbyhq\.com\/[^/]+\/[\w-]{20,}|apply\.workable\.com\/([^/]+\/)?j\/\w+|myworkdayjobs\.com\/.*\/job\/|jobs\.smartrecruiters\.com\/[^/]+\/\d{6,}|\.icims\.com\/jobs\/\d+\/|jobs\.jobvite\.com\/([^/]+\/)+job\/\w+|\.recruitee\.com\/(\w\w\/)?o\/[^/]+|\.applytojob\.com\/apply\/\w{6,}|linkedin\.com\/jobs\/view\//;
/** Google sometimes lists the apply page of a Workday job. The job page is one step up. */
export const clean = url => /myworkdayjobs\.com/.test(url) ? url.replace(/\/apply(\/.*)?$/, '') : url;
export const isPosting = url => POSTING.test(url);

export async function collect() {
  return (await google(config.apify.googleSearches, config.apify.googleDateRange)).filter(r => isPosting(r.url)).map(r => ({ url: clean(r.url) }));
}
