import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();
crons.hourly('delete what is older than a day', { minuteUTC: 7 }, internal.cleaning.sweep, {});
crons.hourly('delete uploads that nobody used', { minuteUTC: 17 }, internal.cleaning.strays, {});
crons.hourly('close forgotten workshops', { minuteUTC: 37 }, internal.workshops.tidy, {});
export default crons;
