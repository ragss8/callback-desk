import { execSync } from 'node:child_process';

export default () => {
  execSync('npm run db:reset', { stdio: 'pipe' });
};
