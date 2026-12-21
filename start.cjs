const path = require('path')
const bundled = process.platform === 'win32' && require('fs').existsSync(path.join(__dirname,'runtime','node.exe'))
const node = bundled ? path.join(__dirname,'runtime','node.exe') : process.execPath
const version = process.versions.node.split('.').map(Number)
if (!bundled && (version[0]<22 || (version[0]===22 && version[1]<13) || (version[0]===23 && version[1]<4))) {
  console.error('Penny requires built-in SQLite. Install Node.js 24 LTS or extract the full Windows ZIP.')
  process.exit(1)
}
const result = require('child_process').spawnSync(node,[process.argv[2]==='refresh'?'independent/refresh.mjs':'local.mjs'],{
  cwd:__dirname,stdio:'inherit',env:Object.assign({},process.env,{NODE_USE_ENV_PROXY:'1'})
})
if(result.error) console.error(result.error.message)
process.exitCode = result.status === null ? 1 : result.status
