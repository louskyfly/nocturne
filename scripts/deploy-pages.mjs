import { spawnSync } from 'node:child_process'

const isWindows = process.platform === 'win32'

function run(command, args, env = {}) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: isWindows,
    env: { ...process.env, ...env },
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

console.log('→ Construction pour https://louskyfly.github.io/feuillets/')
run('npm', ['run', 'build'], { VITE_BASE: '/feuillets/' })

console.log('→ Publication de dist sur la branche gh-pages')
run('npx', ['gh-pages', '-d', 'dist', '--dotfiles', '-m', 'Deploy Feuillets'])
