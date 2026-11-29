import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

// Execute the checked-in server validators/workflow, with no Nest application,
// database, provider or real signing key. Transactions must be supplied by a test.
const root = fileURLToPath(new URL('../../api/src/', import.meta.url)), require = createRequire(import.meta.url), cache = new Map();
const context = vm.createContext({Buffer, Date, URL, TextEncoder, Uint8Array, process: {env: {JWT_SECRET: 'synthetic-native-customer-review-source-validation-only'}}});
const schema = fs.readFileSync(new URL('../../api/prisma/schema.prisma', import.meta.url), 'utf8');
const enums = Object.fromEntries([...schema.matchAll(/enum\s+(\w+)\s*\{([^}]+)\}/g)].map(([, name, body]) => [name, Object.fromEntries(body.split('\n').map(line => line.trim()).filter(line => /^[A-Z][A-Z0-9_]*$/.test(line)).map(value => [value, value]))]));
const nest = new Proxy({BadRequestException: Error, ConflictException: Error, ForbiddenException: Error, NotFoundException: Error, ServiceUnavailableException: Error}, {get: (target, name) => target[name] ?? (() => () => undefined)});
export function customerServerSource(relative) {
  const file = path.resolve(root, relative.replace(/\.ts$/, '') + '.ts');
  if (!file.startsWith(root)) throw Error('Customer server validation escaped the source tree.');
  if (cache.has(file)) return cache.get(file).exports;
  const module = {exports: {}}; cache.set(file, module);
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {fileName: file, compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true}}).outputText;
  const local = name => {
    if (name.startsWith('.')) return customerServerSource(path.relative(root, path.resolve(path.dirname(file), name)));
    if (name === '@nestjs/common') return nest; // Decorator/exception boundary, not replacement business validators.
    if (name === '@prisma/client') return {...enums, Prisma: {PrismaClientKnownRequestError: class extends Error {}}};
    if (name === '@aws-sdk/client-s3') return new Proxy({}, {get: () => class {constructor() {throw Error('External providers are forbidden in source validator tests.');}}});
    if (name.startsWith('node:')) return require(name);
    throw Error('Unexpected dependency in isolated customer source validation: ' + name);
  };
  vm.runInContext('(function(exports,require,module){' + source + '\n})', context, {filename: file})(module.exports, local, module);
  return module.exports;
}
