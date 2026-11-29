import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

// Run the repository's API input/domain functions. No database, Nest container or external service is used.
export function apiDomain(file) {
  const root = fileURLToPath(new URL('../../api/src/', import.meta.url)), cache = new Map(), context = vm.createContext({Buffer});
  const load = name => {
    const filename = path.resolve(root, name.replace(/\.ts$/, '') + '.ts');
    if (!filename.startsWith(root)) throw Error('API domain import left source tree');
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = {exports: {}}; cache.set(filename, module);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
    const require = target => {
      if (target === '@nestjs/common') return {BadRequestException: Error, ConflictException: Error, ForbiddenException: Error, NotFoundException: Error};
      if (target === 'node:crypto') return crypto;
      if (target === '@prisma/client') return {Prisma: {}}; // Type-only ORM boundaries; DB helpers are never called by these input checks.
      if (target.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(filename), target)));
      throw Error('Unisolated API domain dependency: ' + target);
    };
    vm.runInContext('(function(exports, require, module) {' + code + '\n})', context, {filename})(module.exports, require, module);
    return module.exports;
  };
  const api = load(file);
  return (method, ...args) => {context.api = api; context.method = method; context.args = JSON.stringify(args); const result = vm.runInContext('method === null ? api : api[method](...JSON.parse(args))', context); return result === undefined ? undefined : JSON.parse(JSON.stringify(result));};
}
