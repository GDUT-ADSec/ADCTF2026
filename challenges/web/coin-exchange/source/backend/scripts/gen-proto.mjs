import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(backendDir, '..');
const protoFile = path.resolve(repoRoot, 'shared/proto/exchange.proto');

const targets = [
  path.resolve(backendDir, 'src/proto'),
  path.resolve(repoRoot, 'frontend/src/proto'),
];

const primaryDir = targets[0];
mkdirSync(primaryDir, { recursive: true });
const primaryJs = path.join(primaryDir, 'exchange.generated.js');
const primaryDts = path.join(primaryDir, 'exchange.generated.d.ts');

execSync(
  `npx pbjs -t static-module -w es6 --no-delimited --no-verify --no-convert --force-number -o "${primaryJs}" "${protoFile}"`,
  { cwd: backendDir, stdio: 'inherit' }
);
execSync(
  `npx pbts -o "${primaryDts}" "${primaryJs}"`,
  { cwd: backendDir, stdio: 'inherit' }
);

let code = readFileSync(primaryJs, 'utf8');
code = code.replace(
  'import * as $protobuf from "protobufjs/minimal";',
  'import $protobufPkg from "protobufjs/minimal.js";\nconst $protobuf = $protobufPkg?.default ?? $protobufPkg;'
);
const dts = readFileSync(primaryDts, 'utf8');

for (const dir of targets) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'exchange.generated.js'), code, 'utf8');
  writeFileSync(path.join(dir, 'exchange.generated.d.ts'), dts, 'utf8');
}

console.log('Generated static Protobuf ES module + types into backend/src/proto and frontend/src/proto');
