import { collect } from './collect.ts';

const [login, file] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
if (!login || !file || !token) {
  throw new Error('Usage: GITHUB_TOKEN=<token> node main.ts <GitHub user> <output file>');
}

await collect(login, token, file);
