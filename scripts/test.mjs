import ts from 'typescript';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
await mkdir('.test-build',{recursive:true});
for(const name of ['scheduler','portability']){const source=await readFile(`src/engine/${name}.ts`,'utf8');await writeFile(`.test-build/${name}.mjs`,ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);}
const result=spawnSync(process.execPath,['--test','tests/engine.test.mjs'],{stdio:'inherit'});await rm('.test-build',{recursive:true,force:true});process.exit(result.status??1);
