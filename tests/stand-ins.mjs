// Stand-ins for Next.js and email in tests. `calls` records what was asked.
export const calls = { pages: [], tags: [], redirects: [], mails: [], cookies: {}, headers: {}, refuseMail: undefined };

export function resetCalls() {
  calls.pages = [];
  calls.tags = [];
  calls.redirects = [];
  calls.mails = [];
  calls.cookies = {};
  calls.headers = {};
  calls.refuseMail = undefined;
}

// next/cache
export const revalidatePath = (path, type) =>
  calls.pages.push(type ? `${path} (${type})` : path);
export const updateTag = (tag) => calls.tags.push(tag);
export const cacheTag = () => {};
export const cacheLife = () => {};

// next/navigation
export function redirect(path) {
  calls.redirects.push(path);
  throw new Error("NEXT_REDIRECT");
}

// next/headers
export const cookies = async () => ({
  getAll: () =>
    Object.entries(calls.cookies).map(([name, value]) => ({ name, value })),
  get: (name) =>
    name in calls.cookies ? { name, value: calls.cookies[name] } : undefined,
  set: (name, value) => {
    calls.cookies[name] = value;
  },
  delete: (name) => {
    delete calls.cookies[name];
  },
});
export const headers = async () => new Headers(calls.headers);

// nodemailer
const nodemailer = {
  createTransport: () => ({
    sendMail: async (mail) => {
      const problem = calls.refuseMail?.(mail);
      if (problem) throw problem;
      calls.mails.push(mail);
    },
  }),
};
export default nodemailer;
