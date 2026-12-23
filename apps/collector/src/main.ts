import { collect } from './collect.ts';

const [file, login] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
if (!login || !file || !token) {
  throw new Error('Usage: GITHUB_TOKEN=<token> npm run collect -- <GitHub user>');
}

await collect(login, token, file);
